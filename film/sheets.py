# Labelled contact sheets. python3 film/sheets.py <out.jpg> <cols> <thumb_w> <label=png> ...
import sys
from PIL import Image, ImageDraw, ImageFont

def sheet(out, cols, tw, items):
    th = round(tw * 1080 / 1920)
    bar = 26
    rows = (len(items) + cols - 1) // cols
    img = Image.new('RGB', (cols * (tw + 6) + 6, rows * (th + bar + 6) + 6), (60, 60, 60))
    d = ImageDraw.Draw(img)
    font = ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc', 17)
    for i, (label, path) in enumerate(items):
        if path is None:
            continue
        x, y = 6 + (i % cols) * (tw + 6), 6 + (i // cols) * (th + bar + 6)
        d.text((x + 4, y + 4), label, fill=(255, 255, 255), font=font)
        img.paste(Image.open(path).convert('RGB').resize((tw, th), Image.LANCZOS), (x, y + bar))
    img.save(out, quality=88)

if __name__ == '__main__':
    out, cols, tw, *items = sys.argv[1:]
    sheet(out, int(cols), int(tw), [a.split('=', 1) for a in items])
