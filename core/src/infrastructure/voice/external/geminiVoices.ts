// checked on 2026-11-30 against the Voice options of the Gemini speech-generation docs (30 prebuilt voices).
// The two smoke voices come first, then the rest in the order of the docs.
export const GEMINI_VOICES: readonly string[] = [
  'Leda', 'Puck', 'Zephyr', 'Charon', 'Kore', 'Fenrir', 'Orus', 'Aoede', 'Callirrhoe', 'Autonoe',
  'Enceladus', 'Iapetus', 'Umbriel', 'Algieba', 'Despina', 'Erinome', 'Algenib', 'Rasalgethi', 'Laomedeia', 'Achernar',
  'Alnilam', 'Schedar', 'Gacrux', 'Pulcherrima', 'Achird', 'Zubenelgenubi', 'Vindemiatrix', 'Sadachbia', 'Sadaltager', 'Sulafat',
];

/** Whether the name is one of the prebuilt voices (matched exactly, capitalised). */
export const isGeminiVoice = (name: string): boolean => GEMINI_VOICES.includes(name);
