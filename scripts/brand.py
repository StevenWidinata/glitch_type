"""Regenerate glitch_type's logo, icons, share images and the README gif from Shift's sprite.

Needs the dev server running (npm run dev) and Playwright for Python plus Pillow.
Usage: python scripts/brand.py [base_url]
"""
import base64
import io
import sys
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:5173'
BG = (10, 0, 20)


def write(rel: str, data: str) -> None:
    path = ROOT / rel
    path.parent.mkdir(parents=True, exist_ok=True)
    if data.startswith('data:'):
        path.write_bytes(base64.b64decode(data.split(',', 1)[1]))
    else:
        path.write_text(data, encoding='utf-8', newline='\n')
    print('wrote', rel)


def gif(page) -> None:
    """Shift catching a letter, typing on its back and curling up, captured from the real sprite."""
    page.goto(f'{BASE}/mascot.html')
    page.get_by_label('Random idle animations').uncheck()
    page.mouse.move(2, 2)
    page.wait_for_timeout(600)
    grab = "() => document.querySelector('.shift canvas').toDataURL()"
    frames = []

    def record(ms: int) -> None:
        for _ in range(ms // 50):
            frames.append(page.evaluate(grab))
            page.wait_for_timeout(50)

    record(400)
    page.get_by_role('button', name='Catch a letter', exact=True).click()
    record(2500)
    page.get_by_role('button', name='Type on back', exact=True).click()
    record(2000)
    page.get_by_role('button', name='Pet', exact=True).click()
    record(2000)
    page.get_by_role('button', name='Poke', exact=True).click()
    record(700)
    page.get_by_role('button', name='Poke', exact=True).click()
    record(1500)

    k = 4
    out = []
    for f in frames:
        im = Image.open(io.BytesIO(base64.b64decode(f.split(',', 1)[1]))).convert('RGBA')
        im = im.crop((0, 14, im.width, im.height))  # drop empty sky
        bg = Image.new('RGBA', im.size, BG + (255,))
        bg.alpha_composite(im)
        out.append(bg.convert('RGB').resize((im.width * k, im.height * k), Image.NEAREST).quantize(colors=64))
    path = ROOT / '.github/brand/shift.gif'
    path.parent.mkdir(parents=True, exist_ok=True)
    out[0].save(path, save_all=True, append_images=out[1:], duration=50, loop=0, optimize=True)
    print('wrote .github/brand/shift.gif', len(out), 'frames')


def main() -> None:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={'width': 1400, 'height': 900}, device_scale_factor=1)
        page.goto(f'{BASE}/brand.html')
        files = page.evaluate('() => window.__brand')
        for rel, data in files.items():
            write(rel, data)
        gif(page)
        browser.close()


if __name__ == '__main__':
    main()
