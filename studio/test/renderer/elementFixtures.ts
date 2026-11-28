// Shared fixtures of the scene-elements tests (Tasks 28–30): two library entries and two lines of a story.
import type { LibraryEntry } from 'gizzycera-core/src/presentation/studio/index.ts';
import { withElementAmong } from '../../src/renderer/editor/sceneElements.ts';
import type { LineJson } from '../../src/shared/script.ts';

export const KITE: LibraryEntry = { kind: 'prop', id: 'kite', names: { 'pt-BR': 'pipa', en: 'kite' }, group: 'toys', tags: { 'pt-BR': ['vento'], en: ['wind'] }, motions: ['flutter'], colors: ['main'], holdable: true };
export const CAT: LibraryEntry = { kind: 'animal', id: 'cat', names: { 'pt-BR': 'gato', en: 'cat' }, group: 'quadruped', tags: { 'pt-BR': ['bicho'], en: ['pet'] }, motions: ['idle', 'walk'], colors: ['coat'], holdable: false, rig: 'quadruped', parameters: { animal: 'cat' } };
/** A line that opens a scenario. */
export const OPENING: LineJson = { id: '01', chapter: 1, speaker: 'nina', text: 'Oi.', scene: { type: 'scenario', background: { vector: 'field' }, characters: [] } };
/** A line that goes on with the scene before. */
export const INHERITING: LineJson = { id: '02', chapter: 1, speaker: 'nina', text: 'Olha.' };
/** A prop that opens and no hand can hold. */
export const DOOR: LibraryEntry = { kind: 'prop', id: 'door', names: { 'pt-BR': 'porta', en: 'door' }, group: 'home', tags: { 'pt-BR': ['casa'], en: ['house'] }, motions: ['open'], colors: ['main'], holdable: false };
/** A prop with its own light. */
export const LAMP: LibraryEntry = { kind: 'prop', id: 'lamp', names: { 'pt-BR': 'abajur', en: 'lamp' }, group: 'home', tags: { 'pt-BR': ['luz'], en: ['light'] }, motions: ['light'], colors: ['main'], holdable: true };

/** Adds a library item at `place` with no other ids taken: into the scene the line opens, or as a change of the line. */
export const withElement = (line: LineJson, entry: LibraryEntry, place: unknown): LineJson => withElementAmong(line, { entry, place });
