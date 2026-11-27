// Renders glitch_type's logo, icons and share images from Shift's real sprite.
// Dev only: open /brand.html, or run scripts/brand.py to write the files into the repo.
import { Shift } from './shift';
import { FONT } from './pixels';

const BG = '#0a0014';
const TEXT = '#f4ecff';
const MUTED = '#a996c9';
const PINK = '#ff2bd6';
const CYAN = '#00f0ff';
const FLOOR_LINE = 'rgba(0, 240, 255, 0.35)';

const shift = new Shift({ stage: document.getElementById('stage')!, scale: 1, idle: false });
shift.setIdle(false);

// the logo mark: curled up, with the shift key on top
const ball = shift.snapshot({ ball: true, roll: (-3 * Math.PI) / 2 });
const stand = shift.snapshot();
const catching = shift.snapshot({ tongue: 7 });
shift.destroy();

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

function tile(ctx: CanvasRenderingContext2D, size: number, radius: number): void {
  ctx.fillStyle = BG;
  ctx.beginPath();
  ctx.roundRect(0, 0, size, size, radius);
  ctx.fill();
}

/** Square app icon: the ball centred on a dark tile, scaled by a whole number so pixels stay crisp. */
function icon(size: number, fill: number, rounded: boolean): HTMLCanvasElement {
  const [c, ctx] = canvas(size, size);
  if (rounded) tile(ctx, size, size * 0.22);
  else {
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, size, size);
  }
  const k = Math.max(1, Math.floor((size * fill) / Math.max(ball.width, ball.height)));
  const w = ball.width * k;
  const h = ball.height * k;
  ctx.drawImage(ball, Math.round((size - w) / 2), Math.round((size - h) / 2), w, h);
  return c;
}

/** Favicon as SVG: one rect per horizontal run of same-coloured pixels. */
function faviconSvg(): string {
  const pad = 4;
  const size = Math.max(ball.width, ball.height) + pad * 2;
  const ox = Math.floor((size - ball.width) / 2);
  const oy = Math.floor((size - ball.height) / 2);
  const d = ball.getContext('2d')!.getImageData(0, 0, ball.width, ball.height).data;
  const rects: string[] = [];
  for (let y = 0; y < ball.height; y++) {
    let x = 0;
    while (x < ball.width) {
      const i = (y * ball.width + x) * 4;
      if (d[i + 3] === 0) {
        x++;
        continue;
      }
      const hex = `#${[d[i], d[i + 1], d[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
      let run = 1;
      while (x + run < ball.width) {
        const j = (y * ball.width + x + run) * 4;
        if (d[j + 3] === 0 || d[j] !== d[i] || d[j + 1] !== d[i + 1] || d[j + 2] !== d[i + 2]) break;
        run++;
      }
      rects.push(`<rect x="${x + ox}" y="${y + oy}" width="${run}" height="1" fill="${hex}"/>`);
      x += run;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges">
<rect width="${size}" height="${size}" rx="${Math.round(size * 0.22)}" fill="${BG}"/>
${rects.join('\n')}
</svg>
`;
}

function pixelGlyph(ctx: CanvasRenderingContext2D, ch: string, x: number, y: number, k: number, color: string): void {
  const g = FONT[ch];
  if (!g) return;
  ctx.fillStyle = color;
  g.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) if (row[c] === '1') ctx.fillRect(x + c * k, y + r * k, k, k);
  });
}

/** The wordmark as on the cabinet sign: Orbitron with a pink/cyan misregistration. */
function wordmark(ctx: CanvasRenderingContext2D, x: number, y: number, px: number): void {
  ctx.font = `900 ${px}px Orbitron`;
  ctx.textBaseline = 'alphabetic';
  const off = Math.max(2, Math.round(px / 34));
  ctx.fillStyle = PINK;
  ctx.fillText('GLITCH_TYPE', x - off, y);
  ctx.fillStyle = CYAN;
  ctx.fillText('GLITCH_TYPE', x + off, y);
  ctx.fillStyle = TEXT;
  ctx.fillText('GLITCH_TYPE', x, y);
}

/** Shift catching a stray letter, standing on the floor line. Returns the sprite's left edge. */
function catchScene(ctx: CanvasRenderingContext2D, right: number, floor: number, k: number): void {
  const w = catching.width * k;
  const h = catching.height * k;
  const x = right - w - 5 * k;
  ctx.drawImage(catching, x, floor - h, w, h);
  // the letter it is about to catch: the tongue row is 10 pixels above the bottom of the sprite
  pixelGlyph(ctx, 'T', x + w + 1 * k, floor - 12 * k, k, PINK);
}

function share(width: number, height: number): HTMLCanvasElement {
  const [c, ctx] = canvas(width, height);
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, width, height);
  const m = Math.round(width * 0.07);
  const floor = Math.round(height * 0.8);
  ctx.fillStyle = FLOOR_LINE;
  ctx.fillRect(0, floor, width, 2);
  const k = Math.floor(width / 190);
  catchScene(ctx, width - m + 5 * k, floor, k);
  const big = Math.round(width * 0.083);
  wordmark(ctx, m, Math.round(height * 0.28), big);
  ctx.font = `500 ${Math.round(width * 0.029)}px "Space Grotesk"`;
  ctx.fillStyle = MUTED;
  ctx.fillText('A neon typing arcade in your browser.', m, Math.round(height * 0.28) + Math.round(big * 0.72));
  ctx.fillText('Free, no login.', m, Math.round(height * 0.28) + Math.round(big * 0.72) + Math.round(width * 0.042));
  ctx.font = `500 ${Math.round(width * 0.017)}px "JetBrains Mono"`;
  ctx.fillStyle = MUTED;
  ctx.fillText('glitch-type.vercel.app', m, floor + Math.round(height * 0.11));
  ctx.textAlign = 'right';
  ctx.fillText('Shift, the keycap pangolin', width - m, floor + Math.round(height * 0.11));
  ctx.textAlign = 'left';
  return c;
}

function banner(): HTMLCanvasElement {
  const width = 1280;
  const height = 360;
  const [c, ctx] = canvas(width, height);
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, width, height);
  const floor = 290;
  ctx.fillStyle = FLOOR_LINE;
  ctx.fillRect(0, floor, width, 2);
  catchScene(ctx, width - 70, floor, 5);
  wordmark(ctx, 72, 170, 92);
  ctx.font = '500 30px "Space Grotesk"';
  ctx.fillStyle = MUTED;
  ctx.fillText('A neon typing arcade in your browser', 72, 228);
  return c;
}

async function build(): Promise<Record<string, string>> {
  await Promise.all([
    document.fonts.load('900 96px Orbitron'),
    document.fonts.load('500 30px "Space Grotesk"'),
    document.fonts.load('500 20px "JetBrains Mono"'),
  ]);
  const files: Record<string, string> = {
    'public/favicon.svg': faviconSvg(),
    'public/apple-touch-icon.png': icon(180, 0.78, false).toDataURL('image/png'),
    'public/icon-192.png': icon(192, 0.8, true).toDataURL('image/png'),
    'public/icon-512.png': icon(512, 0.8, true).toDataURL('image/png'),
    'public/icon-maskable-512.png': icon(512, 0.62, false).toDataURL('image/png'),
    'public/og.png': share(1200, 630).toDataURL('image/png'),
    'public/brand/shift.png': stand.toDataURL('image/png'),
    'public/brand/shift-ball.png': ball.toDataURL('image/png'),
    '.github/brand/banner.png': banner().toDataURL('image/png'),
    '.github/brand/social-preview.png': share(1280, 640).toDataURL('image/png'),
  };
  const out = document.getElementById('out')!;
  for (const [name, data] of Object.entries(files)) {
    const fig = document.createElement('figure');
    const img = document.createElement('img');
    img.src = name.endsWith('.svg') ? `data:image/svg+xml,${encodeURIComponent(data)}` : data;
    if (name.endsWith('.svg') || name.includes('/brand/shift')) img.style.width = '160px';
    const cap = document.createElement('figcaption');
    cap.textContent = name;
    fig.append(img, cap);
    out.append(fig);
  }
  return files;
}

declare global {
  interface Window {
    __brand: Promise<Record<string, string>>;
  }
}
window.__brand = build();
