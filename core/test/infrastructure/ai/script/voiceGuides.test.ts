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
  assert.match(materials.answerReference(), /"performedBy":\{"type":"object","properties":\{"sfx":\{"\$ref":"#\/\$defs\/sfx"\}\}/);
});

test('the story guides teach the sneeze-elbow pose for every sneeze, and the reference lists it', async () => {
  for (const language of LANGUAGES) assert.match(await materials.guide('story', language), /`sneeze-elbow`/, language.code());
  assert.match(materials.answerReference(), /"sneeze-elbow"/);
});
