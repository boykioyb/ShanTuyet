"""Build shared/catalog.json, product photos and product sources from downloaded shanvi.vn data.

Usage: python3 -I build_catalog.py <download-dir>
<download-dir> holds products.json, var-<id>.json and img/<slug>/NN.<ext> (GET from shanvi.vn).
"""
import io
import json
import sys
from pathlib import Path

from PIL import Image, ImageCms, ImageOps

ROOT = Path(__file__).resolve().parents[2]
sys.path.append(str(Path(__file__).resolve().parent))
from html2md import md  # noqa: E402

DL = Path(sys.argv[1]).resolve()
SRC = ROOT / 'shared/source/shanvi'
PUB = ROOT / 'public/products'

# Curated text: only the site's own sentences (checked by verify.py).
CUR = [
    dict(id='ngan-bach-shan', type='bach', kind='Bạch trà', pluck='1 tôm',
         summary='Ngân Bạch Shan là dòng bạch trà thượng phẩm, chỉ sử dụng duy nhất những búp non 1 tôm vào đầu xuân – khi nhụy trà còn phủ lớp lông tơ trắng như tuyết bạc.',
         taste='Nước trong vắt ánh trắng ngà, hương thanh tao tựa hoa rừng đầu hạ, vị ngọt tinh khiết, êm dịu kéo dài, để lại cảm giác thanh lọc và khoáng đạt.',
         liquor='Nước trong vắt ánh trắng ngà',
         origin='Trà Shan Tuyết Tây Côn Lĩnh, hái thủ công từ những cây trà cổ thụ hàng trăm năm tuổi ở vùng cao trên 1.500m, nơi khí hậu khắc nghiệt nhưng trong lành, kết tinh linh khí trời đất.'),
    dict(id='ngoc-bach-shan', type='bach', kind='Bạch trà', pluck='1 búp 1 lá',
         summary='Ngọc Bạch Shan là dòng bạch trà mẫu đơn – loại trà được ví như đóa hoa trắng giữa núi rừng Tây Côn Lĩnh. Tên gọi “Ngọc Bạch” gợi sự thanh khiết, trong trẻo, tựa viên ngọc sáng giữa sương mù miền cao.',
         taste='Nước trà ánh vàng nhạt pha sắc xanh ngọc, hương thoảng hoa dại và cỏ non, vị ngọt dịu mát, thanh thanh, càng uống càng thấy vị ngọt thấm dần, để lại cảm giác nhẹ bẫng như mây núi.',
         liquor='Nước trà ánh vàng nhạt pha sắc xanh ngọc',
         origin='Thu hái từ những cây trà Shan Tuyết cổ thụ hàng trăm năm tuổi trên dãy Tây Côn Lĩnh, chế biến thủ công bởi nghệ nhân bản địa, giữ trọn hương vị tinh khôi của núi rừng Hà Giang.'),
    dict(id='bach-luc-shan', type='luc', kind='Lục trà', pluck='1 búp 1 lá',
         summary='Bách Lục Shan là dòng lục trà cao cấp được chế biến từ trà Shan Tuyết cổ thụ, mang đến hương vị tinh tế và sắc nước thanh khiết.',
         taste='Nước trà xanh ngọc ánh vàng, hương cốm non, vị chát nhẹ nơi đầu lưỡi rồi dần chuyển thành hậu ngọt mát dịu, mang lại cảm giác sảng khoái và thư thái.',
         liquor='Nước trà xanh ngọc ánh vàng',
         origin='Trà Shan Tuyết Tây Côn Lĩnh, thu hái thủ công từ những cây trà hàng trăm năm tuổi trên độ cao hơn 1.200m, quanh năm sương phủ, khí hậu trong lành.'),
    dict(id='thanh-luc-shan', type='luc', kind='Lục trà', pluck='1 búp 2 lá',
         summary='Thanh Lục Shan là dòng lục trà Shan Tuyết mang tính cân bằng, dễ uống, được ưa chuộng bởi hương vị hài hòa và tinh thần mộc mạc.',
         taste='Nước vàng xanh ánh mật ong, hương lá non dịu nhẹ, vị chát thanh thoát, hậu vị ngọt trong trẻo kéo dài, đem lại sự cân đối giữa đậm đà và tinh tế.',
         liquor='Nước vàng xanh ánh mật ong',
         origin='Trà Shan Tuyết Tây Côn Lĩnh, thu hái thủ công từ các gốc trà lâu năm mọc trên núi cao, kết tinh linh khí đất trời và sự chăm sóc khéo léo của người dân địa phương.'),
    dict(id='tra-shan-tuyet-ha-giang', type='luc', kind='Lục trà', pluck='1 búp 2–3 lá',
         summary='Lục trà shan tuyết 1 búp 2-3 lá là sản phẩm phổ thông nhất của Trà Shan Tuyết',
         taste='Khi thưởng thức bạn sẽ cảm nhận được độ đắng, độ chát nhẹ và cuối cùng là vị ngọt hậu đọng lại trong khoang miệng.',
         liquor='Nước trà thường có màu xanh nhạt hoặc vàng nhẹ.',
         origin='Sản phẩm của núi rừng Hà Giang.'),
    dict(id='bach-hong-shan', type='hong', kind='Hồng trà', pluck='1 búp 1 lá',
         summary='Bách Hồng Shan – Hồng trà Shan Tuyết cổ thụ 1 búp 1 lá là một tác phẩm trà, được tạo nên từ bàn tay khéo léo của nghệ nhân và sự kỳ diệu của thiên nhiên.',
         taste='Khởi đầu với hương mật ong rừng, quyện cùng hương mận chín, thoáng hương hoa dại. Khi trà nguội, còn vương lại hương cốm ngọt nhẹ. Đầu lưỡi thoáng chút chát dịu, ngay sau đó vị ngọt bền bỉ lan tỏa nơi cuống họng, kéo dài bất tận.',
         liquor='Khi pha, trà cho nước màu hổ phách đỏ đồng, ánh sáng lung linh như ráng chiều trên đỉnh Tây Côn Lĩnh.',
         origin='Tây Côn Lĩnh – nóc nhà Đông Bắc Việt Nam – là vùng đất nơi trời và đất giao hòa, nơi sương mù và mây trắng bao phủ quanh năm. Ở độ cao trên 1.200 mét, những cây trà Shan Tuyết cổ thụ đứng hiên ngang giữa núi rừng, vỏ xù xì, rêu phong phủ kín, cành lá vươn mình hứng trọn nắng gió.'),
    dict(id='hong-diep-shan', type='hong', kind='Hồng trà', pluck='1 búp 2–3 lá',
         summary='Hồng Diệp Shan là dòng hồng trà từ 1 búp 2–3 lá, mang hương vị gần gũi và dễ thưởng thức.',
         taste='Nước trà đỏ nâu trong trẻo, hương mật mía và gỗ rừng thoảng nhẹ, vị đậm đà hơn nhưng hậu vị ngọt thanh, đem lại sự ấm áp và thư giãn cho người thưởng trà.',
         liquor='Nước trà đỏ nâu trong trẻo',
         origin='Trà Shan Tuyết Tây Côn Lĩnh, được hái từ những cây trà cổ thụ mọc trên núi cao, chăm sóc bởi bàn tay người dân vùng cao Hà Giang, kết tinh tinh hoa tự nhiên và truyền thống.'),
]

# Photo classification by looking at each image; list order = display order, number = site order.
PHOTOS = {
    'ngan-bach-shan': [(1, 'leaf', 'Búp trà trắng bạc Ngân Bạch Shan trên đĩa gốm cầm trên tay')],
    'ngoc-bach-shan': [
        (1, 'box', 'Hộp giấy màu kem Ngọc Bạch Shan, nhãn Shanvi Premium White Tea'),
        (7, 'box', 'Hộp Ngọc Bạch Shan nhìn từ mặt minh họa người hái trà và mã QR'),
        (2, 'leaf', 'Trà khô Ngọc Bạch Shan và thìa gỗ trên vải trắng'),
        (3, 'leaf', 'Đống trà khô Ngọc Bạch Shan với thìa gỗ'),
        (4, 'leaf', 'Cận cảnh búp và lá trà khô Ngọc Bạch Shan'),
        (5, 'leaf', 'Trà khô Ngọc Bạch Shan bên thìa gỗ, chụp ngang'),
        (6, 'leaf', 'Trà khô Ngọc Bạch Shan trong bát gốm với thìa gỗ, bên cành lá xanh')],
    'bach-luc-shan': [
        (1, 'box', 'Hộp giấy xanh Bách Lục Shan, nhãn Shanvi Premium Green Tea'),
        (8, 'box', 'Năm hộp Bách Lục Shan xếp chồng ngoài trời'),
        (2, 'leaf', 'Trà khô Bách Lục Shan rải trên nền trắng'),
        (3, 'leaf', 'Trà khô Bách Lục Shan với thìa gỗ'),
        (4, 'leaf', 'Cận cảnh trà khô Bách Lục Shan và thìa gỗ'),
        (5, 'leaf', 'Bát gốm đầy trà Bách Lục Shan bên cành lá xanh'),
        (6, 'leaf', 'Bát trà Bách Lục Shan và cành lá trên nền trắng'),
        (7, 'leaf', 'Bát trà Bách Lục Shan với thìa gỗ, nhìn từ trên xuống')],
    'thanh-luc-shan': [
        (1, 'leaf', 'Đĩa trà khô Thanh Lục Shan trên nền trà, nhìn từ trên xuống'),
        (2, 'leaf', 'Thìa gỗ xúc trà khô Thanh Lục Shan'),
        (3, 'leaf', 'Bát trắng đựng trà Thanh Lục Shan giữa lớp trà khô'),
        (4, 'leaf', 'Bát trà Thanh Lục Shan bên cành lá xanh')],
    'tra-shan-tuyet-ha-giang': [(1, 'box', 'Túi Trà Shan Tuyết Hà Giang đứng trên bàn gỗ bên giỏ mây')],
    'bach-hong-shan': [
        (1, 'box', 'Hộp giấy đỏ Bách Hồng Shan, nhãn Shanvi Premium Black Tea'),
        (5, 'box', 'Hộp Bách Hồng Shan nhìn thẳng, chụp ngoài trời'),
        (6, 'box', 'Mặt bên hộp Bách Hồng Shan in hướng dẫn pha trà'),
        (2, 'leaf', 'Đống trà khô Bách Hồng Shan sẫm màu trên nền trắng'),
        (3, 'leaf', 'Trà khô Bách Hồng Shan có sợi vàng nâu trên nền trắng'),
        (4, 'leaf', 'Cận cảnh trà khô Bách Hồng Shan trên khay gỗ')],
    'hong-diep-shan': [
        (1, 'leaf', 'Bát trắng đầy trà khô Hồng Diệp Shan'),
        (2, 'leaf', 'Bát trà Hồng Diệp Shan bên cành lá xanh'),
        (3, 'leaf', 'Đĩa trà Hồng Diệp Shan giữa lớp trà khô, nhìn từ trên xuống'),
        (4, 'leaf', 'Trà khô Hồng Diệp Shan rải quanh đĩa tròn'),
        (5, 'leaf', 'Thìa gỗ xúc trà khô Hồng Diệp Shan')],
}


def load(name):
    return json.loads((DL / name).read_text())


def dump(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n')


def srgb(path):
    im = ImageOps.exif_transpose(Image.open(path))
    icc = im.info.get('icc_profile')
    if icc:
        im = ImageCms.profileToProfile(im, ImageCms.ImageCmsProfile(io.BytesIO(icc)),
                                       ImageCms.createProfile('sRGB'), outputMode='RGB')
    return im.convert('RGB')


def webp(im, width, out, limit=None):
    width = min(width, im.width)
    res = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    quality = 82
    while True:
        res.save(out, 'WEBP', quality=quality, method=6)
        if not limit or out.stat().st_size <= limit or quality <= 30:
            return res.size, quality
        quality -= 4


def photos(slug):
    src_dir = DL / 'img' / slug
    out_dir = PUB / slug
    out_dir.mkdir(parents=True, exist_ok=True)
    result = []
    for n, shows, alt in PHOTOS[slug]:
        source = next(src_dir.glob(f'{n:02d}.*'))
        im = srgb(source)
        (w, h), q1 = webp(im, 640, out_dir / f'{n:02d}.webp', 70_000)
        size2, q2 = webp(im, 1280, out_dir / f'{n:02d}@2x.webp', 260_000)
        print(f'{slug}/{n:02d} source {im.size} 1x {w}x{h} q{q1} 2x {size2[0]}x{size2[1]} q{q2}')
        result.append(dict(src=f'/products/{slug}/{n:02d}.webp', src2x=f'/products/{slug}/{n:02d}@2x.webp',
                           w=w, h=h, alt=alt, shows=shows))
    return result


def main():
    raw = load('products.json')
    by_slug = {p['slug']: p for p in raw}
    variations = {v['id']: load(f"var-{v['id']}.json") for p in raw for v in p['variations']}
    SRC.mkdir(parents=True, exist_ok=True)
    dump(SRC / 'products.raw.json', {'products': raw, 'variations': variations})

    out = []
    for c in CUR:
        p = by_slug[c['id']]
        if p['type'] == 'variable':
            attr = next(a for a in p['attributes'] if a['name'] == 'Đóng gói')
            term_by_slug = {t['slug']: t['name'] for t in attr['terms']}
            found = {v['attributes'][0]['value']: variations[v['id']] for v in p['variations']}
            packs = [dict(name=term_by_slug[s], price=int(found[s]['prices']['price']),
                          regular=int(found[s]['prices']['regular_price']), inStock=found[s]['is_in_stock'])
                     for s in term_by_slug if s in found]
        else:
            packs = [dict(name=n, price=None, regular=None, inStock=p['is_in_stock'])
                     for n in ('200Gr', '500Gr', '100Gr (gói dùng thử)')]
        prices = [k['price'] for k in packs if k['price'] is not None]
        out.append(dict(id=c['id'], type=c['type'], name=p['name'], kind=c['kind'], pluck=c['pluck'],
                        summary=c['summary'], taste=c['taste'], liquor=c['liquor'], origin=c['origin'],
                        url=p['permalink'], photos=photos(c['id']), packs=packs,
                        priceFrom=min(prices) if prices else int(p['prices']['price']),
                        onSale=p['on_sale'], source=p['permalink']))

        images = '\n'.join(f"- {i['src']} (alt: {i['alt'] or 'trống'})" for i in p['images'])
        (SRC / f"product-{p['slug']}.md").write_text(
            f"# {p['name']}\n\nSource: {p['permalink']}\n\n{md(p['short_description'])}\n{md(p['description'])}\n"
            f"## Dữ liệu từ API\n\n- Danh mục: {', '.join(x['name'] for x in p['categories']) or 'không có'}\n"
            f"- SKU: {p['sku'] or 'trống'}\n- Đang giảm giá (on_sale): {p['on_sale']}\n"
            f"- Còn hàng (is_in_stock): {p['is_in_stock']}\n\n## Ảnh\n\n{images}\n\n"
            f"## HTML gốc: short_description\n\n```html\n{p['short_description']}\n```\n\n"
            f"## HTML gốc: description\n\n```html\n{p['description']}\n```\n")

    brand = dict(
        name='Shanvi', site='https://shanvi.vn/', tagline='Tinh hoa trà việt', collection='Bách Đại Shan',
        origin='Trà Shan Tuyết của Shanvi được hái thủ công từ những cây trà cổ thụ mọc hoang dã trên các đỉnh núi cao hơn 1.000 mét thuộc dãy Tây Côn Lĩnh – Hà Giang.',
        contact=dict(phone='0705.146.789', zalo=None, email='info@shanvi.vn',
                     address='15 Lê Văn Thiêm, Thanh Xuân, Hà Nội', facebook=None,
                     contactPage='https://shanvi.vn/lien-he/'),
        source=dict(tagline='https://shanvi.vn/', origin='https://shanvi.vn/gioi-thieu/',
                    contact='https://shanvi.vn/lien-he/'))
    dump(ROOT / 'shared/catalog.json', dict(brand=brand, products=out))


main()
