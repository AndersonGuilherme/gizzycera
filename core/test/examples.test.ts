import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CheckProject } from '../src/application/use-cases/CheckProject.ts';
import { SceneLibraryFromCatalog } from '../src/presentation/props/SceneLibraryFromCatalog.ts';
import { CAPTION_LAYOUTS } from '../src/domain/caption/captionLayouts.ts';
import { createLayoutRegistry } from '../src/domain/layout/defaultLayoutRegistry.ts';
import { DiskProjectRepository } from '../src/infrastructure/disk/DiskProjectRepository.ts';
import { RigCatalogFromRegistry } from '../src/presentation/rigs/RigCatalogFromRegistry.ts';
import { rigRegistry } from '../src/presentation/rigs/rigRegistry.ts';
import { AspectRatio } from '../src/domain/values/AspectRatio.ts';

const EXAMPLES = [
  'internet-story/pt-BR',
  'internet-story/en',
  'sneeze-kite/pt-BR',
  'sneeze-kite/en',
  'coupon-lesson/pt-BR',
  'coupon-lesson/en',
  'gizzycera-demo/pt-BR',
];

const folderOf = (example: string) => fileURLToPath(new URL(`../examples/${example}`, import.meta.url));

test('the examples load and pass the check without errors', async () => {
  const rigs = new RigCatalogFromRegistry(rigRegistry);
  const repository = new DiskProjectRepository({ catalog: rigs });
  const check = new CheckProject({ layouts: createLayoutRegistry(), captions: CAPTION_LAYOUTS, rigs, library: new SceneLibraryFromCatalog() });
  for (const example of EXAMPLES) {
    const project = await repository.load(folderOf(example));
    const { errors, warnings } = check.run(project);
    assert.deepEqual(errors, [], `${example}: ${JSON.stringify(errors)}`);
    assert.deepEqual(warnings, [], `${example}: ${JSON.stringify(warnings)}`);
  }
});

test('each example speaks its own language and keeps the format of its kind', async () => {
  const repository = new DiskProjectRepository({ catalog: new RigCatalogFromRegistry(rigRegistry) });
  const expected = [
    { example: 'internet-story/pt-BR', language: 'pt-BR', aspect: '9:16', format: 'story', captionStyle: 'words' },
    { example: 'internet-story/en', language: 'en', aspect: '9:16', format: 'story', captionStyle: 'words' },
    { example: 'sneeze-kite/pt-BR', language: 'pt-BR', aspect: '16:9', format: 'story', captionStyle: 'words' },
    { example: 'sneeze-kite/en', language: 'en', aspect: '16:9', format: 'story', captionStyle: 'words' },
    { example: 'coupon-lesson/pt-BR', language: 'pt-BR', aspect: '16:9', format: 'lesson', captionStyle: 'blocks' },
    { example: 'coupon-lesson/en', language: 'en', aspect: '16:9', format: 'lesson', captionStyle: 'blocks' },
  ];
  for (const { example, ...profile } of expected) {
    const project = await repository.load(folderOf(example));
    const actual = {
      language: project.language().code(),
      aspect: project.aspect().text(),
      format: project.format(),
      captionStyle: project.captionStyle(),
    };
    assert.deepEqual(actual, profile, example);
  }
});

const readJson = async (example: string, file: string) =>
  JSON.parse(await readFile(fileURLToPath(new URL(`../examples/${example}/${file}`, import.meta.url)), 'utf8'));

const withoutBrackets = (text: string) => text.replace(/[[\]]/g, '');

test('no example repeats its text in pronunciation only to drop the brackets', async () => {
  for (const example of EXAMPLES) {
    const { lines } = await readJson(example, 'script.json');
    const redundant = lines.filter(
      (line: { text: string; pronunciation?: string }) => line.pronunciation === withoutBrackets(line.text),
    );
    assert.deepEqual(redundant.map((line: { id: string }) => line.id), [], example);
  }
});

test('the stories cast Gizzy characters on at least 4 different backgrounds', async () => {
  for (const example of ['internet-story/pt-BR', 'internet-story/en', 'sneeze-kite/pt-BR', 'sneeze-kite/en']) {
    const project = await readJson(example, 'project.json');
    const characters = await Promise.all(project.cast.map((id: string) => readJson(example, `cast/${id}.json`)));
    const rigs = new Set(characters.flatMap((character: { rig?: string }) => character.rig ?? []));
    assert.deepEqual([...rigs], ['gizzy'], example);
    const { lines } = await readJson(example, 'script.json');
    const backgrounds = new Set(
      lines.flatMap((line: { scene?: { background?: { vector?: string } } }) => line.scene?.background?.vector ?? []),
    );
    assert.ok(backgrounds.size >= 4, `${example}: ${[...backgrounds].join(', ')}`);
  }
});

// sneeze-kite has three characters on stage: 16:9 only.
test('the story and the lesson have no errors in the other aspect too, and the lesson has no warnings in 9:16', async () => {
  const rigs = new RigCatalogFromRegistry(rigRegistry);
  const repository = new DiskProjectRepository({ catalog: rigs });
  const check = new CheckProject({ layouts: createLayoutRegistry(), captions: CAPTION_LAYOUTS, rigs, library: new SceneLibraryFromCatalog() });
  for (const example of EXAMPLES.filter((name) => !name.startsWith('sneeze-kite'))) {
    const project = await repository.load(folderOf(example));
    const other = project.inAspect(AspectRatio.of(project.aspect().vertical() ? '16:9' : '9:16'));
    const { errors, warnings } = check.run(other);
    assert.deepEqual(errors, [], `${example} ${other.aspect().text()}: ${JSON.stringify(errors)}`);
    const expected = example.startsWith('coupon-lesson') ? [] : warnings;
    assert.deepEqual(warnings, expected, `${example}: ${JSON.stringify(warnings)}`);
  }
});

test('internet-story with a nine-word big text still has no errors, in 9:16 and in 16:9', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'gizzy-cabos-'));
  await cp(folderOf('internet-story/pt-BR'), folder, { recursive: true });
  const script = JSON.parse(await readFile(join(folder, 'script.json'), 'utf8'));
  script.lines.find((line: { id: string }) => line.id === '09').scene.highlight.text = 'CABOS QUE LIGAM O MUNDO NO FUNDO DO MAR';
  await writeFile(join(folder, 'script.json'), JSON.stringify(script));
  const rigs = new RigCatalogFromRegistry(rigRegistry);
  const project = await new DiskProjectRepository({ catalog: rigs }).load(folder);
  const check = new CheckProject({ layouts: createLayoutRegistry(), captions: CAPTION_LAYOUTS, rigs, library: new SceneLibraryFromCatalog() });
  for (const aspect of ['9:16', '16:9']) assert.deepEqual(check.run(project.inAspect(AspectRatio.of(aspect))).errors, [], aspect);
  await rm(folder, { recursive: true, force: true });
});

// The short sneeze-kite of before the episode (a frozen copy): it gets a ball that rolls on line 06 and a hold on line 07.
const SHORT_SNEEZE_KITE = fileURLToPath(new URL('./fixtures/sneeze-kite-before-stage', import.meta.url));
async function stagedSneezeKite(holder: string, prop = 'ball') {
  const folder = await mkdtemp(join(tmpdir(), 'gizzy-palco-'));
  await cp(SHORT_SNEEZE_KITE, folder, { recursive: true });
  const script = JSON.parse(await readFile(join(folder, 'script.json'), 'utf8'));
  const byId = (id: string) => script.lines.find((line: { id: string }) => line.id === id);
  byId('06').scene.props = [{ prop, id: 'bola', position: { x: 0.62, y: 0.8 } }];
  // only the ball on stage: the scene's cat would sit where the ball ends (a true warning, but not this test's)
  delete byId('06').scene.extras;
  byId('06').moves = [{ who: 'bola', path: 'points', points: [{ x: 0.62, y: 0.8 }, { x: 0.4, y: 0.8 }], duration: 3 }];
  byId('07').hold = { character: holder, prop: 'bola' };
  await writeFile(join(folder, 'script.json'), JSON.stringify(script));
  const rigs = new RigCatalogFromRegistry(rigRegistry);
  const project = await new DiskProjectRepository({ catalog: rigs }).load(folder);
  await rm(folder, { recursive: true, force: true });
  return new CheckProject({ layouts: createLayoutRegistry(), captions: CAPTION_LAYOUTS, rigs, library: new SceneLibraryFromCatalog() }).run(project);
}

test('sneeze-kite with a ball, a move and a hold still has no errors and no warnings; held over a raised hand it warns', async () => {
  const calm = await stagedSneezeKite('pino');
  assert.deepEqual([calm.errors, calm.warnings], [[], []], JSON.stringify(calm));
  // Nina says line 07 with her hand on her head (the real rig), so the ball she holds there covers her face
  const raised = await stagedSneezeKite('nina');
  assert.deepEqual(raised.errors, []);
  assert.deepEqual(raised.warnings, [{ line: '07', message: 'objeto bola cobre a cabeça de nina na pose "hand-on-head": segure o objeto com outra pose' }]);
});

test('a gift box held over the face still warns: it has no cover, so its whole drawing counts', async () => {
  const raised = await stagedSneezeKite('nina', 'gift-box');
  assert.deepEqual(raised.warnings, [{ line: '07', message: 'objeto bola cobre a cabeça de nina na pose "hand-on-head": segure o objeto com outra pose' }]);
});

// A copy of the short sneeze-kite where Pino holds `prop` (the umbrella) in `pose` while he listens (05, 07) and speaks (06); none: neutral.
async function sneezeKiteWithUmbrella(pose?: string, prop = 'umbrella') {
  const folder = await mkdtemp(join(tmpdir(), 'gizzy-palco-'));
  await cp(SHORT_SNEEZE_KITE, folder, { recursive: true });
  const script = JSON.parse(await readFile(join(folder, 'script.json'), 'utf8'));
  const byId = (id: string) => script.lines.find((line: { id: string }) => line.id === id);
  byId('05').scene.props = [{ prop, id: 'chuva', at: { of: 'pino' } }];
  byId('06').scene.props = [{ prop, id: 'chuva', at: { of: 'pino' } }];
  byId('06').pose = pose;
  for (const id of ['05', '07']) byId(id).reaction = { ...byId(id).reaction, pose };
  await writeFile(join(folder, 'script.json'), JSON.stringify(script));
  const rigs = new RigCatalogFromRegistry(rigRegistry);
  const project = await new DiskProjectRepository({ catalog: rigs }).load(folder);
  await rm(folder, { recursive: true, force: true });
  return new CheckProject({ layouts: createLayoutRegistry(), captions: CAPTION_LAYOUTS, rigs, library: new SceneLibraryFromCatalog() }).run(project);
}

test('an umbrella held up (explain, raise, celebrate, wave, point) keeps its canopy off the face', async () => {
  for (const pose of ['explain', 'raise', 'celebrate', 'wave', 'point']) {
    const result = await sneezeKiteWithUmbrella(pose);
    assert.deepEqual(result.errors, [], pose);
    assert.deepEqual(result.warnings.filter(({ message }) => /cobre/.test(message)), [], `${pose}: ${JSON.stringify(result)}`);
  }
});

test('an umbrella at the chest (explain) stays in the frame; raised (celebrate) it leaves the top, also on a line that keeps the stage', async () => {
  const explained = await sneezeKiteWithUmbrella('explain');
  assert.deepEqual([explained.errors, explained.warnings], [[], []], JSON.stringify(explained));
  const celebrated = await sneezeKiteWithUmbrella('celebrate');
  // 05 and 06 open scenes; 07 (Pino listening) changes nothing on the stage and is judged at his pose all the same
  assert.deepEqual(celebrated.warnings.map(({ line }) => line), ['05', '06', '07']);
  assert.ok(celebrated.warnings.every(({ message }) => message === 'objeto chuva sai do quadro na pose "celebrate" de pino: use outra pose ou diminua o objeto'), JSON.stringify(celebrated));
});

test('an umbrella held at neutral (the arm hanging) has its canopy at face height: a true warning', async () => {
  const result = await sneezeKiteWithUmbrella();
  assert.deepEqual(result.errors, []);
  assert.ok(result.warnings.some(({ line, message }) => line === '05' && message === 'objeto chuva cobre a cabeça de pino na pose "neutral": segure o objeto com outra pose'), JSON.stringify(result));
});

// Raised over the head (raise, celebrate) or at the face (think, hand-on-head, hands-on-mouth), it does cover the head: true warnings.
test('a laptop held at the side or the chest (neutral, explain, point, wave, shrug) stays clear of the face and inside the frame', async () => {
  for (const pose of [undefined, 'explain', 'point', 'wave', 'shrug']) {
    const result = await sneezeKiteWithUmbrella(pose, 'laptop');
    assert.deepEqual([result.errors, result.warnings], [[], []], `${pose ?? 'neutral'}: ${JSON.stringify(result)}`);
  }
});

test('the Fofo story shows its kites, its wind and an animal', async () => {
  for (const language of ['pt-BR', 'en']) {
    const script = await readJson(`sneeze-kite/${language}`, 'script.json');
    type StagedScene = { props?: { prop: string }[]; extras?: { animal: string }[]; wind?: unknown };
    const scenes: StagedScene[] = script.lines.flatMap((line: { scene?: StagedScene }) => (line.scene ? [line.scene] : []));
    assert.ok(scenes.some((scene) => scene.props?.some(({ prop }) => prop === 'kite')), language);
    assert.ok(scenes.some((scene) => scene.wind), language);
    assert.ok(scenes.some((scene) => scene.extras?.length), language);
  }
});
