"""Minimal HTML -> Markdown (text kept verbatim, whitespace collapsed)."""
import re
from bs4 import BeautifulSoup, NavigableString, Comment, Doctype

SKIP = {'script', 'style', 'noscript', 'svg', 'template', 'iframe', 'head', 'select'}
BLOCK = {'p', 'div', 'section', 'article', 'header', 'footer', 'main', 'aside', 'nav', 'table', 'tr', 'figure', 'figcaption', 'form', 'blockquote', 'body', 'html'}

def walk(n):
    if isinstance(n, (Comment, Doctype)):
        return ''
    if isinstance(n, NavigableString):
        return re.sub(r'\s+', ' ', str(n))
    t = n.name
    if t in SKIP:
        return ''
    if t == 'br':
        return '\n'
    if t == 'img':
        alt = (n.get('alt') or '').strip()
        src = n.get('data-src') or n.get('src') or ''
        return f' ![{alt}]({src}) ' if src and not src.startswith('data:') else ''
    inner = ''.join(walk(c) for c in n.children)
    if t in ('h1', 'h2', 'h3', 'h4', 'h5', 'h6'):
        s = ' '.join(inner.split())
        return f'\n\n{"#" * int(t[1])} {s}\n\n' if s else ''
    if t == 'li':
        lines = [l.strip() if not l.lstrip().startswith(('- ', '  ')) else l for l in inner.split('\n') if l.strip()]
        if not lines:
            return ''
        return '\n- ' + lines[0].strip() + ''.join('\n  ' + l for l in lines[1:])
    if t in ('ul', 'ol'):
        return '\n' + inner + '\n\n'
    if t == 'a':
        href = n.get('href') or ''
        s = inner.strip()
        if s and href and not href.startswith(('#', 'javascript')):
            return f' [{" ".join(s.split())}]({href}) '
        return inner
    if t in BLOCK:
        return f'\n\n{inner}\n\n'
    return inner

def md(html):
    out = walk(BeautifulSoup(html, 'html.parser'))
    lines = []
    for l in out.replace('\xa0', ' ').split('\n'):
        indent = len(l) - len(l.lstrip(' ')) if l.lstrip().startswith('- ') else 0
        s = re.sub(r' {2,}', ' ', l.strip())
        lines.append(' ' * (indent if indent % 2 == 0 else indent - 1) + s)
    return re.sub(r'\n{3,}', '\n\n', '\n'.join(lines)).strip() + '\n'
