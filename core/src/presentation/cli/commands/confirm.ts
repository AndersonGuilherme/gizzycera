import { createInterface } from 'node:readline/promises';

type Streams = Readonly<{ input: NodeJS.ReadableStream & { isTTY?: boolean }; output: NodeJS.WritableStream }>;
const YES = /^(s|sim|y|yes)$/i;

/** Asks a yes/no question; anything but s/sim/y/yes is a no. Without a terminal (a pipe, a closed stdin) it never waits: it answers no and points to `--yes`. */
export async function askYesNo(question: string, { input, output }: Streams = { input: process.stdin, output: process.stdout }): Promise<boolean> {
  if (!input.isTTY) {
    output.write('sem terminal para perguntar: use --yes para confirmar sem perguntar\n');
    return false;
  }
  const lines = createInterface({ input, output });
  const closed = new Promise<string>((resolve) => lines.once('close', () => resolve('')));
  try {
    return YES.test((await Promise.race([lines.question(`${question} [s/N] `), closed])).trim());
  } catch {
    return false;
  } finally {
    lines.close();
  }
}
