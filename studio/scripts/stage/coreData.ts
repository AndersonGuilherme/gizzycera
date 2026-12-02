/**
 * What of core, besides its production modules, the installed app gets in resources/core: its package.json (the
 * version `gizzy version` prints), sources and the data folders it reads at run time. library/music: the bundled music
 * pack the check, the timeline and the render read; knowledge: the knowledge base script generation and revision read.
 */
export const CORE_DATA: readonly string[] = ['package.json', 'src', 'public', 'casts', 'presets', 'formats', 'library/music', 'knowledge'];
