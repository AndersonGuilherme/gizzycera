import { Icon } from '../common/Icon.tsx';
import { useEffect, useRef, useState } from 'react';
import type { RevisionKind } from '../../../shared/scriptAi.ts';
import { useTranslate } from '../../i18n.ts';
import type { Editor } from '../../state/useEditor.ts';
import { addLine } from '../../editor/scriptEdits.ts';
import { ChaptersPanel } from './ChaptersPanel.tsx';
import { GuideButton } from '../guide/ScriptGuide.tsx';
import { useEditorTools, type EditorTools } from './EditorContext.ts';
import { useFolding } from './FoldingContext.ts';
import { useScriptAi, type ScriptAi } from '../../state/useScriptAi.ts';
import { ScriptAiDialog, ScriptAiNotice } from './ScriptAiDialog.tsx';

/** "Expandir todas" opens every line (then each folds alone); "Recolher todas" folds them and brings back one at a time. */
function FoldButtons() {
  const translate = useTranslate();
  const folding = useFolding();
  return (
    <>
      <button type="button" className="chalk-button small quiet" data-testid="expand-all" disabled={folding.allOpen} onClick={folding.expandAll}><Icon name="unfold" /> {translate('editor.expandAll')}</button>
      <button type="button" className="chalk-button small quiet" data-testid="collapse-all" disabled={!folding.anyOpen} onClick={folding.collapseAll}><Icon name="fold" /> {translate('editor.collapseAll')}</button>
    </>
  );
}

/** "Gerar com IA" (the tour's step 8 points at it) and "+ Fala", a new line at the end. */
function Writing({ ai }: Readonly<{ ai: ScriptAi }>) {
  const translate = useTranslate();
  const { edit } = useEditorTools();
  return (
    <div className="row">
      <button type="button" className="chalk-button small ai-button" data-testid="ai-open" data-tour="generate" title={translate('scriptAi.openTitle')} onClick={() => ai.open()}><Icon name="sparkle" /> {translate('scriptAi.open')}</button>
      <button type="button" className="chalk-button small primary" data-testid="add-line" data-tour="add-line" onClick={() => edit((current) => addLine(current, current.lines.length - 1, translate('editor.newLineText')))}><Icon name="plus" /> {translate('editor.addLine')}</button>
    </div>
  );
}

// The text AI; reached from another stage to write with it (the episode panel's next part), its dialog opens on that
// kind once, as soon as the project is known to have an episode.
// An episode.json that could not be read opens it too (the dialog says why it was not read).
function useOpenedAi(tools: EditorTools, editor: Editor, opening: RevisionKind | undefined): ScriptAi {
  const ai = useScriptAi(tools, editor.checked);
  const opened = useRef(false);
  const { openKind } = ai;
  const known = ai.episode || ai.readFailure !== null;
  useEffect(() => {
    if (opened.current || !opening || !known) return;
    opened.current = true;
    openKind(opening);
  }, [opening, known, openKind]);
  return ai;
}

/** Undo, redo, the chapters, open or fold every line, the text AI (`opening`: open on that kind), and a new line at the end. */
export function EditorToolbar({ editor, opening }: Readonly<{ editor: Editor; opening?: RevisionKind }>) {
  const translate = useTranslate();
  const tools = useEditorTools();
  const [chapters, setChapters] = useState(false);
  const [ai, history] = [useOpenedAi(tools, editor, opening), editor.history];
  return (
    <div className="editor-toolbar">
      <div className="row">
        <button type="button" className="chalk-button small" data-testid="undo" disabled={!history?.past.length} onClick={editor.undo} title="Ctrl+Z"><Icon name="undo" /> {translate('editor.undo')}</button>
        <button type="button" className="chalk-button small" data-testid="redo" disabled={!history?.future.length} onClick={editor.redo} title="Ctrl+Shift+Z"><Icon name="redo" /> {translate('editor.redo')}</button>
        <button type="button" className="chalk-button small" data-testid="toggle-chapters" aria-expanded={chapters} onClick={() => setChapters(!chapters)}>{translate('editor.chapters', { count: tools.script.chapters.length })}</button>
        <FoldButtons /><GuideButton testId="guide-open" />
      </div>
      <Writing ai={ai} />
      <ScriptAiNotice ai={ai} onUndo={editor.undo} />
      {chapters && <ChaptersPanel />}
      <ScriptAiDialog ai={ai} />
    </div>
  );
}
