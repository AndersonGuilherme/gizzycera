import type { BpeTokenizer } from './BpeTokenizer.ts';
import type { QwenEmbeddings } from './QwenEmbeddings.ts';
import type { QwenModelConfig } from './modelConfig.ts';
import { sum } from './vectors.ts';

/** `streaming`: the text trails one token per frame (the motor) instead of being read whole first (the official default). */
export type PrefixRequest = Readonly<{ text: string; speaker: number; language: string; instruct?: string; streaming?: boolean }>;
/** `rows`: the prefix positions; `trailing`: text still to add, one row per generated frame (then `pad`); `textTokens`: text length. */
export type Prefix = Readonly<{ rows: Float32Array[]; trailing: Float32Array[]; pad: Float32Array; textTokens: number }>;
type Parts = Readonly<{ tokenizer: BpeTokenizer; embeddings: QwenEmbeddings; config: QwenModelConfig }>;
type Text = Readonly<{ ids: number[]; pad: Float32Array; bos: Float32Array; eos: Float32Array }>;
// "<|im_start|>assistant\n" before the text, "<|im_end|>\n<|im_start|>assistant\n" after it.
const ROLE_TOKENS = 3;
const CLOSING_TOKENS = 5;

// Codec control: thinking (language) or not ("auto"), then the speaker, pad and bos.
function controlCodes({ talker, language_ids: languages }: QwenModelConfig, request: PrefixRequest): number[] {
  const tail = [request.speaker, talker.codec_pad_id, talker.codec_bos_id];
  if (request.language === 'auto') return [talker.codec_nothink_id, talker.codec_think_bos_id, talker.codec_think_eos_id, ...tail];
  const language = languages[request.language];
  if (language === undefined) throw new Error(`idioma "${request.language}" não suportado`);
  return [talker.codec_think_id, talker.codec_think_bos_id, language, talker.codec_think_eos_id, ...tail];
}

// Style instruction (1.7B only): a "user" turn before everything, text only (no codec).
function instructionRows({ tokenizer, embeddings }: Parts, instruct: string | undefined): Float32Array[] {
  if (!instruct || !embeddings.supportsInstruct()) return [];
  return tokenizer.encode(`<|im_start|>user\n${instruct}<|im_end|>\n`).map((id) => embeddings.text(id));
}

// Role, then the codec control under tts_pad, the last one (codec pad) under tts_bos.
function headRows(parts: Parts, request: PrefixRequest, text: Text): Float32Array[] {
  const { embeddings, config } = parts;
  const codes = controlCodes(config, request);
  return [
    ...instructionRows(parts, request.instruct),
    ...text.ids.slice(0, ROLE_TOKENS).map((id) => embeddings.text(id)),
    ...codes.slice(0, -2).map((code) => sum(text.pad, embeddings.codec(code))),
    sum(text.bos, embeddings.codec(codes[codes.length - 2])),
  ];
}

// Official non_streaming_mode: every text token (and tts_eos) over codec pad, then tts_pad over codec bos.
function wholeText({ embeddings, config }: Parts, text: Text): Pick<Prefix, 'rows' | 'trailing'> {
  const spoken = [...text.ids.slice(ROLE_TOKENS, -CLOSING_TOKENS).map((id) => embeddings.text(id)), text.eos];
  const codecPad = embeddings.codec(config.talker.codec_pad_id);
  return { rows: [...spoken.map((row) => sum(row, codecPad)), sum(text.pad, embeddings.codec(config.talker.codec_bos_id))], trailing: [] };
}

// Streaming: the first text token over codec bos; the rest (and tts_eos) trails, one per generated frame.
function trailingText({ embeddings, config }: Parts, text: Text): Pick<Prefix, 'rows' | 'trailing'> {
  const first = sum(embeddings.text(text.ids[ROLE_TOKENS]), embeddings.codec(config.talker.codec_bos_id));
  const rest = text.ids.slice(ROLE_TOKENS + 1, -CLOSING_TOKENS).map((id) => embeddings.text(id));
  return { rows: [first], trailing: [...rest, text.eos] };
}

/** Role (3 tokens) + codec control (language, voice) + the text: whole (default) or trailing (`streaming`). */
export function talkerPrefix(parts: Parts, request: PrefixRequest): Prefix {
  const { tokenizer, embeddings, config } = parts;
  const ids = tokenizer.encode(`<|im_start|>assistant\n${request.text}<|im_end|>\n<|im_start|>assistant\n`);
  const [pad, bos, eos] = [config.tts.tts_pad_token_id, config.tts.tts_bos_token_id, config.tts.tts_eos_token_id].map((id) => embeddings.text(id));
  const text = { ids, pad, bos, eos };
  const body = (request.streaming ? trailingText : wholeText)(parts, text);
  return { rows: [...headRows(parts, request, text), ...body.rows], trailing: body.trailing, pad, textTokens: ids.length - ROLE_TOKENS - CLOSING_TOKENS };
}
