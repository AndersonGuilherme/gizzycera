import { RenderInternals } from '@remotion/renderer';

// Remotion's own ffmpeg and ffprobe (the ones that render the video): nothing else to install. They run from their own
// folder, so every path given to them must be absolute.
const call = (bin: 'ffmpeg' | 'ffprobe', args: readonly string[], binary: boolean) =>
  RenderInternals.callFf({
    bin, args: [...args], indent: false, logLevel: 'error', binariesDirectory: null, cancelSignal: undefined,
    options: binary ? { encoding: null as never, maxBuffer: 2 ** 31 } : {},
  });

/** Runs ffmpeg and gives what it wrote to stdout. */
export async function ffmpeg(args: readonly string[]): Promise<Buffer> {
  const { stdout } = await call('ffmpeg', args, true);
  return stdout as unknown as Buffer;
}

export async function ffprobe(args: readonly string[]): Promise<string> {
  const { stdout } = await call('ffprobe', args, false);
  return stdout;
}
