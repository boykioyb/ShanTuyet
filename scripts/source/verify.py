"""Check catalog shape, photo files, and that curated text / quoted lines are verbatim site text."""
import json
import re
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'shared/source/shanvi'
errors = []


def norm(s):
    s = re.sub(r'!?\[([^\]]*)\]\([^)]*\)', r'\1', s)
    s = re.sub(r'^\s*(- |#+ |> )', '', s, flags=re.M)
    return ' '.join(s.split())


def readable(path):
    return norm(path.read_text().split('## HTML gốc')[0])


posts = json.loads((SRC / 'blog.json').read_text())
corpus = [readable(p) for p in SRC.glob('p*-*.md') if p.name != 'process-facts.md']
# blog.json holds the full text only of the posts listed in FULL in build_pages.py: a post that a facts file
# quotes must be in that list, so every quote can be checked from the repo alone.
corpus += [norm(p.get('content', '')) for p in posts]

cat = json.loads((ROOT / 'shared/catalog.json').read_text())
keys = 'id type name kind pluck summary taste liquor origin url photos packs priceFrom onSale source'.split()
for p in cat['products']:
    if list(p) != keys:
        errors.append(f"{p['id']}: keys {list(p)}")
    own = readable(SRC / f"product-{p['id']}.md")
    for field in ('summary', 'taste', 'liquor', 'origin'):
        if p[field] is None:
            continue
        # A field may join separate sentences; each sentence must be on the product's own page.
        for sentence in re.split(r'(?<=[.!?]) ', p[field]):
            if norm(sentence) not in own:
                errors.append(f"{p['id']}.{field}: not verbatim: {sentence}")
    for ph in p['photos']:
        small, big = ROOT / 'public' / ph['src'][1:], ROOT / 'public' / ph['src2x'][1:]
        if not small.exists() or not big.exists():
            errors.append(f"missing {ph['src']}")
            continue
        if Image.open(small).size != (ph['w'], ph['h']) or small.stat().st_size > 70_000:
            errors.append(f"bad size {ph['src']}")

b = cat['brand']
all_text = ' '.join(corpus)
for label, value in [('tagline', b['tagline']), ('origin', b['origin']), *((k, v) for k, v in b['contact'].items() if v and k != 'contactPage')]:
    if value and norm(value).rstrip('.') not in all_text:
        errors.append(f'brand.{label}: not verbatim: {value}')

quotes = 0
for name in ('brand-facts.md', 'process-facts.md'):
    for line in (SRC / name).read_text().splitlines():
        if line.startswith('> '):
            quotes += 1
            if norm(line[2:]) not in all_text:
                errors.append(f'{name}: not verbatim: {line[2:]}')

sizes = [f.stat().st_size for f in (ROOT / 'public/products').rglob('*.webp') if '@2x' not in f.name]
print(f"products {len(cat['products'])}, photos {sum(len(p['photos']) for p in cat['products'])}, "
      f"max 1x {max(sizes)} B, quotes {quotes}, errors {len(errors)}")
print('\n'.join(errors))
raise SystemExit(1 if errors else 0)
