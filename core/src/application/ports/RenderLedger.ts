/** One rendered output of a project: its variant (`part-2`, `episode`) and the hash of the props it was rendered from. */
export type RenderEntry = Readonly<{ variant: string; hash: string }>;

/** Remembers what each output of a project folder was rendered from, so an output whose props did not change is skipped. */
export interface RenderLedger {
  /** True only when the recorded hash of the variant is `hash` and the variant's video and captions files exist. */
  current(folder: string, entry: RenderEntry): Promise<boolean>;
  record(folder: string, entry: RenderEntry): Promise<void>;
}
