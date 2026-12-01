/** The screens a story shows inside the scene: a phone, a message card and a news card, all drawn in our own style. */
export const SCREEN_KINDS = ['phone', 'message', 'news'] as const;

/** The phone's status row: `battery` in % (0–100), `signal: false` for no service; `dark: true` turns the screen off (the black glass alone). */
export type PhoneStatus = Readonly<{ battery?: number; signal?: false; dark?: true }>;
/** A picture on the phone: a library drawing (its id) and a short caption under it. */
export type PhonePhoto = Readonly<{ drawing: string; caption?: string }>;
/** A spreadsheet on the phone: up to 4 column heads over blank rows; `highlight` marks one column (its index from 0). */
export type PhoneSheet = Readonly<{ columns: readonly string[]; highlight?: number }>;

/** The phone shows one of `bubbles`, `video`, `photo` and `sheet` at a time; `large`: its texts in big type (a phone to read on a phone). */
export type PhoneScreen = Readonly<{
  kind: 'phone';
  large?: true;
  owner?: string;
  status?: PhoneStatus;
  bubbles?: readonly Readonly<{ from: 'me' | 'them'; text: string }>[];
  notification?: Readonly<{ app: string; text: string }>;
  video?: Readonly<{ title: string }>;
  photo?: PhonePhoto;
  sheet?: PhoneSheet;
}>;

export const MOST_SHEET_COLUMNS = 4;
export const LONGEST_PHOTO_CAPTION = 30;

export type MessageScreen = Readonly<{ kind: 'message'; from: string; text: string }>;

export type NewsScreen = Readonly<{ kind: 'news'; source: string; headline: string }>;

/** `side` is the side of the frame the panel takes in 16:9 (default `right`); in 9:16 it sits at the top. */
export type StoryScreen = (PhoneScreen | MessageScreen | NewsScreen) & Readonly<{ side?: 'left' | 'right' }>;
