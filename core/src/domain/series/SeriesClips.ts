/** The series' pre-rendered clips an episode can play: the opening, the title card and the closing. */
export const CLIP_NAMES = ['opening', 'titleCard', 'closing'] as const;
export type ClipName = (typeof CLIP_NAMES)[number];

/** A clip: its video (relative to the series file) and how long it plays, in seconds. */
export type SeriesClip = Readonly<{ video: string; seconds: number }>;
export type SeriesClips = Readonly<Partial<Record<ClipName, SeriesClip>>>;

/** How long a clip may play, in seconds. */
export const CLIP_SECONDS = { min: 1, max: 120 } as const;

/** Where a clip is served in the render (`clips/opening.mp4`): one file per clip name, whatever its source is called. */
export const stagedClip = (name: ClipName, video: string): string => `clips/${name}${video.slice(video.lastIndexOf('.')).toLowerCase()}`;
