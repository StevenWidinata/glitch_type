// Shift playground: try every animation and reaction before Shift goes on the site.
import './preview.css';
import { Shift, type ShiftMove } from './shift';
import { store, save } from '../core/storage';
import { sfx } from '../core/audio';

const stage = document.getElementById('stage')!;
const status = document.getElementById('status')!;
const chainItems = Array.from(document.querySelectorAll<HTMLLIElement>('#chain li'));

const FLOOR = 56;
const shift = new Shift({
  stage,
  scale: window.innerWidth < 560 ? 2 : 4,
  floor: FLOOR,
  start: 0.45,
  onAction: (label) => {
    status.textContent = label;
  },
});

// ---------- idle animation buttons ----------
const MOVES: Array<[ShiftMove, string]> = [
  ['look', 'Look around'],
  ['tongue', 'Catch a letter'],
  ['stretch', 'Stretch'],
  ['yawn', 'Yawn'],
  ['scratch', 'Scratch'],
  ['ripple', 'Type on back'],
  ['sniff', 'Sniff'],
  ['wander', 'Wander'],
  ['wag', 'Wag tail'],
  ['pet', 'Pet'],
  ['sleep', 'Sleep'],
];

function keyButton(label: string, onPress: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'pg-key';
  b.textContent = label;
  b.addEventListener('click', () => {
    sfx.prime();
    onPress();
  });
  return b;
}

const movesEl = document.getElementById('moves')!;
for (const [move, label] of MOVES) movesEl.append(keyButton(label, () => shift.play(move)));

// ---------- reactions ----------
const reactions = document.getElementById('reactions')!;
reactions.append(
  keyButton('Correct key', () => shift.key(randomLetter(), true)),
  keyButton('Typo', () => shift.key('x', false)),
  keyButton('Streak 10', () => {
    for (let i = shift.streak; i < 10; i++) shift.key(randomLetter(), true);
  }),
  keyButton('Streak 50', () => {
    for (let i = shift.streak; i < 50; i++) shift.key(randomLetter(), true);
  }),
  keyButton('Win', () => shift.win()),
  keyButton('Lose', () => shift.lose()),
  keyButton('Poke', () => shift.poke()),
);

function randomLetter(): string {
  return 'abcdefghijklmnopqrstuvwxyz'[Math.floor(Math.random() * 26)];
}

// click chain highlight
function syncChain(): void {
  const n = shift.pokeCount;
  chainItems.forEach((li, i) => li.classList.toggle('is-on', i < n));
  requestAnimationFrame(syncChain);
}
syncChain();

// ---------- settings ----------
const sizes = document.getElementById('sizes')!;
const sizeButtons = Array.from(sizes.querySelectorAll<HTMLButtonElement>('button'));
function setSize(btn: HTMLButtonElement): void {
  sizeButtons.forEach((b) => b.setAttribute('aria-checked', String(b === btn)));
  shift.setScale(Number(btn.dataset.scale));
}
sizeButtons.forEach((b) => b.addEventListener('click', () => setSize(b)));
sizeButtons.find((b) => Number(b.dataset.scale) === (window.innerWidth < 560 ? 2 : 4))?.click();
sizes.addEventListener('keydown', (e) => {
  const i = sizeButtons.findIndex((b) => b.getAttribute('aria-checked') === 'true');
  const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
  if (!d) return;
  e.preventDefault();
  const next = sizeButtons[(i + d + sizeButtons.length) % sizeButtons.length];
  setSize(next);
  next.focus();
});
sizeButtons.forEach((b) => (b.tabIndex = b.getAttribute('aria-checked') === 'true' ? 0 : -1));
const observer = new MutationObserver(() =>
  sizeButtons.forEach((b) => (b.tabIndex = b.getAttribute('aria-checked') === 'true' ? 0 : -1)),
);
sizeButtons.forEach((b) => observer.observe(b, { attributes: true, attributeFilter: ['aria-checked'] }));

const optSound = document.getElementById('opt-sound') as HTMLInputElement;
optSound.checked = store.settings.sound;
optSound.addEventListener('change', () => {
  store.settings.sound = optSound.checked;
  save();
  if (optSound.checked) sfx.prime();
});

const optIdle = document.getElementById('opt-idle') as HTMLInputElement;
optIdle.addEventListener('change', () => shift.setIdle(optIdle.checked));

const optRm = document.getElementById('opt-rm') as HTMLInputElement;
optRm.checked = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
optRm.addEventListener('change', () => shift.setReducedMotion(optRm.checked));

// unlock audio on the first gesture anywhere
window.addEventListener('pointerdown', () => sfx.prime(), { once: true });

// ---------- typing strip ----------
const LINES = [
  'shift keeps every stray letter it catches',
  'a pangolin made of keycaps curls up when poked',
  'pack my box with five dozen liquor jugs',
  'the quick brown fox jumps over the lazy dog',
];
const lineEl = document.getElementById('line')!;
const typer = document.getElementById('typer') as HTMLInputElement;
const streakEl = document.getElementById('streak')!;
let lineIdx = 0;
let pos = 0;
let wrong = false;
let locked = false;

function renderLine(): void {
  const text = LINES[lineIdx];
  lineEl.replaceChildren(
    ...Array.from(text).map((ch, i) => {
      const s = document.createElement('span');
      s.textContent = ch;
      if (i < pos) s.className = 'ok';
      else if (i === pos) s.className = wrong ? 'bad' : 'cur';
      return s;
    }),
  );
  streakEl.textContent = String(shift.streak);
}

function typeChar(ch: string): void {
  if (locked) return;
  const text = LINES[lineIdx];
  const correct = ch === text[pos];
  shift.key(ch, correct);
  sfx.key();
  if (correct) {
    pos++;
    wrong = false;
    if (pos >= text.length) {
      locked = true;
      shift.win();
      window.setTimeout(() => {
        lineIdx = (lineIdx + 1) % LINES.length;
        pos = 0;
        locked = false;
        renderLine();
      }, 1600);
    }
  } else {
    wrong = true;
    sfx.error();
  }
  renderLine();
}

typer.addEventListener('beforeinput', (e) => {
  e.preventDefault();
  if (e.inputType === 'insertText' && e.data) for (const ch of e.data) typeChar(ch);
});
renderLine();
