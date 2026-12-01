import type { ProjectFiles } from '../../ports/ProjectFolder.ts';

/**
 * The files with project.json naming the series (`series`, a path from the project folder), or as they are without
 * one. Added only to the files saved, never to the draft the check reviews: that draft sits in a scratch folder the
 * series path does not lead from.
 */
export function withSeries(files: ProjectFiles, series: string | undefined): ProjectFiles {
  return series === undefined ? files : { ...files, project: { ...files.project, series } };
}
