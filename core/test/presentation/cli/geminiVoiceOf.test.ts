import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { VoiceRequest } from '../../../src/application/ports/VoiceProvider.ts';
import { Cast } from '../../../src/domain/cast/Cast.ts';
import { Project } from '../../../src/domain/project/Project.ts';
import { Language } from '../../../src/domain/values/Language.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { Script } from '../../../src/domain/script/Script.ts';
import { Lines } from '../../../src/domain/script/Lines.ts';
import { CostEstimate } from '../../../src/domain/ai/CostEstimate.ts';
import { OwnRecordingFirst } from '../../../src/infrastructure/voice/OwnRecordingFirst.ts';
import { voiceOf } from '../../../src/presentation/cli/composition/voices.ts';

const geminiProject = () => Project.of(
  { title: 'T', format: 'story', language: Language.PORTUGUESE, aspect: AspectRatio.VERTICAL, captionStyle: 'words', voice: { provider: 'gemini' } },
  { cast: Cast.of([]), script: Script.of(['Abertura'], Lines.of([])), warnings: [] },
);

test('a Gemini project speaks through OwnRecordingFirst(GeminiVoice); its estimate is never zero and the key is not read', () => {
  const voice = voiceOf('/nonexistent-folder', geminiProject(), { keys: () => assert.fail('key read') });
  assert.ok(voice instanceof OwnRecordingFirst);
  const request: VoiceRequest = { lineId: '1', text: 'Oi, tudo bem?', voice: 'Puck', language: Language.PORTUGUESE };
  const estimate = voice.estimate?.(request);
  assert.ok(estimate && estimate !== CostEstimate.ZERO, 'the cost of a paid voice');
});
