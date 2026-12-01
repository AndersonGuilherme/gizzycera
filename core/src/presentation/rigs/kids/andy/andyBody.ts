import { swing, type KidLook } from '../KidDesign.ts';
import { at, ellipse, group, line, shape, type Art } from '../svgArt.ts';
import { ANDY } from './andyColors.ts';

// Andy's 3/4 body from the approved art (`fonte/chars/andy.mjs`, view threeQuarter): art units, feet at 0, 0.

const TAIL_FUR = 'M-73-141C-101-104-151-80-199-92Q-225-99-215-111C-237-122-250-142-250-162Q-248-175-232-165C-236-189-227-222-213-219C-203-218-185-186-162-176C-133-164-110-182-91-175Z';
const TAIL_TIP = 'M-164-176C-185-186-203-218-213-219C-227-222-236-189-232-165Q-248-175-250-162C-250-142-237-122-215-111Q-225-99-199-92C-180-87-161-88-145-93Q-165-99-164-105Q-148-109-145-116Q-172-113-179-123Q-181-130-166-135Q-192-139-189-149Q-187-155-172-156Q-185-168-176-178Z';

/** The fluffy tail, wagging at its root. */
export const andyTail = (look: KidLook): Art =>
  group(`rotate(${swing(look, { degrees: 9, hertz: 1.4, phase: 0.3 })} -82 -158)`, shape(TAIL_FUR, ANDY.fur) + shape(TAIL_TIP, ANDY.cream));

const FOOT = 'M-25-65C-25-50-27-38-31-25C-33-9-20 0 8 0C39 0 58-1 61-13C63-29 47-41 21-43L23-65Z';
const TOES = 'M49-20Q56-13 54-5M35-24Q43-16 41-3M19-23Q27-15 25-2';
const LEG = 'M-38-163Q-9-177 28-165C32-140 24-103 23-65Q23-55 17-58L11-64Q4-53-5-59L-12-65Q-23-55-25-65C-28-87-43-136-38-163Z';
const LEG_EDGE = 'M-25-65C-28-87-43-136-38-163Q-9-177 28-165C32-140 24-103 23-65';

function leg(x: number, y: number, far: boolean): Art {
  const foot = shape(FOOT, far ? ANDY.creamShade : ANDY.cream, 0) + line(FOOT.split('Z')[0]!, 8) + line(TOES, 5);
  return at(x, y, foot + shape(LEG, far ? ANDY.furShade : ANDY.fur, 0) + line(LEG_EDGE, 8));
}

const SHELL = 'M-85-292C-63-319 54-319 81-295C97-275 100-220 111-177Q114-154 93-149Q0-133-92-149Q-114-155-111-175C-105-223-103-270-85-292Z';
const HEM = 'M-111-174C-57-158 58-158 111-174Q114-155 93-149Q0-133-92-149Q-112-153-111-174Z';
const HOOD = 'M-89-282C-118-286-120-319-98-334C-74-351-34-327 4-308C32-324 58-348 81-333C102-321 105-296 83-281C58-294 29-278 6-267C-25-284-61-302-89-282Z';
const HOOD_LINE = 'M-91-294C-94-308-79-317-62-315C-39-312-15-293 6-285C32-301 58-315 78-313';
const HOOD_INSIDE = 'M-28-326Q-8-319 4-308Q17-316 35-327L27-310L31-304L17-299L7-287L-9-299L-17-307Z';
const TICKS = [-87, -68, -49, -30, -10, 10, 30, 49, 68, 87].map((x) => `M${x} ${-163 - 9 * (x / 90) ** 2}l-1 13`).join('');

const pocket = (x: number, scale: number): Art =>
  group(`translate(${x} -174) scale(${scale} 1)`, shape('M-53-28Q0-19 53-28Q55-7 72 12Q5 25-72 12Q-58-4-53-28Z', ANDY.blue, 4.5) + line('M-52-22Q-49-5-60 7M52-22Q49-5 60 7', 3.5));

// One drawstring hanging from the hood, swinging a little.
const string = (x: number, lift: number, look: KidLook): Art =>
  group(`translate(${x} ${-275 + lift}) rotate(${swing(look, { degrees: 7, hertz: 1.1, phase: x })})`,
    line('M0 0C-4 12 1 29 0 39', 12) + line('M0 0C-4 12 1 29 0 39', 7, ANDY.cord) + ellipse({ x: 0, y: 43, rx: 7, ry: 8 }, ANDY.cord, 3));

/** The hoodie: its shell and ribbed hem, the hood with its lining, the kangaroo pocket and the drawstrings. */
const hoodie = (look: KidLook): Art =>
  group('scale(.95 1)', shape(SHELL, ANDY.blue) + shape(HEM, ANDY.blueShade, 5) + line(TICKS, 3.5) + shape(HOOD, ANDY.blue) + line(HOOD_LINE, 5)
    + shape(HOOD_INSIDE, ANDY.cream, 5) + group('translate(0 -8)', pocket(17, 0.85)) + at(21, 0, string(-22, 0, look) + string(21, -5, look)));

/** The legs (the far one shaded) and the hoodie. */
export const andyBody = (look: KidLook): Art => leg(45, -9, true) + leg(-43, -4, false) + hoodie(look);
