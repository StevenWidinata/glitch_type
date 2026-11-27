// Shift, the keycap pangolin: glitch_type's mascot.
// Drawn as pixel art on a tiny canvas and scaled up. Its scales are keycaps, so it curls
// into a ball of keys, catches stray letters with its tongue and reacts to your typing.
import './shift.css';
import { shiftSfx as sfx } from '../core/audio';
import { FONT, GLITCH_CHARS, EMOTES, ZZZ, STAR, type EmoteKind } from './pixels';

// ---------- canvas geometry (design pixels) ----------
const W = 124;
const H = 72;
const OX = 16; // design x -> canvas x
const CX = 44; // mirror axis and the mascot's anchor column
const FLOOR = 68; // first pixel row below the feet
const BALL_X = 44;
const BALL_Y = 52;

const C = {
  outline: '#05000a',
  face: '#2e2447',
  skirt: '#1b1232',
  skirtDk: '#120a24',
  body: '#1c1330',
  rim: '#4a3a6c',
  skin: '#caa3bd',
  skinMid: '#a27b97',
  skinDk: '#6d4967',
  nose: '#2b1429',
  claw: '#efe3d4',
  tongue: '#ff6fae',
  blush: '#e8879f',
  socket: '#0d0717',
  stem: '#ff3860',
  dust: '#5d4b78',
  z: '#9a86b8',
};
const NEON = { pink: '#ff2bd6', cyan: '#00f0ff', green: '#39ff88', yellow: '#ffe94a' };

// ---------- helpers ----------
const rand = (a: number, b: number): number => a + Math.random() * (b - a);
const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const ease = (t: number): number => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const hop = (t: number, d: number, h: number): number => (t < 0 || t > d ? 0 : -Math.round(Math.sin((Math.PI * t) / d) * h));

function hex(c: string): [number, number, number] {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mix(a: string, b: string, t: number): string {
  const x = hex(a);
  const y = hex(b);
  const k = clamp(t, 0, 1);
  return `rgb(${Math.round(lerp(x[0], y[0], k))},${Math.round(lerp(x[1], y[1], k))},${Math.round(lerp(x[2], y[2], k))})`;
}

const CAP_HI = mix(C.face, '#ffffff', 0.14);

/** A pre-rendered pixel shape (with an outline) plus its mirrored copy. */
class Shape {
  private right: HTMLCanvasElement;
  private left: HTMLCanvasElement;
  constructor(
    private x0: number,
    private y0: number,
    private w: number,
    h: number,
    inside: (x: number, y: number) => boolean,
    paint: (x: number, y: number, edge: boolean) => string,
  ) {
    this.right = document.createElement('canvas');
    this.left = document.createElement('canvas');
    for (const cv of [this.right, this.left]) {
      cv.width = w;
      cv.height = h;
    }
    const r = this.right.getContext('2d')!;
    for (let y = y0; y < y0 + h; y++) {
      for (let x = x0; x < x0 + w; x++) {
        if (!inside(x, y)) continue;
        const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
        r.fillStyle = paint(x, y, edge);
        r.fillRect(x - x0, y - y0, 1, 1);
      }
    }
    const l = this.left.getContext('2d')!;
    l.translate(w, 0);
    l.scale(-1, 1);
    l.drawImage(this.right, 0, 0);
  }
  draw(ctx: CanvasRenderingContext2D, dx: number, dy: number, facing: number): void {
    const x = this.x0 + dx;
    const X = facing > 0 ? x : 2 * CX - x - this.w + 1;
    ctx.drawImage(facing > 0 ? this.right : this.left, X + OX, this.y0 + dy);
  }
}

const HEAD_SPANS: Record<number, [number, number]> = {
  49: [65, 69],
  50: [64, 71],
  51: [63, 73],
  52: [63, 75],
  53: [63, 77],
  54: [63, 79],
  55: [63, 81],
  56: [63, 83],
  57: [63, 84],
  58: [63, 84],
  59: [64, 81],
  60: [65, 76],
};

let shapes: { head: Shape; back: Shape; belly: Shape; ball: Shape } | null = null;
function getShapes() {
  if (shapes) return shapes;
  const inHead = (x: number, y: number) => {
    const s = HEAD_SPANS[y];
    return !!s && x >= s[0] && x <= s[1];
  };
  const head = new Shape(63, 49, 22, 12, inHead, (x, y, edge) => {
    if (x >= 82 && y >= 56 && y <= 58) return C.nose;
    if (edge) return C.outline;
    if (y === 58 && x >= 75 && x <= 81) return C.skinDk;
    if (x >= 66 && x <= 67 && y === 50) return C.skinDk;
    if (y >= 59) return C.skinDk;
    if (y >= 57) return C.skinMid;
    return C.skin;
  });
  const inBack = (x: number, y: number) => y <= 62 && ((x - 43.5) / 23) ** 2 + ((y - 58) / 20.5) ** 2 <= 1;
  const back = new Shape(
    20,
    37,
    48,
    26,
    inBack,
    (x, y, edge) => (edge ? (!inBack(x, y - 1) ? C.rim : C.outline) : C.body),
  );
  const BELLY: Record<number, [number, number]> = { 61: [26, 62], 62: [27, 61], 63: [30, 58] };
  const belly = new Shape(
    26,
    61,
    37,
    3,
    (x, y) => !!BELLY[y] && x >= BELLY[y][0] && x <= BELLY[y][1],
    (_x, _y, edge) => (edge ? C.outline : C.skinDk),
  );
  const inBall = (x: number, y: number) => (x - BALL_X) ** 2 + (y - BALL_Y) ** 2 <= 16.2 ** 2;
  const ball = new Shape(
    BALL_X - 17,
    BALL_Y - 17,
    35,
    35,
    inBall,
    (x, y, edge) => (edge ? (!inBall(x, y - 1) ? C.rim : C.outline) : C.body),
  );
  shapes = { head, back, belly, ball };
  return shapes;
}

// ---------- the creature's keycaps ----------
interface Cap {
  legend: string;
  color: string;
  x: number;
  y: number;
  w: number;
  row: number;
  nub: boolean;
  press: number;
  lit: number;
  litColor: string;
  over: string;
  overT: number;
  missing: boolean;
  jit: number;
}

const CAP_LAYOUT: Array<[string, string, number, number, number, number, boolean]> = [
  ['E', NEON.pink, 34, 38, 9, 0, false],
  ['R', NEON.pink, 42, 38, 9, 0, false],
  ['S', NEON.cyan, 30, 46, 9, 1, false],
  ['D', NEON.cyan, 38, 46, 9, 1, false],
  ['F', NEON.cyan, 46, 46, 9, 1, true],
  ['^', NEON.yellow, 24, 54, 14, 2, false],
  ['Z', NEON.green, 37, 54, 9, 2, false],
  ['X', NEON.green, 45, 54, 9, 2, false],
  ['C', NEON.green, 53, 54, 9, 2, false],
];
/** Cap indexes clockwise around the ball, starting at the top; cap 3 sits in the middle. */
const RING = [0, 1, 4, 8, 7, 6, 5, 2];
const BALL_CENTER = 3;
/** Order caps get pressed when Shift "types" along its own back. */
const TYPE_ORDER = [5, 6, 2, 7, 0, 3, 8, 1, 4];
/** Tail scales from the tip to the body; they overlap so the tail reads as one piece. */
const TAIL: Array<[number, number, number, number]> = [
  [0, 63, 5, 5],
  [3, 61, 6, 6],
  [7, 59, 7, 7],
  [12, 56, 8, 8],
  [18, 53, 9, 9],
];

export type Eye = 'open' | 'closed' | 'happy' | 'squint' | 'wide' | 'x';

interface Pose {
  gy: number;
  bob: number;
  rowLift: number;
  headX: number;
  headY: number;
  eye: Eye;
  eyeX: number;
  eyeY: number;
  tongue: number;
  mouth: boolean;
  lift: [number, number, number, number];
  legDx: number;
  tail: number;
  flat: boolean;
  scramble: boolean;
  glitch: number;
  crt: number;
  hidden: boolean;
  boot: number;
}

interface Particle {
  kind: 'px' | 'cap' | 'glyph' | 'z';
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  grav: number;
  ch?: string;
  cap?: number;
  ret?: number;
  rest?: boolean;
  from?: [number, number];
  to?: [number, number];
}

interface Action {
  name: string;
  t: number;
  dur: number;
  lock?: boolean;
  tick(p: Pose, t: number, dt: number): void;
  end?(): void;
}

export type ShiftMove =
  | 'look'
  | 'tongue'
  | 'stretch'
  | 'yawn'
  | 'scratch'
  | 'ripple'
  | 'sniff'
  | 'wander'
  | 'wag'
  | 'sleep'
  | 'pet'
  | 'curl';

export interface ShiftOptions {
  /** Element Shift lives in. Must be position: relative (or absolute/fixed). */
  stage: HTMLElement;
  /** CSS pixels per design pixel. */
  scale?: number;
  /** Distance of the floor from the bottom of the stage, in CSS pixels. */
  floor?: number;
  /** Start position as a fraction of the stage width. */
  start?: number;
  /** Run random idle animations. */
  idle?: boolean;
  /** Seconds without any activity before Shift curls up and sleeps. */
  sleepAfter?: number;
  /** Called with a readable name whenever Shift starts something new. */
  onAction?: (label: string) => void;
  /** Don't put the sprite canvas in the DOM; the host draws it with drawInto(). */
  external?: boolean;
}

/** Actions that keep (or start) Shift curled up; every other action uncurls it first. */
const CURLED_ACTS = new Set(['sleep', 'curl-poke', 'roll', 'spin', 'land', 'dizzy', 'wake']);

const LABELS: Record<string, string> = {
  rest: 'Resting',
  look: 'Looking around',
  tongue: 'Catching a stray letter',
  stretch: 'Stretching',
  yawn: 'Yawning',
  scratch: 'Scratching an itch',
  ripple: 'Typing on its own back',
  sniff: 'Sniffing the floor',
  wander: 'Wandering',
  wag: 'Wagging its tail',
  sleep: 'Asleep',
  wake: 'Waking up',
  pet: 'Being petted',
  curl: 'Curled up',
  startle: 'Startled',
  'curl-poke': 'Curling up',
  roll: 'Rolling away',
  'pop-key': 'Lost a keycap',
  grumpy: 'Grumpy',
  reboot: 'Glitched, rebooting',
  drag: 'Picked up',
  held: 'Grabbed by the claw',
  air: 'Flying',
  land: 'Landing',
  dizzy: 'Dizzy',
  cheer: 'Celebrating a streak',
  spin: 'Spinning for a big streak',
  win: 'Winning',
  lose: 'Sulking after a loss',
  turn: 'Turning around',
};

export class Shift {
  readonly root: HTMLDivElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private buf: HTMLCanvasElement;
  private b: CanvasRenderingContext2D;
  private tint: HTMLCanvasElement;
  private tctx: CanvasRenderingContext2D;
  private hit: HTMLButtonElement;
  private stage: HTMLElement;
  private scale: number;
  private floorInset: number;
  private idleOn: boolean;
  private sleepAfter: number;
  private onAction?: (label: string) => void;

  // world state (CSS px; alt = height above the floor)
  private x = 0;
  private alt = 0;
  private vx = 0;
  private vy = 0;
  private maxImpact = 0;
  private facing: 1 | -1 = 1;
  private mode: 'stand' | 'air' | 'drag' | 'held' = 'stand';
  private external: boolean;
  private heldT = 0;
  private drawLeft = 0;
  private drawTop = 0;
  private curl = 0;
  private curlTarget = 0;
  private roll = 0;

  private caps: Cap[];
  private particles: Particle[] = [];
  private emoteState: { kind: EmoteKind; t: number; dur: number } | null = null;
  private dizzy = 0;
  private act: Action | null = null;
  private lastLabel = '';

  private blinkT = 3;
  private breath = 0;
  private idleT = 3;
  private lastActivity = performance.now();
  private asleep = false;
  private pokes = 0;
  private pokeT = 0;
  private glanceT = 0;
  private winceT = 0;
  private streakN = 0;
  private sinceTypo = 0;
  private typeIdx = 0;
  private scrambleSeed = 0;
  private scrambleT = 0;
  private lastMove = '';

  private pointer: { x: number; y: number; t: number } | null = null;
  private behindT = 0;
  private pet = { lastX: 0, dir: 0, flips: 0, t: 0, cool: 0 };
  private drag: {
    id: number;
    sx: number;
    sy: number;
    active: boolean;
    samples: Array<{ x: number; y: number; t: number }>;
  } | null = null;

  private rm: boolean;
  private rmForced = false;
  private mq: MediaQueryList;
  private raf = 0;
  private last = 0;
  private stageRect: DOMRect;
  private hitKey = '';
  private destroyed = false;

  constructor(opts: ShiftOptions) {
    this.stage = opts.stage;
    this.scale = opts.scale ?? 3;
    this.floorInset = opts.floor ?? 0;
    this.idleOn = opts.idle ?? true;
    this.sleepAfter = opts.sleepAfter ?? 30;
    this.onAction = opts.onAction;
    this.external = opts.external ?? false;
    this.mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.rm = this.mq.matches;

    this.caps = CAP_LAYOUT.map(([legend, color, x, y, w, row, nub]) => ({
      legend,
      color,
      x,
      y,
      w,
      row,
      nub,
      press: 0,
      lit: 0,
      litColor: color,
      over: '',
      overT: 0,
      missing: false,
      jit: 0,
    }));

    this.root = document.createElement('div');
    this.root.className = 'shift';
    this.canvas = document.createElement('canvas');
    this.canvas.width = W;
    this.canvas.height = H;
    this.canvas.setAttribute('aria-hidden', 'true');
    this.ctx = this.canvas.getContext('2d')!;
    this.buf = document.createElement('canvas');
    this.buf.width = W;
    this.buf.height = H;
    this.b = this.buf.getContext('2d')!;
    this.tint = document.createElement('canvas');
    this.tint.width = W;
    this.tint.height = H;
    this.tctx = this.tint.getContext('2d')!;

    this.hit = document.createElement('button');
    this.hit.type = 'button';
    this.hit.className = 'shift-hit';
    this.hit.setAttribute('aria-label', 'Shift, the glitch_type mascot. Press to poke it.');
    if (this.external) this.root.append(this.hit);
    else this.root.append(this.canvas, this.hit);
    this.stage.append(this.root);

    this.stageRect = this.stage.getBoundingClientRect();
    this.x = this.stage.clientWidth * (opts.start ?? 0.5);
    this.applyScale();

    this.hit.addEventListener('pointerdown', this.onDown);
    this.hit.addEventListener('pointermove', this.onMove);
    this.hit.addEventListener('pointerup', this.onUp);
    this.hit.addEventListener('pointercancel', this.onCancel);
    this.hit.addEventListener('click', this.onClick);
    document.addEventListener('pointermove', this.onDocMove, { passive: true });
    document.addEventListener('visibilitychange', this.onVis);
    this.mq.addEventListener('change', this.onMq);

    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  // ---------- public API ----------

  /** Feed a typed character. Correct keys press a keycap on its back; typos pop one off. */
  key(ch: string, correct: boolean): void {
    this.activity();
    if (this.asleep) this.wake(false);
    if (correct) {
      this.streakN++;
      this.sinceTypo++;
      const color = this.streakColor();
      let cap: Cap | null = null;
      for (let i = 0; i < TYPE_ORDER.length; i++) {
        const c = this.caps[TYPE_ORDER[this.typeIdx++ % TYPE_ORDER.length]];
        if (!c.missing) {
          cap = c;
          break;
        }
      }
      if (cap) {
        cap.press = 0.09;
        const up = ch.toUpperCase();
        cap.over = FONT[up] ? up : '';
        cap.overT = 0.5;
        cap.lit = 1;
        cap.litColor = color;
      }
      this.glanceT = 0.3;
      if (this.sinceTypo >= 6) this.returnCap();
      const n = this.streakN;
      if (n === 10 || n === 25 || (n >= 50 && n % 50 === 0)) this.celebrate(n);
    } else {
      this.streakN = 0;
      this.sinceTypo = 0;
      this.winceT = 0.35;
      sfx.wince();
      if (this.caps.filter((c) => c.missing).length < 3 && !this.act?.lock && this.curl < 0.5) this.popCap(4);
    }
  }

  /** Big happy moment, e.g. the end of a won game. */
  win(): void {
    this.activity();
    if (this.asleep) this.wake(false);
    this.start(this.winAct());
  }

  /** Lost a game: Shift flops and sulks for a moment. */
  lose(): void {
    this.activity();
    if (this.asleep) this.wake(false);
    this.start(this.loseAct());
  }

  /** Trigger a specific idle animation (used by the playground). */
  play(move: ShiftMove): void {
    this.activity();
    if (this.act?.lock || this.mode !== 'stand') return;
    if (move === 'sleep') {
      this.start(this.sleepAct());
      return;
    }
    if (this.asleep) this.wake(false);
    const a = this.makeMove(move);
    if (a) this.start(a);
  }

  /** Poke Shift as if it was clicked. */
  poke(fromLeft = Math.random() < 0.5): void {
    this.activity();
    if (this.act?.lock || this.mode !== 'stand') return;
    if (this.asleep) {
      this.wake(true);
      return;
    }
    this.pokes++;
    this.pokeT = 2.5;
    const dir = fromLeft ? 1 : -1;
    switch (this.pokes) {
      case 1:
        this.start(this.startleAct());
        break;
      case 2:
        this.start(this.curlPokeAct());
        break;
      case 3:
        this.start(this.rollAct(dir));
        break;
      case 4:
        this.start(this.popKeyAct());
        break;
      case 5:
        this.start(this.grumpyAct(dir));
        break;
      default:
        this.pokes = 0;
        this.start(this.rebootAct());
    }
  }

  /** Is the point (stage coordinates, CSS px) on Shift's body? */
  contains(px: number, py: number): boolean {
    if (this.mode === 'held' || this.mode === 'drag') return false;
    const [bx, by, bw, bh] = this.hitBox();
    const left = this.drawLeft + (bx + OX) * this.scale;
    const top = this.drawTop + by * this.scale;
    return px >= left && px <= left + bw * this.scale && py >= top && py <= top + bh * this.scale;
  }

  /** Is Shift's body directly below this x, at any height? */
  under(px: number): boolean {
    if (this.mode !== 'stand') return false;
    const [bx, , bw] = this.hitBox();
    const left = this.drawLeft + (bx + OX) * this.scale;
    return px >= left + 6 * this.scale && px <= left + (bw - 6) * this.scale;
  }

  /** A claw (or anything else) grabs Shift: it curls up and lets the host move it. */
  grab(): void {
    this.stopAct();
    this.asleep = false;
    this.drag = null;
    this.hit.classList.remove('is-dragging');
    this.mode = 'held';
    this.heldT = 0;
    this.curlTarget = 1;
    this.vx = 0;
    this.vy = 0;
    this.returnAllCaps();
    this.emote('alert', 0.9);
    sfx.curl();
    this.activity();
    this.label('held');
  }

  /** Move a held Shift so its ball is centred on (x, y) in stage coordinates. */
  holdAt(x: number, y: number): void {
    if (this.mode !== 'held') return;
    this.x = x;
    this.alt = Math.max(0, this.floorY() - y - (FLOOR - BALL_Y) * this.scale);
  }

  /** Shift wriggles free and falls. */
  letGo(): void {
    if (this.mode !== 'held') return;
    this.mode = 'air';
    this.vx = rand(-60, 60) * (this.scale / 2);
    this.vy = 120;
    this.maxImpact = 0;
    this.label('air');
  }

  /** Throw Shift (e.g. caught in the claw machine's tornado). Velocities in CSS px/s, vy up. */
  toss(vx: number, vy: number): void {
    if (this.mode === 'held' || this.mode === 'drag' || this.act?.lock) return;
    this.stopAct();
    this.asleep = false;
    if (this.curlTarget < 1) sfx.curl();
    this.curlTarget = 1;
    this.returnAllCaps();
    this.mode = 'air';
    this.vx = vx;
    this.vy = vy;
    this.maxImpact = 0;
    this.activity();
    this.label('air');
  }

  /** Draw the current frame into another canvas whose coordinates match the stage. */
  drawInto(ctx: CanvasRenderingContext2D): void {
    const smooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.canvas, this.drawLeft, this.drawTop, W * this.scale, H * this.scale);
    ctx.imageSmoothingEnabled = smooth;
  }

  /**
   * A still frame of Shift, cropped to its pixels at 1 design pixel per canvas pixel.
   * Used for the logo, icons and share images so they always match the in-game sprite.
   */
  snapshot(o: { ball?: boolean; tongue?: number; eye?: Eye; roll?: number; facing?: 1 | -1 } = {}): HTMLCanvasElement {
    const saved = { curl: this.curl, roll: this.roll, facing: this.facing, emote: this.emoteState, dizzy: this.dizzy };
    this.curl = o.ball ? 1 : 0;
    this.roll = o.roll ?? 0;
    this.facing = o.facing ?? 1;
    this.emoteState = null;
    this.dizzy = 0;
    const p = this.basePose();
    p.eye = o.eye ?? 'open';
    p.eyeX = 0;
    p.eyeY = 0;
    p.rowLift = 0;
    p.tongue = o.tongue ?? 0;
    this.b.clearRect(0, 0, W, H);
    this.drawCreature(p);
    const data = this.b.getImageData(0, 0, W, H).data;
    let x0 = W;
    let y0 = H;
    let x1 = -1;
    let y1 = -1;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (data[(y * W + x) * 4 + 3] === 0) continue;
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
        y1 = Math.max(y1, y);
      }
    }
    const out = document.createElement('canvas');
    out.width = Math.max(1, x1 - x0 + 1);
    out.height = Math.max(1, y1 - y0 + 1);
    out.getContext('2d')!.drawImage(this.buf, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
    Object.assign(this, { curl: saved.curl, roll: saved.roll, facing: saved.facing, emoteState: saved.emote, dizzy: saved.dizzy });
    return out;
  }

  /** The OS asks for reduced motion. */
  get prefersReducedMotion(): boolean {
    return this.mq.matches;
  }

  /** Radius of the curled-up ball in CSS px. */
  get ballRadius(): number {
    return 15.5 * this.scale;
  }

  /** Current number of clicks in the click chain (0-6). */
  get pokeCount(): number {
    return this.pokes;
  }

  get streak(): number {
    return this.streakN;
  }

  setScale(scale: number): void {
    this.scale = scale;
    this.applyScale();
  }

  /** Force reduced motion on (e.g. from the site setting). The OS preference still applies when off. */
  setReducedMotion(on: boolean): void {
    this.rmForced = on;
    this.rm = on || this.mq.matches;
  }

  setIdle(on: boolean): void {
    this.idleOn = on;
  }

  destroy(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.raf);
    document.removeEventListener('pointermove', this.onDocMove);
    document.removeEventListener('visibilitychange', this.onVis);
    this.mq.removeEventListener('change', this.onMq);
    this.root.remove();
  }

  // ---------- events ----------

  private onMq = (e: MediaQueryListEvent): void => {
    this.rm = e.matches || this.rmForced;
  };

  private onVis = (): void => {
    cancelAnimationFrame(this.raf);
    if (!document.hidden && !this.destroyed) {
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.frame);
    }
  };

  private onDocMove = (e: PointerEvent): void => {
    this.pointer = { x: e.clientX, y: e.clientY, t: performance.now() };
    const hx = this.stageRect.left + this.x;
    const hy = this.stageRect.top + this.floorY() - this.alt;
    if (Math.hypot(e.clientX - hx, e.clientY - hy) < 320) this.activity();
  };

  private onDown = (e: PointerEvent): void => {
    if (e.button !== 0) return;
    this.hit.setPointerCapture(e.pointerId);
    this.drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, active: false, samples: [] };
  };

  private onMove = (e: PointerEvent): void => {
    const d = this.drag;
    if (d && d.id === e.pointerId) {
      if (!d.active && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 6) this.beginDrag();
      if (d.active) {
        const r = this.stage.getBoundingClientRect();
        this.stageRect = r;
        const half = 16 * this.scale;
        this.x = clamp(e.clientX - r.left, half, r.width - half);
        this.alt = clamp(this.floorY() - (e.clientY - r.top) - (FLOOR - BALL_Y) * this.scale, 0, this.floorY() - 32 * this.scale);
        d.samples.push({ x: e.clientX, y: e.clientY, t: performance.now() });
        if (d.samples.length > 8) d.samples.shift();
      }
      return;
    }
    // petting: a mouse moving back and forth over Shift without pressing
    if (e.pointerType !== 'mouse' || e.buttons !== 0) return;
    const dx = e.clientX - this.pet.lastX;
    this.pet.lastX = e.clientX;
    if (Math.abs(dx) < 3) return;
    const dir = Math.sign(dx);
    if (dir !== this.pet.dir) {
      this.pet.dir = dir;
      this.pet.flips++;
      this.pet.t = 1.2;
    }
    if (this.pet.flips >= 5 && this.pet.cool <= 0 && this.mode === 'stand' && !this.act?.lock && !this.asleep) {
      this.pet.flips = 0;
      this.pet.cool = 4;
      this.activity();
      this.start(this.petAct());
    }
  };

  private onUp = (e: PointerEvent): void => {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    this.drag = null;
    if (this.hit.hasPointerCapture(e.pointerId)) this.hit.releasePointerCapture(e.pointerId);
    if (d.active) {
      this.release(d.samples);
    } else {
      this.poke(e.clientX < this.stageRect.left + this.x);
    }
  };

  private onCancel = (e: PointerEvent): void => {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    this.drag = null;
    if (d.active) this.release([]);
  };

  /** Keyboard activation (Enter / Space) arrives as a click with detail 0. */
  private onClick = (e: MouseEvent): void => {
    if (e.detail === 0) this.poke();
  };

  private beginDrag(): void {
    if (!this.drag || this.act?.lock || this.mode === 'held') return;
    this.drag.active = true;
    this.activity();
    if (this.asleep) this.asleep = false;
    this.stopAct();
    this.mode = 'drag';
    this.curlTarget = 1;
    this.vx = 0;
    this.vy = 0;
    this.hit.classList.add('is-dragging');
    this.returnAllCaps();
    sfx.curl();
    this.label('drag');
  }

  private release(samples: Array<{ x: number; y: number; t: number }>): void {
    this.hit.classList.remove('is-dragging');
    let vx = 0;
    let vy = 0;
    if (samples.length >= 2) {
      const a = samples[0];
      const z = samples[samples.length - 1];
      const dt = Math.max(16, z.t - a.t) / 1000;
      if (performance.now() - z.t < 120) {
        vx = (z.x - a.x) / dt;
        vy = -(z.y - a.y) / dt;
      }
    }
    const cap = 2600;
    this.vx = clamp(vx, -cap, cap);
    this.vy = clamp(vy, -cap, cap);
    this.maxImpact = 0;
    this.mode = 'air';
    this.label('air');
  }

  // ---------- loop ----------

  private frame = (now: number): void => {
    if (this.destroyed) return;
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.update(dt, now);
    this.raf = requestAnimationFrame(this.frame);
  };

  private floorY(): number {
    return this.stage.clientHeight - this.floorInset;
  }

  private activity(): void {
    this.lastActivity = performance.now();
  }

  private update(dt: number, now: number): void {
    this.stageRect = this.stage.getBoundingClientRect();
    const s = this.scale;

    // timers
    this.blinkT -= dt;
    if (this.blinkT < 0) this.blinkT = rand(2.2, 5.5);
    if (this.pokeT > 0) {
      this.pokeT -= dt;
      if (this.pokeT <= 0) this.pokes = 0;
    }
    if (this.pet.t > 0) {
      this.pet.t -= dt;
      if (this.pet.t <= 0) this.pet.flips = 0;
    }
    this.pet.cool -= dt;
    this.glanceT -= dt;
    this.winceT -= dt;
    this.dizzy -= dt;
    this.breath += dt;
    this.scrambleT -= dt;
    if (this.scrambleT <= 0) {
      this.scrambleT = 0.07;
      this.scrambleSeed = Math.floor(Math.random() * 1e6);
    }

    // physics
    if (this.mode === 'air') this.physics(dt);
    else if (this.mode === 'held') {
      this.curlTarget = 1;
      this.roll = this.rm ? 0 : Math.sin(now / 45) * 0.2;
      const before = this.heldT;
      this.heldT += dt;
      if (before < 0.6 && this.heldT >= 0.6) {
        this.emote('anger', 0.9);
        sfx.grumble();
      }
    }
    else if (this.mode === 'stand') {
      const half = (this.curl > 0.5 ? 16 : 40) * s;
      const w = this.stage.clientWidth;
      const target = w < half * 2 ? w / 2 : clamp(this.x, half, w - half);
      this.x += (target - this.x) * Math.min(1, dt * 6);
    }

    // curl easing
    const rate = this.asleep ? 2.2 : 7;
    if (this.curl < this.curlTarget) this.curl = Math.min(this.curlTarget, this.curl + rate * dt);
    else if (this.curl > this.curlTarget) this.curl = Math.max(this.curlTarget, this.curl - rate * dt);

    // caps
    for (const c of this.caps) {
      c.press -= dt;
      c.overT -= dt;
      c.lit = Math.max(0, c.lit - dt * 1.4);
      c.jit = 0;
    }

    // pose
    const p = this.basePose();
    if (this.act) {
      const a = this.act;
      a.t += dt;
      a.tick(p, a.t, dt);
      if (this.act === a && a.t >= a.dur) {
        this.act = null;
        a.end?.();
        if (!this.act) this.label('rest');
      }
    } else if (this.mode === 'stand') {
      if (this.curlTarget > 0 && !this.asleep) {
        this.curlTarget = 0;
        sfx.uncurl();
      }
      this.scheduleIdle(dt, now);
    }

    this.updateParticles(dt);
    if (this.emoteState) {
      this.emoteState.t += dt;
      if (this.emoteState.t >= this.emoteState.dur) this.emoteState = null;
    }

    this.render(p);
    this.place(p);
  }

  private physics(dt: number): void {
    const s = this.scale;
    const half = 16 * s;
    const w = this.stage.clientWidth;
    const top = this.floorY() - 32 * s;
    this.vy -= 2600 * dt;
    this.x += this.vx * dt;
    this.alt += this.vy * dt;
    this.roll += ((this.vx * dt) / (15 * s)) * this.facing;
    if (Math.abs(this.vx) > 30) this.facing = this.vx > 0 ? 1 : -1;
    if (this.x < half || this.x > w - half) {
      this.x = clamp(this.x, half, w - half);
      if (Math.abs(this.vx) > 120) sfx.land(Math.abs(this.vx) / 2200);
      this.vx = -this.vx * 0.55;
    }
    if (this.alt > top) {
      this.alt = top;
      this.vy = -Math.abs(this.vy) * 0.4;
    }
    if (this.alt <= 0) {
      this.alt = 0;
      const impact = -this.vy;
      if (impact > 180) {
        this.maxImpact = Math.max(this.maxImpact, impact);
        sfx.land(impact / 1600);
        this.dust(BALL_X, FLOOR - 1, impact > 700 ? 6 : 3);
        this.vy = impact * 0.42;
      } else {
        this.vy = 0;
        this.vx *= Math.exp(-2.6 * dt);
        if (Math.abs(this.vx) < 18) {
          this.vx = 0;
          this.mode = 'stand';
          this.start(this.landAct(this.maxImpact > 1100));
        }
      }
    }
  }

  private basePose(): Pose {
    const p: Pose = {
      gy: 0,
      bob: 0,
      rowLift: 0,
      headX: 0,
      headY: 0,
      eye: 'open',
      eyeX: 0,
      eyeY: 0,
      tongue: 0,
      mouth: false,
      lift: [0, 0, 0, 0],
      legDx: 0,
      tail: 0,
      flat: false,
      scramble: false,
      glitch: 0,
      crt: 0,
      hidden: false,
      boot: -1,
    };
    // look at the pointer
    const ptr = this.pointer;
    if (ptr && performance.now() - ptr.t < 4000 && this.mode === 'stand') {
      const hx = this.stageRect.left + this.x + 24 * this.facing * this.scale;
      const hy = this.stageRect.top + this.floorY() - this.alt - 16 * this.scale;
      const dx = (ptr.x - hx) * this.facing;
      const dy = ptr.y - hy;
      p.eyeX = dx > 40 ? 1 : dx < -40 ? -1 : 0;
      p.eyeY = dy < -50 ? -1 : dy > 60 ? 1 : 0;
      if (dx < -60 && !this.act && this.curl < 0.05) this.behindT += 1 / 60;
      else this.behindT = 0;
    }
    if (this.glanceT > 0) p.eyeY = 1;
    if (this.winceT > 0) {
      p.eye = 'squint';
      p.headX = -1;
    }
    if (this.blinkT < 0.12 && p.eye === 'open') p.eye = 'closed';
    if (!this.rm && !this.act && this.curl < 0.05) p.rowLift = Math.sin(this.breath * 2.6) > 0.55 ? -1 : 0;
    if (this.dizzy > 0) p.eye = 'x';
    return p;
  }

  private scheduleIdle(dt: number, now: number): void {
    if (this.asleep || this.curl > 0.05) return;
    if (this.behindT > 1.2) {
      this.behindT = 0;
      this.start(this.turnAct());
      return;
    }
    if ((now - this.lastActivity) / 1000 > this.sleepAfter && this.idleOn) {
      this.start(this.sleepAct());
      return;
    }
    if (!this.idleOn) return;
    this.idleT -= dt;
    if (this.idleT > 0) return;
    this.idleT = this.rm ? rand(9, 15) : rand(2.5, 6);
    const pool: Array<[ShiftMove, number]> = [
      ['look', 3],
      ['tongue', 3],
      ['stretch', 2],
      ['yawn', 1.4],
      ['scratch', 2],
      ['ripple', 2],
      ['sniff', 2],
      ['wag', 1.5],
    ];
    if (!this.rm && !this.caps.some((c) => c.missing)) pool.push(['wander', 3]);
    const options = pool.filter(([m]) => m !== this.lastMove);
    const total = options.reduce((a, [, w]) => a + w, 0);
    let r = Math.random() * total;
    for (const [m, w] of options) {
      r -= w;
      if (r <= 0) {
        this.lastMove = m;
        const a = this.makeMove(m);
        if (a) this.start(a);
        return;
      }
    }
  }

  private start(a: Action): void {
    this.stopAct();
    this.act = a;
    this.label(a.name);
    if (!CURLED_ACTS.has(a.name) && this.curlTarget > 0 && this.mode === 'stand') {
      this.curlTarget = 0;
      this.roll = 0;
      sfx.uncurl();
    }
  }

  private stopAct(): void {
    const prev = this.act;
    this.act = null;
    prev?.end?.();
  }

  private label(name: string): void {
    if (name === this.lastLabel) return;
    this.lastLabel = name;
    this.onAction?.(LABELS[name] ?? name);
  }

  private emote(kind: EmoteKind, dur = 1.2): void {
    this.emoteState = { kind, t: 0, dur };
  }

  private streakColor(): string {
    const n = this.streakN;
    return n < 10 ? NEON.cyan : n < 25 ? NEON.green : n < 50 ? NEON.yellow : NEON.pink;
  }

  private wave(color: string, gap = 0.06, from = 0): Array<[number, number]> {
    return TYPE_ORDER.map((ci, i) => [ci, from + i * gap]).map(([ci, t]) => {
      this.caps[ci].litColor = color;
      return [ci, t] as [number, number];
    });
  }

  // ---------- the moves ----------

  private makeMove(m: ShiftMove): Action | null {
    switch (m) {
      case 'look':
        return this.lookAct();
      case 'tongue':
        return this.tongueAct();
      case 'stretch':
        return this.stretchAct();
      case 'yawn':
        return this.yawnAct();
      case 'scratch':
        return this.scratchAct();
      case 'ripple':
        return this.rippleAct();
      case 'sniff':
        return this.sniffAct();
      case 'wander':
        return this.wanderAct();
      case 'wag':
        return this.wagAct();
      case 'sleep':
        return this.sleepAct();
      case 'pet':
        return this.petAct();
      case 'curl':
        return this.curlPokeAct();
    }
  }

  private lookAct(): Action {
    const turn = Math.random() < 0.3;
    let turned = false;
    return {
      name: 'look',
      t: 0,
      dur: 2.6,
      tick: (p, t) => {
        if (t > 0.4 && t < 1.2) {
          p.eyeX = -1;
          p.headX = -1;
        } else if (t >= 1.2 && t < 2.0) {
          p.eyeX = 1;
          p.eyeY = -1;
          p.headX = 1;
          p.headY = -1;
        }
        if (turn && !turned && t > 2.3) {
          turned = true;
          this.facing = this.facing > 0 ? -1 : 1;
        }
      },
    };
  }

  private tongueAct(): Action {
    const letter = pick('ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''));
    const f = this.facing;
    const tipX = f > 0 ? 85 : 2 * CX - 85;
    const glyph: Particle = {
      kind: 'glyph',
      x: tipX + f * 18,
      y: 30,
      vx: 0,
      vy: 0,
      life: 0,
      max: 1.15,
      color: pick([NEON.pink, NEON.cyan, NEON.green, NEON.yellow]),
      grav: 0,
      ch: letter,
      from: [tipX + f * 20, 28],
      to: [tipX + f * 8 - 1, 55],
    };
    let caught = false;
    let added = false;
    let target: Cap | null = null;
    return {
      name: 'tongue',
      t: 0,
      dur: 2.3,
      tick: (p, t) => {
        if (!added) {
          added = true;
          this.particles.push(glyph);
        }
        if (t < 1.1) {
          p.eyeX = 1;
          p.eyeY = t < 0.6 ? -1 : 0;
        }
        if (t >= 0.95 && t < 1.15) p.tongue = Math.round(((t - 0.95) / 0.2) * 8);
        if (t >= 1.15 && !caught) {
          caught = true;
          this.particles = this.particles.filter((q) => q !== glyph);
          sfx.gulp();
          const free = this.caps.filter((c) => !c.missing);
          target = free.length ? pick(free) : null;
        }
        if (t >= 1.15 && t < 1.35) p.tongue = Math.round((1 - (t - 1.15) / 0.2) * 8);
        if (t >= 1.4 && target) {
          if (target.overT < 2.5 && t < 1.45) {
            target.over = letter;
            target.overT = 3;
            target.lit = 1;
            target.litColor = glyph.color;
            target.press = 0.1;
          }
          if (t < 1.9) p.eye = 'happy';
        }
        if (t > 1.3 && t < 1.5) p.bob = 1;
      },
      end: () => {
        this.particles = this.particles.filter((q) => q !== glyph);
      },
    };
  }

  private stretchAct(): Action {
    return {
      name: 'stretch',
      t: 0,
      dur: 2.4,
      tick: (p, t) => {
        const k = t < 0.3 ? 0 : t < 0.6 ? 1 : t < 1.7 ? 2 : t < 2.0 ? 1 : 0;
        p.legDx = k;
        p.headX = k;
        p.headY = k > 1 ? 1 : 0;
        p.tail = -k;
        p.rowLift = k > 1 ? 1 : 0;
        if (k > 0) p.eye = 'closed';
      },
    };
  }

  private yawnAct(): Action {
    let sounded = false;
    return {
      name: 'yawn',
      t: 0,
      dur: 2.2,
      tick: (p, t) => {
        if (t > 0.2 && t < 1.4) {
          p.headY = -1;
          p.eye = 'closed';
          p.mouth = true;
          if (!sounded) {
            sounded = true;
            sfx.yawn();
          }
          if (t > 0.6 && t < 1.1) p.tongue = 1;
        }
        if (t >= 1.4 && t < 1.6) p.eye = 'closed';
      },
    };
  }

  private scratchAct(): Action {
    let nextClack = 0.3;
    return {
      name: 'scratch',
      t: 0,
      dur: 2.2,
      tick: (p, t) => {
        if (t > 0.2 && t < 1.8) {
          p.lift[0] = 2 + (Math.sin(t * 42) > 0 ? 1 : 0);
          p.headY = 1;
          p.eye = 'happy';
          const c = this.caps[5];
          c.jit = Math.sin(t * 42) > 0 ? 1 : 0;
          if (t > nextClack) {
            nextClack += 0.22;
            sfx.clack();
          }
        }
      },
    };
  }

  private rippleAct(): Action {
    const color = pick([NEON.cyan, NEON.pink, NEON.green]);
    const steps = this.wave(color, 0.11, 0.25);
    const done = new Set<number>();
    return {
      name: 'ripple',
      t: 0,
      dur: 1.9,
      tick: (p, t) => {
        for (const [ci, at] of steps) {
          if (t >= at && !done.has(ci)) {
            done.add(ci);
            const c = this.caps[ci];
            c.press = 0.1;
            c.lit = 1;
            sfx.clack();
          }
        }
        if (t > 0.3 && t < 1.6) p.eye = 'happy';
      },
    };
  }

  private sniffAct(): Action {
    let nextDust = 0.4;
    return {
      name: 'sniff',
      t: 0,
      dur: 2.4,
      tick: (p, t) => {
        if (t > 0.2 && t < 2.1) {
          p.headY = 2;
          p.eyeY = 1;
          const burst = (t > 0.4 && t < 0.9) || (t > 1.3 && t < 1.8);
          p.headX = burst && Math.sin(t * 60) > 0 ? 2 : 1;
          if (burst && t > nextDust) {
            nextDust = t + 0.12;
            this.dust(85, FLOOR - 1, 1);
          }
        }
      },
    };
  }

  private wanderAct(): Action {
    const s = this.scale;
    const w = this.stage.clientWidth;
    const half = 40 * s;
    const lo = half;
    const hi = Math.max(half, w - half);
    let target = rand(lo, hi);
    if (Math.abs(target - this.x) < 30 * s) target = this.x < w / 2 ? hi - rand(0, 20) : lo + rand(0, 20);
    const dist = target - this.x;
    const speed = 11 * s;
    const dur = Math.min(6, Math.abs(dist) / speed);
    const dir = dist >= 0 ? 1 : -1;
    let phase = 0;
    return {
      name: 'wander',
      t: 0,
      dur: dur + 0.2,
      tick: (p, t, dt) => {
        if (t < 0.15) {
          this.facing = dir;
          return;
        }
        if (t > dur + 0.15) return;
        this.x += dir * speed * dt;
        phase += dt * 9;
        const a = Math.sin(phase) > 0;
        p.lift = a ? [1, 0, 0, 1] : [0, 1, 1, 0];
        p.bob = Math.sin(phase * 2) > 0.5 ? -1 : 0;
        p.tail = Math.sin(phase) > 0 ? 1 : 0;
      },
    };
  }

  private wagAct(): Action {
    return {
      name: 'wag',
      t: 0,
      dur: 1.6,
      tick: (p, t) => {
        p.tail = Math.round(Math.sin(t * 16) * 2);
        if (t > 0.3 && t < 1.3) p.eye = 'happy';
      },
    };
  }

  private turnAct(): Action {
    let turned = false;
    return {
      name: 'turn',
      t: 0,
      dur: 0.45,
      tick: (p, t) => {
        if (t < 0.15) p.eye = 'closed';
        else if (!turned) {
          turned = true;
          this.facing = this.facing > 0 ? -1 : 1;
        }
        p.gy = hop(t, 0.3, 1);
      },
    };
  }

  private sleepAct(): Action {
    let nextZ = 0.6;
    return {
      name: 'sleep',
      t: 0,
      dur: Infinity,
      tick: (p, t) => {
        this.asleep = true;
        this.curlTarget = 1;
        this.roll *= 0.9;
        if (this.curl > 0.95) {
          if (!this.rm) p.gy = Math.sin(t * 2.2) > 0.6 ? -1 : 0;
          if (t > nextZ) {
            nextZ = t + 1.6;
            const f = this.facing;
            this.particles.push({
              kind: 'z',
              x: BALL_X + f * 8,
              y: 38,
              vx: f * 4,
              vy: -7,
              life: 0,
              max: 2.4,
              color: C.z,
              grav: 0,
            });
          }
        } else {
          p.eye = 'closed';
        }
      },
      end: () => {
        this.asleep = false;
      },
    };
  }

  private wake(startled: boolean): void {
    this.asleep = false;
    this.activity();
    let uncurled = false;
    this.start({
      name: 'wake',
      t: 0,
      dur: startled ? 1.1 : 0.7,
      tick: (p, t) => {
        if (!uncurled) {
          uncurled = true;
          this.curlTarget = 0;
          sfx.uncurl();
          if (startled) {
            this.emote('alert', 0.8);
            sfx.chirp();
          }
        }
        if (startled) {
          p.eye = 'wide';
          p.gy = hop(t - 0.2, 0.35, 4);
        } else if (t < 0.4) p.eye = 'closed';
      },
    });
  }

  private petAct(): Action {
    let purred = false;
    const steps = this.wave(NEON.pink, 0.07, 0.1);
    const done = new Set<number>();
    return {
      name: 'pet',
      t: 0,
      dur: 1.9,
      tick: (p, t) => {
        if (!purred) {
          purred = true;
          this.emote('heart', 1.4);
          sfx.purr();
        }
        p.eye = 'happy';
        p.tail = Math.round(Math.sin(t * 14) * 2);
        p.bob = !this.rm && Math.sin(t * 22) > 0.3 ? -1 : 0;
        for (const [ci, at] of steps) {
          if (t >= at && !done.has(ci)) {
            done.add(ci);
            this.caps[ci].lit = 0.8;
          }
        }
      },
    };
  }

  // click chain
  private startleAct(): Action {
    let fired = false;
    return {
      name: 'startle',
      t: 0,
      dur: 0.6,
      tick: (p, t) => {
        if (!fired) {
          fired = true;
          this.emote('alert', 0.8);
          sfx.chirp();
        }
        p.eye = 'wide';
        p.gy = hop(t, 0.35, 4);
      },
    };
  }

  private curlPokeAct(): Action {
    let state = 0;
    return {
      name: 'curl-poke',
      t: 0,
      dur: 1.2,
      tick: (_p, t) => {
        if (state === 0) {
          state = 1;
          this.curlTarget = 1;
          sfx.curl();
        }
        if (t < 0.85) this.roll = Math.sin(t * 22) * 0.12;
        if (t >= 0.85 && state === 1) {
          state = 2;
          this.roll = 0;
          this.curlTarget = 0;
          sfx.uncurl();
        }
      },
    };
  }

  private rollAct(dir: number): Action {
    let launched = false;
    return {
      name: 'roll',
      t: 0,
      dur: 0.2,
      tick: (_p, t) => {
        if (t < 0.02 && this.curlTarget < 1) {
          this.curlTarget = 1;
          sfx.curl();
        }
        if (t >= 0.16 && !launched) {
          launched = true;
          const s = this.scale;
          let d = dir;
          const w = this.stage.clientWidth;
          if (d > 0 && this.x > w - 70 * s) d = -1;
          if (d < 0 && this.x < 70 * s) d = 1;
          this.vx = d * rand(95, 125) * s;
          this.vy = 110 * (s / 3);
          this.maxImpact = 0;
          this.mode = 'air';
          this.act = null;
          this.label('roll');
        }
      },
    };
  }

  private popKeyAct(): Action {
    let fired = false;
    return {
      name: 'pop-key',
      t: 0,
      dur: 1.2,
      tick: (p, t) => {
        if (!fired) {
          fired = true;
          this.popCap(2.4);
        }
        if (t < 0.35) {
          p.eye = 'squint';
          p.gy = hop(t, 0.25, 2);
        } else {
          p.eyeX = -1;
          p.eyeY = 1;
          if (t < 0.45 && !this.emoteState) this.emote('question', 1);
        }
      },
    };
  }

  private grumpyAct(dir: number): Action {
    let fired = false;
    let turned = false;
    let lastStomp = -1;
    return {
      name: 'grumpy',
      t: 0,
      dur: 1.9,
      tick: (p, t) => {
        if (!fired) {
          fired = true;
          this.emote('anger', 1.4);
          sfx.grumble();
        }
        if (t < 0.9) {
          p.eye = 'squint';
          const k = Math.floor(t * 9);
          p.lift = k % 2 ? [0, 2, 0, 0] : [0, 0, 0, 2];
          if (k !== lastStomp && k % 2 === 0) {
            lastStomp = k;
            this.dust(58, FLOOR - 1, 1);
          }
        } else {
          if (!turned) {
            turned = true;
            // turn its back on whoever poked it
            this.facing = dir > 0 ? 1 : -1;
          }
          p.eye = 'closed';
          p.headY = 1;
          p.tail = t < 1.2 ? -2 : 0;
        }
      },
    };
  }

  private rebootAct(): Action {
    const s = { glitch1: false, glitch2: false, off: false, boot: false, back: false };
    return {
      name: 'reboot',
      t: 0,
      dur: 3.5,
      lock: true,
      tick: (p, t) => {
        if (t < 1.0) {
          if (!s.glitch1) {
            s.glitch1 = true;
            sfx.glitch();
          }
          if (t > 0.5 && !s.glitch2) {
            s.glitch2 = true;
            sfx.glitch();
          }
          p.glitch = this.rm ? 0.2 : 0.35 + t * 0.65;
          p.scramble = true;
          p.eye = Math.random() < 0.5 ? 'x' : 'wide';
          if (!this.rm) p.gy = Math.round(rand(-1, 1));
        } else if (t < 1.45) {
          if (!s.off) {
            s.off = true;
            sfx.crtOff();
          }
          p.crt = (t - 1.0) / 0.45;
        } else if (t < 2.5) {
          p.hidden = true;
          if (t >= 2.0) {
            if (!s.boot) {
              s.boot = true;
              sfx.boot();
            }
            p.boot = Math.min(5, Math.floor((t - 2.0) / 0.09) + 1);
          }
        } else {
          if (!s.back) {
            s.back = true;
            this.wave(NEON.green, 0.05, 0).forEach(([ci, at]) => {
              window.setTimeout(() => {
                this.caps[ci].lit = 1;
                this.caps[ci].press = 0.08;
              }, at * 1000);
            });
          }
          if (t < 2.85) p.eye = 'closed';
          if (t > 2.9 && t < 2.95 && !this.emoteState) this.emote('dots', 0.9);
        }
      },
    };
  }

  private landAct(dizzy: boolean): Action {
    let opened = false;
    return {
      name: dizzy ? 'dizzy' : 'land',
      t: 0,
      dur: dizzy ? 2.3 : 0.7,
      tick: (p, t) => {
        if (t > 0.3 && !opened) {
          opened = true;
          this.curlTarget = 0;
          this.roll = 0;
          sfx.uncurl();
          if (dizzy) this.dizzy = 1.8;
        }
        if (!dizzy && t > 0.3 && t < 0.5) p.eye = 'closed';
      },
    };
  }

  private celebrate(n: number): void {
    if (this.act?.lock || this.mode !== 'stand') return;
    const big = n >= 50;
    const color = this.streakColor();
    const steps = this.wave(color, 0.05, 0);
    const done = new Set<number>();
    let fired = false;
    this.start({
      name: big ? 'spin' : 'cheer',
      t: 0,
      dur: big ? 1.4 : 1.0,
      tick: (p, t, dt) => {
        if (!fired) {
          fired = true;
          this.emote('spark', 1);
          sfx.cheer();
          if (big) {
            this.curlTarget = 1;
            sfx.curl();
          }
        }
        for (const [ci, at] of steps) {
          if (t >= at && !done.has(ci)) {
            done.add(ci);
            this.caps[ci].lit = 1;
          }
        }
        if (big) {
          if (t < 0.95) {
            this.roll += dt * 16 * this.facing;
            p.gy = hop(t - 0.1, 0.8, 8);
          } else if (this.curlTarget > 0) {
            this.curlTarget = 0;
            this.roll = 0;
            sfx.uncurl();
          }
          if (t > 1.0) p.eye = 'happy';
        } else {
          p.eye = 'happy';
          p.gy = hop(t, 0.4, 4) + hop(t - 0.45, 0.35, 3);
        }
      },
    });
  }

  private winAct(): Action {
    const colors = [NEON.cyan, NEON.pink, NEON.green, NEON.yellow];
    let fired = 0;
    return {
      name: 'win',
      t: 0,
      dur: 2.4,
      tick: (p, t) => {
        if (fired === 0) {
          fired = 1;
          sfx.cheer();
          this.emote('heart', 1.1);
        }
        if (t > 1.1 && fired === 1) {
          fired = 2;
          this.emote('spark', 1.1);
          sfx.cheer();
        }
        p.eye = 'happy';
        p.gy = hop(t, 0.4, 5) + hop(t - 0.5, 0.4, 5) + hop(t - 1.0, 0.5, 7);
        p.tail = Math.round(Math.sin(t * 16) * 2);
        const k = Math.floor(t * 10);
        this.caps.forEach((c, i) => {
          c.litColor = colors[(i + k) % colors.length];
          c.lit = Math.max(c.lit, 0.9);
        });
      },
    };
  }

  private loseAct(): Action {
    let fired = false;
    return {
      name: 'lose',
      t: 0,
      dur: 3,
      tick: (p, t) => {
        if (!fired) {
          fired = true;
          sfx.sad();
        }
        if (t > 0.15) {
          p.flat = true;
          p.bob = 2;
          p.headY = 3;
          p.eye = 'closed';
          p.tail = 1;
          if (t > 0.6 && t < 0.65 && !this.emoteState) this.emote('dots', 1.6);
        }
      },
    };
  }

  // ---------- keycaps that come off ----------

  private capSlot(i: number): [number, number] {
    const c = this.caps[i];
    const k = ease(this.curl);
    const [bx, by] = this.ballPos(i);
    const x = Math.round(lerp(c.x, bx, k));
    const y = Math.round(lerp(c.y, by, k));
    const w = Math.round(lerp(c.w, 9, k));
    return [this.facing > 0 ? x : 2 * CX - x - w + 1, y];
  }

  private ballPos(i: number): [number, number] {
    if (i === BALL_CENTER) return [BALL_X - 4, BALL_Y - 4];
    const j = RING.indexOf(i);
    const a = -Math.PI / 2 + (j * Math.PI) / 4 + this.roll;
    return [BALL_X + Math.cos(a) * 10 - 4.5, BALL_Y + Math.sin(a) * 10 - 4.5];
  }

  private popCap(returnAfter: number): void {
    const free = this.caps.map((c, i) => [c, i] as const).filter(([c]) => !c.missing);
    if (!free.length) return;
    const [cap, i] = pick(free);
    const [x, y] = this.capSlot(i);
    cap.missing = true;
    sfx.pop();
    const side = Math.random() < 0.5 ? -1 : 1;
    this.particles.push({
      kind: 'cap',
      x,
      y,
      vx: side * rand(18, 30),
      vy: -70,
      life: 0,
      max: returnAfter,
      color: cap.color,
      grav: 300,
      cap: i,
    });
  }

  private returnCap(): void {
    const p = this.particles.find((q) => q.kind === 'cap' && q.ret === undefined);
    if (p) {
      p.ret = 0;
      p.from = [p.x, p.y];
    }
  }

  private returnAllCaps(): void {
    for (const q of this.particles) {
      if (q.kind === 'cap' && q.cap !== undefined) this.caps[q.cap].missing = false;
    }
    this.particles = this.particles.filter((q) => q.kind !== 'cap');
  }

  private dust(x: number, y: number, n: number): void {
    const X = this.facing > 0 ? x : 2 * CX - x;
    for (let i = 0; i < n; i++) {
      this.particles.push({
        kind: 'px',
        x: X + rand(-2, 2),
        y,
        vx: rand(-14, 14),
        vy: rand(-14, -4),
        life: 0,
        max: rand(0.3, 0.55),
        color: C.dust,
        grav: 30,
      });
    }
  }

  private updateParticles(dt: number): void {
    const keep: Particle[] = [];
    for (const q of this.particles) {
      q.life += dt;
      if (q.kind === 'cap') {
        if (q.ret !== undefined) {
          q.ret += dt / 0.4;
          const [tx, ty] = this.capSlot(q.cap!);
          const k = ease(Math.min(1, q.ret));
          q.x = lerp(q.from![0], tx, k);
          q.y = lerp(q.from![1], ty, k) - Math.sin(Math.PI * Math.min(1, q.ret)) * 12;
          if (q.ret >= 1) {
            const c = this.caps[q.cap!];
            c.missing = false;
            c.lit = 1;
            c.litColor = c.color;
            c.press = 0.08;
            sfx.clack();
            continue;
          }
        } else {
          if (!q.rest) {
            q.vy += q.grav * dt;
            q.x += q.vx * dt;
            q.y += q.vy * dt;
            if (q.y >= FLOOR - 9) {
              q.y = FLOOR - 9;
              if (q.vy > 40) {
                q.vy = -q.vy * 0.35;
                q.vx *= 0.6;
                sfx.clack();
              } else {
                q.rest = true;
              }
            }
          }
          if (q.life >= q.max) this.returnCap();
        }
        keep.push(q);
        continue;
      }
      if (q.life >= q.max) continue;
      if (q.kind === 'glyph' && q.from && q.to) {
        const k = Math.min(1, q.life / q.max);
        q.x = lerp(q.from[0], q.to[0], ease(k)) + Math.sin(q.life * 7) * 2 * (1 - k);
        q.y = lerp(q.from[1], q.to[1], ease(k));
      } else {
        q.vy += q.grav * dt;
        q.x += q.vx * dt;
        q.y += q.vy * dt;
        if (q.kind === 'z') q.x += Math.sin(q.life * 3) * 0.15;
      }
      keep.push(q);
    }
    this.particles = keep;
  }

  // ---------- drawing ----------

  /** Raw rectangle in design coordinates, already mirrored. */
  private raw(x: number, y: number, w: number, h: number, c: string): void {
    if (w <= 0 || h <= 0) return;
    this.b.fillStyle = c;
    this.b.fillRect(Math.round(x) + OX, Math.round(y), w, h);
  }

  /** Rectangle in facing-right design coordinates, mirrored when facing left. */
  private mr(x: number, y: number, w: number, h: number, c: string): void {
    const X = this.facing > 0 ? x : 2 * CX - x - w + 1;
    this.raw(X, y, w, h, c);
  }

  private glyph(ch: string, x: number, y: number, color: string): void {
    const g = FONT[ch];
    if (!g) return;
    this.b.fillStyle = color;
    for (let r = 0; r < g.length; r++) {
      for (let c = 0; c < g[r].length; c++) {
        if (g[r][c] === '1') this.b.fillRect(Math.round(x) + c + OX, Math.round(y) + r, 1, 1);
      }
    }
  }

  private bitmap(rows: string[], x: number, y: number, color: string): void {
    this.b.fillStyle = color;
    for (let r = 0; r < rows.length; r++) {
      for (let c = 0; c < rows[r].length; c++) {
        if (rows[r][c] === '1') this.b.fillRect(Math.round(x) + c + OX, Math.round(y) + r, 1, 1);
      }
    }
  }

  private render(p: Pose): void {
    const b = this.b;
    b.clearRect(0, 0, W, H);
    if (!p.hidden) {
      this.drawCreature(p);
      this.drawEmote(p);
    }
    this.drawParticles(p);
    this.composite(p);
  }

  private drawCreature(p: Pose): void {
    const k = ease(this.curl);
    const g = p.gy;
    const sh = getShapes();
    const standing = k < 0.35;

    if (standing) {
      // far legs
      this.leg(31, p.lift[2], false, p, g);
      this.leg(55 + p.legDx, p.lift[3], false, p, g);
      // tail, tip first
      TAIL.forEach(([x, y, w, h], i) => {
        const wag = i === 0 ? p.tail : i === 1 ? Math.round(p.tail * 0.6) : i === 2 ? Math.round(p.tail * 0.3) : 0;
        const by = i >= 3 ? p.bob : 0;
        this.smallCap(x, y + wag + by + g, w, h);
      });
      sh.back.draw(this.b, 0, p.bob + g, this.facing);
      sh.belly.draw(this.b, 0, p.bob + g, this.facing);
      // near legs
      this.leg(28, p.lift[0], true, p, g);
      this.leg(52 + p.legDx, p.lift[1], true, p, g);
    }
    if (k > 0.55) sh.ball.draw(this.b, 0, g, this.facing);

    // keycaps (morph between body and ball)
    const order = this.caps
      .map((c, i) => {
        const [bx, by] = this.ballPos(i);
        const lift = c.row === 0 ? p.rowLift : c.row === 1 ? Math.min(0, p.rowLift) : 0;
        const x = lerp(c.x + c.jit, bx, k);
        const y = lerp(c.y + p.bob + lift, by, k) + g;
        const w = Math.round(lerp(c.w, 9, k));
        return { c, x: Math.round(x), y: Math.round(y), w };
      })
      .sort((a, z) => a.y - z.y);
    for (const o of order) {
      const X = this.facing > 0 ? o.x : 2 * CX - o.x - o.w + 1;
      this.cap(o.c, X, o.y, o.w, p);
    }

    if (standing) {
      const hx = p.headX;
      const hy = p.headY + p.bob + g;
      sh.head.draw(this.b, hx, hy, this.facing);
      this.smallCap(63 + hx, 45 + hy, 6, 5);
      this.drawEye(p, hx, hy);
      if (p.mouth) this.mr(78 + hx, 58 + hy, 5, 1, C.nose);
      if (p.tongue > 0) this.mr(85 + hx, 58 + hy, p.tongue, 1, C.tongue);
    }
  }

  private leg(x: number, lift: number, near: boolean, p: Pose, g: number): void {
    const top = 60 + p.bob + g;
    const bottom = (p.flat ? FLOOR - 1 : FLOOR - 1 - lift) + g;
    const h = Math.max(3, bottom - top + 1);
    const col = near ? C.skinMid : C.skinDk;
    this.mr(x, top, 6, h, C.outline);
    this.mr(x + 1, top, 4, h - 1, col);
    this.mr(x + 1, top, 1, h - 1, near ? C.skin : C.skinMid);
    // curved digging claws
    const cc = near ? C.claw : C.skinMid;
    this.mr(x + 4, top + h - 1, 3, 1, cc);
    this.mr(x + 6, top + h - 2, 1, 1, cc);
    this.mr(x + 3, top + h - 1, 1, 1, C.outline);
  }

  private smallCap(x: number, y: number, w: number, h: number): void {
    this.mr(x, y, w, h, C.outline);
    this.mr(x + 1, y + 1, w - 2, h - 3, C.face);
    this.mr(x + 1, y + 1, w - 2, 1, mix(C.face, '#ffffff', 0.14));
    this.mr(x + 1, y + h - 2, w - 2, 1, C.skirt);
    this.mr(x + w - 3, y + h - 2, 2, 1, C.skirtDk);
  }

  private cap(c: Cap, X: number, Y: number, w: number, p: Pose): void {
    if (c.missing) {
      // the bare switch underneath: a dark socket with a red stem
      this.raw(X, Y + 2, w, 7, C.outline);
      this.raw(X + 1, Y + 3, w - 2, 5, C.socket);
      const cx = X + Math.floor(w / 2);
      this.raw(cx - 1, Y + 5, 3, 1, C.stem);
      this.raw(cx, Y + 4, 1, 3, C.stem);
      return;
    }
    const pressed = c.press > 0 ? 1 : 0;
    const y = Y + pressed;
    const h = 9 - pressed;
    const face = c.lit > 0 ? mix(C.face, c.litColor, c.lit * 0.45) : C.face;
    this.raw(X, y, w, h, C.outline);
    this.raw(X + 1, y + 1, w - 2, 5, face);
    this.raw(X + 1, y + 1, w - 2, 1, c.lit > 0 ? mix(C.face, c.litColor, c.lit * 0.6) : CAP_HI);
    this.raw(X + 1, y + 6, w - 2, h - 7, C.skirt);
    this.raw(X + w - 3, y + 6, 2, h - 7, C.skirtDk);

    let ch = c.legend;
    let base = c.color;
    if (c.overT > 0 && c.over) {
      ch = c.over;
      base = c.litColor;
    } else if (p.scramble) {
      ch = GLITCH_CHARS[(this.scrambleSeed + X * 7 + Y * 13) % GLITCH_CHARS.length];
    }
    const col = c.lit > 0 ? mix(base, '#ffffff', c.lit * 0.5) : base;
    const gw = FONT[ch]?.[0].length ?? 3;
    this.glyph(ch, X + Math.floor((w - gw) / 2), y + 1, col);
    if (c.nub) this.raw(X + Math.floor(w / 2), y + 6, 1, 1, mix(c.color, C.skirt, 0.4));
  }

  private drawEye(p: Pose, hx: number, hy: number): void {
    const ex = 68 + hx + clamp(p.eyeX, -1, 1);
    const ey = 51 + hy + clamp(p.eyeY, -1, 1);
    const o = C.outline;
    // blush under the eye, toward the snout
    if (p.eye !== 'x') this.mr(71 + hx, 55 + hy, 2, 1, C.blush);
    switch (p.eye) {
      case 'open':
        this.mr(ex, ey, 3, 3, o);
        this.mr(ex + 1, ey, 1, 1, '#ffffff');
        break;
      case 'wide':
        this.mr(ex, ey - 1, 3, 4, o);
        this.mr(ex + 1, ey - 1, 2, 1, '#ffffff');
        this.mr(ex, ey + 2, 1, 1, '#ffffff');
        break;
      case 'closed':
        this.mr(ex, ey + 2, 3, 1, o);
        break;
      case 'happy':
        this.mr(ex, ey + 1, 1, 2, o);
        this.mr(ex + 1, ey, 1, 1, o);
        this.mr(ex + 2, ey + 1, 1, 2, o);
        break;
      case 'squint':
        this.mr(ex, ey, 1, 1, o);
        this.mr(ex + 1, ey + 1, 2, 1, o);
        this.mr(ex, ey + 2, 1, 1, o);
        break;
      case 'x':
        this.mr(ex, ey, 1, 1, o);
        this.mr(ex + 2, ey, 1, 1, o);
        this.mr(ex + 1, ey + 1, 1, 1, o);
        this.mr(ex, ey + 2, 1, 1, o);
        this.mr(ex + 2, ey + 2, 1, 1, o);
        break;
    }
  }

  private emoteAnchor(p: Pose): [number, number] {
    if (this.curl > 0.5) return [BALL_X, 35 + p.gy];
    const x = 66 + p.headX;
    return [this.facing > 0 ? x : 2 * CX - x, 41 + p.headY + p.bob + p.gy];
  }

  private drawEmote(p: Pose): void {
    const [ax, ay] = this.emoteAnchor(p);
    if (this.dizzy > 0) {
      for (let i = 0; i < 3; i++) {
        const a = this.dizzy * 6 + (i * Math.PI * 2) / 3;
        this.bitmap(STAR, ax - 1 + Math.cos(a) * 7, ay - 3 + Math.sin(a) * 2, NEON.yellow);
      }
    }
    const e = this.emoteState;
    if (!e) return;
    const bm = EMOTES[e.kind];
    const left = e.dur - e.t;
    if (left < 0.2 && Math.floor(left * 30) % 2 === 0) return;
    const rise = Math.round(Math.min(1, e.t / 0.12) * 2);
    const w = bm.rows[0].length;
    const x = ax - Math.floor(w / 2);
    const y = ay - bm.rows.length - rise;
    // a dark rim so the symbol reads on any background
    for (const [dx, dy] of [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ]) {
      this.bitmap(bm.rows, x + dx, y + dy, C.outline);
    }
    this.bitmap(bm.rows, x, y, bm.color);
  }

  private drawParticles(p: Pose): void {
    for (const q of this.particles) {
      if (q.kind === 'px') {
        this.raw(q.x, q.y, 1, 1, q.color);
      } else if (q.kind === 'z') {
        if (q.max - q.life < 0.3 && Math.floor(q.life * 20) % 2) continue;
        this.bitmap(ZZZ, q.x, q.y, q.color);
      } else if (q.kind === 'glyph' && q.ch) {
        this.glyph(q.ch, q.x - 1, q.y - 2, q.color);
      } else if (q.kind === 'cap' && q.cap !== undefined && !p.hidden) {
        const c = this.caps[q.cap];
        const ghost: Cap = { ...c, missing: false, press: 0, overT: 0, lit: 0 };
        this.cap(ghost, Math.round(q.x), Math.round(q.y), 9, p);
      }
    }
  }

  private composite(p: Pose): void {
    const m = this.ctx;
    m.clearRect(0, 0, W, H);
    m.imageSmoothingEnabled = false;
    const cx = CX + OX;
    const cy = BALL_Y;
    if (p.hidden) {
      if (p.boot > 0) {
        for (let i = 0; i < 5; i++) {
          m.fillStyle = i < p.boot ? NEON.green : '#2b2142';
          m.fillRect(cx - 10 + i * 4, cy, 2, 2);
        }
      }
      return;
    }
    if (p.crt > 0) {
      const q = p.crt;
      if (q < 0.5) {
        const sy = Math.max(0.04, 1 - q / 0.5);
        m.drawImage(this.buf, 0, 0, W, H, 0, cy - cy * sy, W, H * sy);
        if (sy < 0.35) {
          m.fillStyle = '#e6fbff';
          m.fillRect(cx - 34, cy, 68, 1);
        }
      } else {
        const r = 1 - (q - 0.5) / 0.5;
        const half = Math.max(1, Math.round(34 * r));
        m.fillStyle = r > 0.2 ? '#e6fbff' : NEON.cyan;
        m.fillRect(cx - half, cy, half * 2, 1);
      }
      return;
    }
    if (p.glitch > 0) {
      const a = p.glitch;
      const t = this.tctx;
      for (const [color, dx] of [
        ['#ff2bd6', -1],
        ['#00f0ff', 1],
      ] as const) {
        t.globalCompositeOperation = 'source-over';
        t.clearRect(0, 0, W, H);
        t.drawImage(this.buf, 0, 0);
        t.globalCompositeOperation = 'source-in';
        t.fillStyle = color;
        t.fillRect(0, 0, W, H);
        m.globalAlpha = 0.75;
        m.drawImage(this.tint, dx * (1 + Math.round(a)), 0);
      }
      m.globalAlpha = 1;
      for (let y = 0; y < H; y += 3) {
        const dx = Math.random() < a * 0.45 ? Math.round(rand(-3, 3) * a) : 0;
        m.drawImage(this.buf, 0, y, W, 3, dx, y, W, 3);
      }
      return;
    }
    m.drawImage(this.buf, 0, 0);
  }

  // ---------- DOM ----------

  private hitBox(): number[] {
    return this.curl > 0.5 ? [BALL_X - 16, BALL_Y - 16, 33, 32] : [0, 40, 86, 28];
  }

  private applyScale(): void {
    this.canvas.style.width = `${W * this.scale}px`;
    this.canvas.style.height = `${H * this.scale}px`;
    this.hitKey = '';
  }

  private place(p: Pose): void {
    const s = this.scale;
    const left = this.x - (CX + OX) * s;
    const top = this.floorY() - FLOOR * s - this.alt;
    this.drawLeft = left;
    this.drawTop = top;
    this.root.style.transform = `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px)`;
    // hit area follows the current silhouette
    const box = this.hitBox();
    const key = `${box.join(',')}|${p.hidden ? 1 : 0}`;
    if (key === this.hitKey) return;
    this.hitKey = key;
    const [bx, by, bw, bh] = box;
    Object.assign(this.hit.style, {
      left: `${(bx + OX) * s}px`,
      top: `${by * s}px`,
      width: `${bw * s}px`,
      height: `${bh * s}px`,
    });
  }
}
