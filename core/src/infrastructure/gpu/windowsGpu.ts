import type { GpuInfo } from './nvidiaGpu.ts';

// The graphics card of a Windows PC, from the video controllers Windows lists (Win32_VideoController, through
// PowerShell, as JSON: one object for one controller, an array for more). Software and virtual adapters (Microsoft
// Basic Display, remote desktop, Hyper-V, streaming apps) never count. DirectML runs on Windows' default adapter, the one
// driving the main screen: so a controller with a screen comes first, then the order Windows lists them in.
type Controller = Readonly<{ Name?: unknown; AdapterCompatibility?: unknown; AdapterRAM?: unknown; DriverVersion?: unknown; CurrentHorizontalResolution?: unknown }>;

const VIRTUAL = /Microsoft|Remote|Hyper-V|Virtual|Parsec|Citrix|VMware|VirtualBox|DisplayLink|Mirror|Indirect|Standard display/i;
const MEBIBYTE = 1024 * 1024;

function controllersIn(output: string): readonly Controller[] {
  try {
    const parsed = JSON.parse(output) as unknown;
    return (Array.isArray(parsed) ? parsed : [parsed]).filter((item): item is Controller => typeof item === 'object' && item !== null);
  } catch {
    return [];
  }
}

const isReal = ({ Name, AdapterCompatibility }: Controller): boolean =>
  typeof Name === 'string' && Name.trim() !== '' && !VIRTUAL.test(`${Name} ${String(AdapterCompatibility ?? '')}`);

const drivesScreen = ({ CurrentHorizontalResolution }: Controller): number => Number(Number(CurrentHorizontalResolution) > 0);

// AdapterRAM is a 32-bit count of bytes: a card with 4 GB or more says 4095 MiB (enough for showing the card).
const infoOf = (controller: Controller): GpuInfo => ({
  name: String(controller.Name).trim(),
  memoryMiB: Math.floor((Number(controller.AdapterRAM) || 0) / MEBIBYTE),
  driver: String(controller.DriverVersion ?? ''),
});

/** The card DirectML will use, from PowerShell's JSON of the video controllers; null without a real one. */
export function parseVideoControllers(output: string): GpuInfo | null {
  const real = controllersIn(output).filter(isReal);
  const first = [...real].sort((one, other) => drivesScreen(other) - drivesScreen(one))[0];
  return first ? infoOf(first) : null;
}
