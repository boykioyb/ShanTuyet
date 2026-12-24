"""Write page-<slug>.md and blog.json. Usage: python3 -I build_pages.py <download-dir>"""
import html
import json
import sys
from pathlib import Path

sys.path.append(str(Path(__file__).resolve().parent))
from html2md import md  # noqa: E402

SRC = Path(__file__).resolve().parents[2] / 'shared/source/shanvi'
DL = Path(sys.argv[1]).resolve()
MENU_END = '- [Liên hệ](https://shanvi.vn/lien-he/)'
PAGES = {  # output slug: (file, url, title)
    'trang-chu': ('home.html', 'https://shanvi.vn/', 'Trang chủ'),
    'gioi-thieu': ('page-gioi-thieu.html', 'https://shanvi.vn/gioi-thieu/', 'Giới thiệu'),
    'lien-he': ('page-lien-he.html', 'https://shanvi.vn/lien-he/', 'Liên hệ'),
    'pham-tra': ('page-pham-tra.html', 'https://shanvi.vn/pham-tra/', 'Phẩm trà'),
    'bach-dai-shan': ('cat-bds.html', 'https://shanvi.vn/danh-muc-pham-tra/bach-dai-shan/', 'Bách Đại Shan (danh mục, không có mô tả)'),
    'chinh-sach-doi-tra': ('page-chinh-sach-doi-tra.html', 'https://shanvi.vn/chinh-sach-doi-tra/', 'Chính sách đổi trả hàng'),
    'shanvi': ('page-shanvi.html', 'https://shanvi.vn/shanvi/', 'Trang chủ cũ /shanvi/ (còn công khai)'),
}
for slug, (name, url, title) in PAGES.items():
    text = md((DL / name).read_text())
    start = text.find(MENU_END)
    if 0 <= start < len(text) / 2:
        text = text[start + len(MENU_END):]
    end = text.find('- Tìm kiếm:', 200)
    if end > 0:
        text = text[:end]
    (SRC / f'page-{slug}.md').write_text(f'# {title}\n\nSource: {url}\n\n{text.strip()}\n')

FULL = [
    'hanh-trinh-giu-lai-huong-nui-rung-quy-trinh-che-bien-tra-shan-tuyet-co-thu',
    'shanvi-anh-sang-an-nhien-tu-nui-rung-viet-nam',
    'thac-thi-vien-ngoc-an-minh-duoi-chan-tay-con-linh',
    'bach-tra-mau-don-net-dep-thanh-khiet-tua-hoa-tra-no-giua-nui-rung',
    'tra-xanh-hanh-trinh-ten-goi-tu-mau-la-den-van-hoa-tra-viet',
    'hanh-trinh-huong-vi-kham-pha-7-dong-tra-tu-xanh-non-den-tram-mac',
    'kham-pha-tinh-hoa-dat-troi-va-ngan-nam-van-hoa-qua-chen-tra',
    'the-gioi-tra-hieu-dung-de-thuong-thuc-tron-ven',
    'hong-tra-ban-giao-huong-do-cua-the-gioi-tra',
]
posts = []
for p in json.loads((DL / 'posts.json').read_text()):
    item = dict(title=html.unescape(p['title']['rendered']), url=p['link'], date=p['date'][:10],
                excerpt=md(p['excerpt']['rendered']).strip())
    if p['slug'] in FULL:
        item['content'] = md(p['content']['rendered'])
    posts.append(item)
(SRC / 'blog.json').write_text(json.dumps(posts, ensure_ascii=False, indent=2) + '\n')
print(len(posts), sum('content' in p for p in posts))
