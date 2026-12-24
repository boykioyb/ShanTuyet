"""Flat-colour logo variants cut from the alpha channel of Shanvi.png, plus WCAG contrast figures."""
from pathlib import Path

from PIL import Image

BRAND = Path(__file__).resolve().parents[2] / 'public/brand'
PAPER = (0xF1, 0xEA, 0xDA)
COLOURS = {'bronze': (0x7B, 0x5A, 0x30), 'ink': (0x1B, 0x1A, 0x17)}

gold = Image.open(BRAND / 'Shanvi.png').convert('RGBA')
alpha = gold.getchannel('A')


def flat(colour, mask):
    im = Image.new('RGBA', mask.size, colour + (255,))
    im.putalpha(mask)
    return im


for name, colour in COLOURS.items():
    flat(colour, alpha).save(BRAND / f'shanvi-{name}.png', optimize=True)
    for h in (64, 128, 240, 480):
        size = (round(gold.width * h / gold.height), h)
        flat(colour, alpha.resize(size, Image.LANCZOS)).save(
            BRAND / f'shanvi-{name}-{h}.webp', 'WEBP', lossless=True, exact=True, method=6)
        print(f'shanvi-{name}-{h}.webp', size)


def lum(rgb):
    c = [v / 255 for v in rgb[:3]]
    c = [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c]
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]


def contrast(a, b):
    a, b = max(a, b), min(a, b)
    return (a + 0.05) / (b + 0.05)


paper = lum(PAPER)
raw = gold.tobytes()
ls = sorted(lum(raw[i:i + 3]) for i in range(0, len(raw), 4) if raw[i + 3] >= 250)
n = len(ls) // 10
for label, part in (('gold lightest 10%', ls[-n:]), ('gold darkest 10%', ls[:n]), ('gold all', ls)):
    print(f'{label}: {contrast(sum(part) / len(part), paper):.2f}:1 (mean luminance, {len(part)} px)')
for name, colour in COLOURS.items():
    print(f'{name}: {contrast(lum(colour), paper):.2f}:1')
