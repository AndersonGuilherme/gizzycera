import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Language } from '../../../../src/domain/values/Language.ts';
import { DiskScriptMaterials } from '../../../../src/infrastructure/ai/script/DiskScriptMaterials.ts';

const CORE = fileURLToPath(new URL('../../../../', import.meta.url));
const materials = new DiskScriptMaterials({ formats: join(CORE, 'formats'), casts: [], scenes: join(CORE, 'presets/scenes') });
const LANGUAGES = [Language.PORTUGUESE, Language.ENGLISH];

test('the answer reference carries the line direction', () => {
  assert.match(materials.answerReference(), /"direction":\{"type":"string","maxLength":120/);
});

test('the story and episode guides ask for a short intention-based direction on each line', async () => {
  for (const language of LANGUAGES) {
    assert.match(await materials.guide('story', language), /`direction`/, language.code());
    assert.match(await materials.episodeGuide(language), /`direction`/, language.code());
  }
});

test('the story guides say a sneeze is a line performed by a sneeze effect, and the reference carries the field', async () => {
  for (const language of LANGUAGES) assert.match(await materials.guide('story', language), /"performedBy": \{ "sfx": "sneeze-big" \}/, language.code());
  assert.match(materials.answerReference(), /"performedBy":\{"type":"object","properties":\{"sfx":\{"\$ref":"#\/\$defs\/sfx"\},/);
});

test('the story and episode guides say a silent line gives an action or an end card time, and the reference carries it', async () => {
  for (const language of LANGUAGES) {
    assert.match(await materials.guide('story', language), /"performedBy": \{ "silence": 3 \}/, language.code());
    assert.match(await materials.episodeGuide(language), /"performedBy": \{ "silence": 3 \}/, language.code());
  }
  assert.match(materials.answerReference(), /"silence":\{"type":"number","minimum":0.5,"maximum":6\}/);
});

test('the story guides teach the sneeze-elbow pose for every sneeze, and the reference lists it', async () => {
  for (const language of LANGUAGES) assert.match(await materials.guide('story', language), /`sneeze-elbow`/, language.code());
  assert.match(materials.answerReference(), /"sneeze-elbow"/);
});

test('the story guides recommend a direction where the delivery matters, and promise lia-style only the mouth and chin', async () => {
  assert.match(await materials.guide('story', Language.PORTUGUESE), /nas falas em que o jeito de dizer importa/);
  assert.match(await materials.guide('story', Language.ENGLISH), /where the delivery matters/);
  assert.match(await materials.guide('story', Language.PORTUGUESE), /`lia-style`, de braços curtos, cobre só a boca e o queixo/);
  assert.match(await materials.guide('story', Language.ENGLISH), /`lia-style`, with its short arms, only the mouth and the chin/);
});
