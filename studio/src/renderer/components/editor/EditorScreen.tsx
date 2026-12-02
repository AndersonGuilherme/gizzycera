import { useCallback, useMemo, useState } from 'react';
import type { GizzyApi } from '../../../shared/GizzyApi.ts';
import { useTranslate } from '../../i18n.ts';
import { openingOf } from '../../editor/scriptAiChoice.ts';
import { useMusicCatalog, type CatalogState } from '../../state/useMusicCatalog.ts';
import { useEditor, type Editor } from '../../state/useEditor.ts';
import { useTour, type TourControl } from '../../state/useTour.ts';
import { SCRIPT_TOUR } from '../../tour/scriptTour.ts';
import { Icon } from '../common/Icon.tsx';
import { StageBar } from '../common/StageBar.tsx';
import { TourOverlay } from '../tour/TourOverlay.tsx';
import { FailurePanel } from '../FailurePanel.tsx';
import { EditorContext, type EditorTools } from './EditorContext.ts';
import { EditorToolbar } from './EditorToolbar.tsx';
import { PlacerCastProvider } from './elements/PlacerCast.tsx';
import { FoldingContext } from './FoldingContext.ts';
import { LineList } from './LineList.tsx';
import { LineVoicesProvider } from './LineVoices.tsx';
import { ProblemsPanel } from './ProblemsPanel.tsx';
import { ProjectMusicPanel } from './ProjectMusicPanel.tsx';
import { ReviewPanel } from './ReviewPanel.tsx';
import { useFocusLine, useScriptFolding, useTourLine } from './useScriptFolding.ts';
import { useUndoKeys } from './useUndoKeys.ts';

type Props = Readonly<{ api: GizzyApi; folder: string; focus?: string }>;

type Local = Pick<EditorTools, 'selected' | 'select' | 'unsaved' | 'markDraft'>;

/** What only the window knows: the selected line, and the JSON boxes holding text that does not parse (not saved). */
function useLocal(): Local {
  const [selected, select] = useState<number | null>(null);
  const [drafts, setDrafts] = useState<ReadonlySet<string>>(new Set());
  const markDraft = useCallback((key: string, invalid: boolean) => setDrafts((current) => {
    if (current.has(key) === invalid) return current;
    return new Set(invalid ? [...current, key] : [...current].filter((known) => known !== key));
  }), []);
  return useMemo(() => ({ selected, select, unsaved: drafts.size > 0, markDraft }), [selected, drafts, markDraft]);
}

const NO_PROBLEMS = { errors: [], warnings: [], moves: [] } as const;

function useTools(api: GizzyApi, editor: Editor, shared: Readonly<{ selection: Local; music: CatalogState }>): EditorTools | null {
  const { loaded, history, report, edit, castChanged } = editor;
  const { selection, music } = shared;
  return useMemo(() => {
    if (!loaded || !history) return null;
    const { errors, warnings, moves = [] } = report ?? NO_PROBLEMS;
    return { api, document: loaded.document, vocabulary: loaded.vocabulary, script: history.present, errors, warnings, moves, music, edit, castChanged, ...selection };
  }, [api, loaded, history, report, music, edit, castChanged, selection]);
}

function Body({ editor }: Readonly<{ editor: Editor }>) {
  return (
    <div className="editor-body">
      <LineList />
      <aside className="editor-side"><ReviewPanel /><ProblemsPanel saving={editor.saving} saveFailure={editor.saveFailure} castFailure={editor.castFailure} /><ProjectMusicPanel /></aside>
    </div>
  );
}

function Title({ tools, tour }: Readonly<{ tools: EditorTools; tour: TourControl }>) {
  const translate = useTranslate();
  const { document } = tools;
  return (
    <div className="editor-title">
      <div className="title-row">
        <h2>{document.title}</h2>
        <button type="button" className="chalk-button small quiet tour-show" data-testid="tour-show" title={translate('tour.showTitle')} onClick={tour.start}><Icon name="help" /> {translate('tour.show')}</button>
      </div>
      <p className="folder">{document.folder}</p>
    </div>
  );
}

// `focus`: a line to show, or the AI dialog to open on a kind (the episode panel's next part).
function Board({ editor, tools, tour, focus }: Readonly<{ editor: Editor; tools: EditorTools; tour: TourControl; focus?: string }>) {
  return (
    <>
      <main className="editor" data-testid="editor">
        <div className="editor-head"><Title tools={tools} tour={tour} /><StageBar stages={editor.report?.stages ?? []} /></div>
        <EditorToolbar editor={editor} opening={openingOf(focus)} />
        <Body editor={editor} />
      </main>
      <TourOverlay control={tour} />
    </>
  );
}

/**
 * The Script stage: the stages on top, the folded lines in the middle, the check beside them (the render is in the Video
 * stage), and the tour the first time.
 */
export function EditorScreen({ api, folder, focus }: Props) {
  const translate = useTranslate();
  const editor = useEditor(api, folder);
  const tools = useTools(api, editor, { selection: useLocal(), music: useMusicCatalog(api, folder) });
  const folding = useScriptFolding(folder, tools, editor.history?.by === 'edit');
  const tour = useTour(SCRIPT_TOUR, tools !== null);
  useFocusLine(tools, folding, focus);
  useTourLine(tour, folding, tools);
  useUndoKeys(editor.undo, editor.redo);
  if (editor.failure) return <main className="board"><FailurePanel failure={editor.failure} /></main>;
  if (!tools) return <p className="hint">{translate('editor.loading')}</p>;
  return (
    <EditorContext.Provider value={tools}>
      <FoldingContext.Provider value={folding}><PlacerCastProvider api={api} folder={folder} cast={tools.document.cast}><LineVoicesProvider api={api} folder={folder}><Board editor={editor} tools={tools} tour={tour} focus={focus} /></LineVoicesProvider></PlacerCastProvider></FoldingContext.Provider>
    </EditorContext.Provider>
  );
}
