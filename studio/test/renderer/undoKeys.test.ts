import { test } from 'node:test';
import assert from 'node:assert/strict';
import { undoKeyAction } from '../../src/renderer/components/editor/undoKeys.ts';

const press = (code: string, fields: Partial<Parameters<typeof undoKeyAction>[0]> = {}) => ({ code, control: true, shift: false, dialogOpen: false, ...fields });

test('Ctrl+Z undoes, Ctrl+Shift+Z and Ctrl+Y redo; nothing without Ctrl', () => {
  assert.equal(undoKeyAction(press('KeyZ')), 'undo');
  assert.equal(undoKeyAction(press('KeyZ', { shift: true })), 'redo');
  assert.equal(undoKeyAction(press('KeyY')), 'redo');
  assert.equal(undoKeyAction(press('KeyZ', { control: false })), null);
  assert.equal(undoKeyAction(press('KeyA')), null);
});

test('while a dialog is open (the AI is writing), the keys change nothing', () => {
  assert.equal(undoKeyAction(press('KeyZ', { dialogOpen: true })), null);
  assert.equal(undoKeyAction(press('KeyY', { dialogOpen: true })), null);
});
