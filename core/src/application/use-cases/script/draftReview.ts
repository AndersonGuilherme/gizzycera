import { DomainError } from '../../../domain/DomainError.ts';
import type { Project } from '../../../domain/project/Project.ts';
import { ProjectError, problemLine } from '../../ports/ProjectError.ts';
import type { ProjectFiles, ProjectFolder } from '../../ports/ProjectFolder.ts';
import type { ProjectRepository } from '../../ports/ProjectRepository.ts';
import type { CheckProject } from '../CheckProject.ts';

/** What reviews a draft as `gizzy check` would: the real loader (schemas, cast, rigs) and the check. */
export type Reviewers = Readonly<{ folder: ProjectFolder; repository: ProjectRepository; check: CheckProject }>;

// A refused load lists every problem (file › field: message); anything else is a bug and goes up.
function loadProblems(error: unknown): string[] {
  if (error instanceof ProjectError) return error.problems.map(problemLine);
  if (error instanceof DomainError) return [error.message];
  throw error;
}

function checkProblems(project: Project, check: CheckProject): string[] {
  const { errors } = check.run(project);
  return errors.map(({ line, message }) => (line ? `fala ${line}: ${message}` : message));
}

/**
 * What kept a draft from being valid: `load`, the problems that kept it from loading at all (schemas, cast, speakers:
 * the check could not run), or `check`, the check's errors once it loaded. Never both.
 */
export type DraftReview = Readonly<{ load: readonly string[]; check: readonly string[] }>;

async function reviewed(path: string, reviewers: Reviewers): Promise<DraftReview> {
  try {
    return { load: [], check: checkProblems(await reviewers.repository.load(path), reviewers.check) };
  } catch (error) {
    return { load: loadProblems(error), check: [] };
  }
}

/** The draft loaded and checked from a scratch folder that is removed afterwards (the warnings do not count). */
export function draftReview(files: ProjectFiles, reviewers: Reviewers): Promise<DraftReview> {
  return reviewers.folder.staged(files, (path) => reviewed(path, reviewers));
}

/** The errors of a draft, whatever kept it from being valid. */
export async function draftErrors(files: ProjectFiles, reviewers: Reviewers): Promise<string[]> {
  const { load, check } = await draftReview(files, reviewers);
  return [...load, ...check];
}
