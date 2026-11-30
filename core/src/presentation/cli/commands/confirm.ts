import { createInterface } from 'node:readline/promises';

/** Asks a yes/no question on the terminal; anything but s/sim/y/yes is a no (also when there is no one to answer). */
export async function askYesNo(question: string): Promise<boolean> {
  const lines = createInterface({ input: process.stdin, output: process.stdout });
  try {
    const answer = await lines.question(`${question} [s/N] `);
    return /^(s|sim|y|yes)$/i.test(answer.trim());
  } catch {
    return false;
  } finally {
    lines.close();
  }
}
