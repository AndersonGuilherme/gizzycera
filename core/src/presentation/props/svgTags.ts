/** One tag of a prop drawing: `open` (`<g>`), `close` (`</g>`) or `empty` (`<path/>`). */
export type SvgTag = Readonly<{ name: string; attributes: Readonly<Record<string, string>>; kind: 'open' | 'close' | 'empty' }>;

const PAINT = ['fill', 'stroke', 'stroke-width', 'data-chalk', 'data-glow', 'opacity'];
/** The SVG subset of the library: each element with the attributes it may carry. */
const ALLOWED: Readonly<Record<string, readonly string[]>> = {
  svg: ['xmlns', 'viewBox'],
  'g': ['id', 'data-pivot'],
  path: ['d', ...PAINT],
  ellipse: ['cx', 'cy', 'rx', 'ry', ...PAINT],
  circle: ['cx', 'cy', 'r', ...PAINT],
  rect: ['x', 'y', 'width', 'height', 'rx', ...PAINT],
};

/** The largest drawing file the library reads. */
const MOST_BYTES = 200 * 1024;

const allowedFor = (name: string): readonly string[] | undefined => (Object.hasOwn(ALLOWED, name) ? ALLOWED[name] : undefined);

// Comments and the XML declaration an editor may write are skipped.
const SKIPPED = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>/g;
const TAG = /<(\/?)([a-zA-Z][\w:-]*)([^<>]*?)(\/?)>/g;
const ATTRIBUTE = /([^\s="]+)\s*=\s*"([^"]*)"/g;

/** A build error that names the drawing's file. */
export function svgError(file: string, message: string): Error {
  return new Error(`${file}: ${message}`);
}

function checkedName(name: string, file: string): string {
  if (!allowedFor(name)) throw svgError(file, `${name} não é aceito (use g, path, ellipse, circle, rect)`);
  return name;
}

function attributesOf(source: string, name: string, file: string): Record<string, string> {
  const found = [...source.matchAll(ATTRIBUTE)];
  if (source.replace(ATTRIBUTE, '').trim() !== '') throw svgError(file, `os atributos de ${name} não estão no formato nome="valor"`);
  const refused = found.find(([, attribute]) => !allowedFor(name)!.includes(attribute!));
  if (refused) throw svgError(file, `atributo "${refused[1]}" não é aceito em ${name}`);
  return Object.fromEntries(found.map(([, attribute, value]) => [attribute!, value!]));
}

function checkGap(text: string, file: string): void {
  if (text.trim() !== '') throw svgError(file, `texto solto "${text.trim().slice(0, 20)}" não é aceito (o desenho é só de formas)`);
}

function tagOf(match: RegExpMatchArray, file: string): SvgTag {
  const [, slash, rawName, source, selfClosing] = match;
  const name = checkedName(rawName!, file);
  if (slash) return { name, attributes: {}, kind: 'close' };
  return { name, attributes: attributesOf(source!, name, file), kind: selfClosing ? 'empty' : 'open' };
}

/** The tags of a drawing in order, each checked against the subset (elements, attributes, no loose text). */
export function svgTagsOf(text: string, file: string): SvgTag[] {
  if (new TextEncoder().encode(text).length > MOST_BYTES) throw svgError(file, 'o desenho passa de 200 KB (simplifique as formas)');
  const source = text.replace(SKIPPED, '');
  let end = 0;
  const tags = [...source.matchAll(TAG)].map((match) => {
    checkGap(source.slice(end, match.index), file);
    end = match.index! + match[0].length;
    return tagOf(match, file);
  });
  checkGap(source.slice(end), file);
  return tags;
}
