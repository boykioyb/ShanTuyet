# Shanvi: trà Shan Tuyết cổ thụ Tây Côn Lĩnh

Website của thương hiệu trà Shanvi (Hà Giang). Trang chủ là một bức tranh thủy mặc sống, được vẽ ra từng nét theo nhịp cuộn của người xem; kèm trang cửa hàng và trang nghề trà. Viết bằng Vite 8 và vanilla JS, dựng thành nhiều trang tĩnh.

![Cây trà cổ thụ, chương 4 của bức tranh](public/fallback/ch4.webp)

## Ba trang

| Đường dẫn | Nội dung |
| --- | --- |
| `/` | Bức tranh 7 chương: WebGL2, GSAP ScrollTrigger và Lenis, một đồng hồ cuộn `p` từ 0 đến 1 |
| `/cua-hang/` | Các dòng trà và sản phẩm |
| `/nghe-tra/` | Cách làm từng dòng trà |

Trang chủ có phương án dự phòng: không có WebGL2 thì dùng tranh tĩnh; bật `prefers-reduced-motion` thì hiện từng chương đã vẽ xong, chỉ chuyển mờ giữa các chương; tắt JavaScript thì còn logo và hai lối vào hai trang kia trên nền giấy.

## Bắt đầu nhanh

Cần Node 22.12 trở lên và pnpm.

```sh
pnpm install
pnpm dev        # server phát triển, http://localhost:5173/
pnpm build      # xuất ra dist/
pnpm preview    # xem bản build, http://localhost:4173/
```

Tham số URL của trang chủ:

- `?debug`: hiện `p`, chương, vị trí camera và fps.
- `?capture`: tắt cuộn trực tiếp, mở `window.__cine` để vẽ từng khung theo yêu cầu (dùng cho phim và kiểm thử).
- `?capture&clean`: như trên, ẩn chữ và thanh điều hướng.
- `?art=<thư mục>`: lấy tranh từ thư mục khác trong `public/`, ví dụ `art-stub`. Các thư mục `art-*` không có trong `dist/`.

## Cấu trúc dự án

```text
index.html     trang chủ, gồm lời của 7 chương
cua-hang/      khung HTML trang cửa hàng
nghe-tra/      khung HTML trang nghề trà
src/           runtime: story/ (kịch bản theo p), engine/ (WebGL2), ui/, pages/ (render HTML), styles/
shared/        dữ liệu JSON và bản chụp nội dung shanvi.vn (source/shanvi/)
art/           "máy mực": mã vẽ tranh, chạy offline bằng Node
public/        ảnh tĩnh: tranh đã bake, logo, ảnh sản phẩm
scripts/       kiểm thử, chụp màn hình, dựng poster, công cụ lấy nội dung
film/          mã nguồn phim giới thiệu
```

## Bức tranh được làm thế nào

Mã trong `art/` vẽ từng nét, mảng loang và giấy dó rồi ghi thành sprite (kèm `manifest.json`) vào `public/`. Runtime đọc các sprite đó và "mở mực" dần theo `p`. Vì vậy muốn đổi tranh thì sửa mã vẽ rồi bake lại, không sửa ảnh bằng tay.

```sh
npm --prefix art ci          # cài phụ thuộc riêng của art/ (một lần)
node art/bake.mjs            # tranh trang chủ -> public/art/
node art/shop/bake.mjs       # tranh chén và lá trà -> public/shop/
node art/shop/paper.mjs      # nền giấy của các trang -> public/shop/
node art/craft/bake.mjs      # tranh các công đoạn -> public/craft/
node art/ui/bake.mjs         # nét cọ cho nút bấm -> public/ui/
```

Sau khi đổi tranh trang chủ, chạy `pnpm posters` (khi `pnpm dev` đang chạy) để dựng lại tranh dự phòng `public/fallback/` và ảnh chia sẻ `public/og.jpg`.

## Nội dung nằm ở đâu

| Muốn sửa | Sửa ở |
| --- | --- |
| Lời 7 chương và màn kết | `index.html` |
| Dòng trà, công đoạn, sản phẩm chưa có trên shanvi.vn | `shared/teas.json` |
| Sản phẩm, giá, thông tin liên hệ | `shared/catalog.json` |
| Menu, footer, tiêu đề và lời dẫn hai trang | `src/pages/render.js` |

Nội dung gốc lấy từ shanvi.vn, bản chụp ở `shared/source/shanvi/`. Lưu ý:

- `shared/catalog.json` do `scripts/source/build_catalog.py` sinh ra; chạy lại script sẽ ghi đè phần sửa tay.
- `python3 -I scripts/source/verify.py` kiểm cấu trúc catalog, file ảnh và việc trích đúng nguyên văn (cần Pillow); có lỗi thì in ra và thoát mã 1.
- Trích thêm câu từ một bài blog vào `brand-facts.md` hoặc `process-facts.md` thì thêm slug bài đó vào danh sách `FULL` trong `scripts/source/build_pages.py`, vì `blog.json` chỉ lưu toàn văn những bài trong danh sách này.
- Thêm dòng trà hoặc công đoạn mới thì phải vẽ thêm tranh trong `art/shop/` hoặc `art/craft/`; thiếu tranh, ô tranh sẽ để trống.
- Phim giới thiệu có lời đọc riêng (`film/narration.json`), không tự đổi theo trang.

## Kiểm thử

Cài trình duyệt một lần, sau đó build, mở preview ở một terminal và chạy ở terminal khác (từ thư mục gốc):

```sh
pnpm exec playwright install chromium firefox webkit
pnpm build && pnpm preview
```

```sh
for b in chromium webkit firefox; do
  BROWSER=$b pnpm verify http://localhost:4173/
  BROWSER=$b pnpm verify:pages http://localhost:4173/
done
```

- `verify`: trang chủ (khung hình tất định, nét vẽ không lùi, thời gian mỗi khung, cuộn thật, reduced motion, mất kết nối, không có WebGL).
- `verify:pages`: hai trang nội dung và màn kết (bố cục, căn hàng, khớp dữ liệu, liên kết, chuyển động, độ tương phản, dung lượng tải).

Không truyền URL thì hai bộ này chạy với server `pnpm dev`. Đọc dòng tổng kết của từng lượt, gồm cả số mục bị bỏ qua (skipped). Ảnh chụp nằm trong `shots/`; `pnpm shots http://localhost:4173/` chụp toàn bộ các chương.

## Phim giới thiệu

Phim 84,5 giây, 1920x1080, được dựng từng khung từ chính trang chủ. Cần Chromium của Playwright, `ffmpeg` (có libx264) và `ffprobe`.

```sh
pnpm build
mkdir -p film/out && rm -rf film/out/site && cp -R dist film/out/site   # bản dist đóng băng
FILM_SITE=film/out/site node film/render.mjs full   # hình -> film/out/picture.mp4
node film/audio.mjs                                 # nhạc nền, trộn tiếng, phụ đề .srt
node film/mux.mjs                                   # ghép hình và tiếng
node film/verify.mjs                                # in số đo âm thanh, xuất ảnh soát
```

Thành phẩm: `film/out/shanvi-gioi-thieu.mp4` (giọng và nhạc) và `film/out/shanvi-gioi-thieu-chi-giong.mp4` (chỉ giọng). Xem thử vài khung trước khi render cả phim: `FILM_SITE=film/out/site node film/render.mjs stills 2,8.8,71`.

- Có trong git: mã dựng phim, `film/timeline.json` (nguồn duy nhất về thời gian), `film/narration.json` và `film/voice/*.mp3` (lời đọc tạo một lần bằng dịch vụ TTS).
- Không có trong git: toàn bộ `film/out/`, gồm cả nhạc nền do mã tổng hợp.

## Triển khai

`pnpm build` tạo trang tĩnh trong `dist/`; không cần backend. Máy chủ cần đáp ứng:

- Phục vụ ở gốc tên miền, vì đường dẫn trong trang là tuyệt đối.
- Trả `index.html` cho `/cua-hang/` và `/nghe-tra/`.
- Trả `manifest.json` với content type JSON, nếu không trang chủ rơi về tranh tĩnh.
- Không gửi `Vary: Origin` cho font, để WebKit không tải lại font đã preload.
