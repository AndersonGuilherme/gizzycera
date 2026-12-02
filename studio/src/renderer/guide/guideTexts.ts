// The guide to writing a script comes from core's knowledge base (core/knowledge), read as text when the window is
// built: the same pages the text AI reads, never a copy. Plain text only (Markdown and the checklist's JSON).
import stepByStep from 'gizzycera-core/knowledge/roteiro-passo-a-passo.md?raw';
import structure from 'gizzycera-core/knowledge/oficio/estrutura.md?raw';
import story from 'gizzycera-core/knowledge/oficio/historia.md?raw';
import lines from 'gizzycera-core/knowledge/oficio/falas-e-ritmo.md?raw';
import kids from 'gizzycera-core/knowledge/infantil.md?raw';
import lessons from 'gizzycera-core/knowledge/aulas.md?raw';
import checklist from 'gizzycera-core/knowledge/checklist.json?raw';

/** The guide's pages, in reading order: the step by step first, the checklist last. */
export const GUIDE_PAGES = [
  { id: 'steps', text: stepByStep },
  { id: 'structure', text: structure },
  { id: 'story', text: story },
  { id: 'lines', text: lines },
  { id: 'kids', text: kids },
  { id: 'lessons', text: lessons },
] as const;

/** The review checklist (core/knowledge/checklist.json) as text. */
export const CHECKLIST_TEXT: string = checklist;
