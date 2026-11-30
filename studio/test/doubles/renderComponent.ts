import { register } from 'node:module';
import type { ReactElement } from 'react';

register('./tsxLoader.mjs', import.meta.url);

/** Imports a .tsx component module for a test (after the loader hook is in place). */
export const importComponent = <Module>(path: string): Promise<Module> => import(path) as Promise<Module>;

/** The static HTML of an element (no effects, no events). */
export async function renderHtml(element: ReactElement): Promise<string> {
  const { renderToStaticMarkup } = await import('react-dom/server');
  return renderToStaticMarkup(element);
}
