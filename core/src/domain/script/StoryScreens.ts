/** The screens a story shows inside the scene: a phone, a message card and a news card, all drawn in our own style. */
export const SCREEN_KINDS = ['phone', 'message', 'news'] as const;

export type PhoneScreen = Readonly<{
  kind: 'phone';
  owner?: string;
  bubbles?: readonly Readonly<{ from: 'me' | 'them'; text: string }>[];
  notification?: Readonly<{ app: string; text: string }>;
  video?: Readonly<{ title: string }>;
}>;

export type MessageScreen = Readonly<{ kind: 'message'; from: string; text: string }>;

export type NewsScreen = Readonly<{ kind: 'news'; source: string; headline: string }>;

/** `side` is the side of the frame the panel takes in 16:9 (default `right`); in 9:16 it sits at the top. */
export type StoryScreen = (PhoneScreen | MessageScreen | NewsScreen) & Readonly<{ side?: 'left' | 'right' }>;
