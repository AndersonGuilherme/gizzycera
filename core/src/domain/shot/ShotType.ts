/** The named shots a line or a beat can ask for. */
export const SHOT_TYPES = ['wide', 'close', 'medium', 'two', 'insert', 'reaction'] as const;
export type ShotType = (typeof SHOT_TYPES)[number];

/** A shot asked in the script: `close`, `medium` and `reaction` name one character, `two` two characters, `insert` a prop or extra, `wide` nobody. */
export type ShotRequest = Readonly<{ type: ShotType; who?: string | readonly [string, string] }>;

/** A shot of the built video: `from` is a timeline frame (like `SegmentJson.start`), `sceneKey` the scene run it belongs to. */
export type ShotJson = {
  from: number;
  sceneKey: number;
  type: ShotType;
  who?: string[];
  framing: { zoom: number; x: number; y: number };
};
