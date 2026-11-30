import { stat } from 'node:fs/promises';
import { DomainError } from '../../domain/DomainError.ts';
import { ProjectPath } from '../../domain/values/ProjectPath.ts';
import type { ProjectJson } from '../schema/projectSchema.ts';
import type { ScriptJson } from '../schema/scriptSchema.ts';
import { OutsideProjectError, realPathInside } from './insideProject.ts';

type Choice = ProjectJson['music'];

const ownFileOf = (choice: Choice): string[] => (choice && choice.file ? [choice.file] : []);

const rethrowUnless = (kind: new (...args: never[]) => Error, error: unknown): void => {
  if (!(error instanceof kind)) throw error;
};

// A path the domain refuses (absolute, "../") is the check's to name; here only a well-formed one is looked for.
function wellFormed(file: string): boolean {
  try {
    return ProjectPath.of(file) !== undefined;
  } catch (error) {
    rethrowUnless(DomainError, error);
    return false;
  }
}

// A link that leads out of the project counts as absent: the render would refuse to copy it.
async function isAbsent(folder: string, file: string): Promise<boolean> {
  try {
    const found = await stat(realPathInside(folder, file)).catch(() => undefined);
    return !found?.isFile();
  } catch (error) {
    rethrowUnless(OutsideProjectError, error);
    return true;
  }
}

/** The own music files the project and its lines name that the project folder does not have, each once. */
export async function absentMusicFiles(folder: string, files: Readonly<{ project: ProjectJson; script: ScriptJson }>): Promise<string[]> {
  const named = [...ownFileOf(files.project.music), ...files.script.lines.flatMap((line) => ownFileOf(line.music))];
  const candidates = [...new Set(named)].filter(wellFormed);
  const absent = await Promise.all(candidates.map((file) => isAbsent(folder, file)));
  return candidates.filter((_file, index) => absent[index]);
}
