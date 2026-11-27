// Shift outside the claw machine: a small buddy in the bottom-right corner of every page
// and game (desktop only), and a lost-looking Shift on the 404 page.
// Games talk to it through window events, so no game needs to know Shift exists:
//   glitch:key    { ch, ok }  from recordKey()
//   glitch:result { win }     from showResults()
import { Shift } from './shift';
import { store } from '../core/storage';

const DESKTOP = window.matchMedia('(min-width: 860px)');

let dock: HTMLDivElement | null = null;
let buddy: Shift | null = null;
let lost: Shift | null = null;
let path = '/';
let perchTimer = 0;

function ensureDock(): HTMLDivElement {
  if (!dock) {
    dock = document.createElement('div');
    dock.className = 'shift-dock';
    document.body.append(dock);
  }
  return dock;
}

function showBuddy(): void {
  if (buddy) return;
  buddy = new Shift({ stage: ensureDock(), scale: 2, floor: 8, start: 0.5 });
  buddy.setReducedMotion(store.settings.reducedMotion);
}

function hideBuddy(): void {
  buddy?.destroy();
  buddy = null;
}

/** A page can mark a bottom bar with data-shift-perch; Shift then stands on top of it instead of covering it. */
function perch(): void {
  if (!dock) return;
  const el = buddy ? document.querySelector<HTMLElement>('[data-shift-perch]') : null;
  const r = el?.getBoundingClientRect();
  const lift = r && r.height > 0 && r.right > window.innerWidth - 300 ? Math.max(0, window.innerHeight - r.top - 8) : 0;
  dock.style.bottom = `${Math.round(lift)}px`;
}

function sync(): void {
  lost?.destroy();
  lost = null;

  const on = store.settings.mascot;
  const nf = document.querySelector<HTMLElement>('.not-found .nf-stage');
  if (nf && on) {
    hideBuddy();
    lost = new Shift({ stage: nf, scale: nf.clientWidth >= 360 ? 3 : 2, floor: 0, start: 0.5 });
    lost.setReducedMotion(store.settings.reducedMotion);
    const l = lost;
    window.setTimeout(() => l.play('sniff'), 600);
    return;
  }
  // home has its own Shift inside the claw machine
  if (on && DESKTOP.matches && path !== '/') showBuddy();
  else hideBuddy();
  // screens build their DOM right after routing, and some bars animate in, so check twice
  perch();
  clearTimeout(perchTimer);
  perchTimer = window.setTimeout(perch, 400);
}

export function startCompanion(): void {
  window.addEventListener('glitch:routed', (e) => {
    path = (e as CustomEvent<string>).detail;
    sync();
  });
  window.addEventListener('glitch:settings', () => {
    sync();
    buddy?.setReducedMotion(store.settings.reducedMotion);
  });
  DESKTOP.addEventListener('change', sync);
  window.addEventListener('resize', perch);
  window.addEventListener('glitch:key', (e) => {
    const { ch, ok } = (e as CustomEvent<{ ch: string; ok: boolean }>).detail;
    buddy?.key(ch, ok);
  });
  window.addEventListener('glitch:result', (e) => {
    const { win } = (e as CustomEvent<{ win: boolean }>).detail;
    if (win) buddy?.win();
    else buddy?.lose();
  });
}
