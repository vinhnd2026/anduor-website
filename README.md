# ANDUOR website — bản làm lại chỉ tiếng Việt (bản xem trước)

Bản làm lại của website ANDUOR, chỉ còn tiếng Việt, làm ngày 11/12/2026
từ bản sao làm việc `ANDUOR-Energy/Khao-Sat-Site-Survey` (commit `45a6d17`,
nguồn gốc `ANDUOR-Energy/anduor-website` commit `9497253`).

**Đây là bản xem trước trên GitHub của Anh (vinhnd2026), chưa phải
anduor.com.** Canonical và og:url trong code vẫn giữ `https://anduor.com/...`
vì đích cuối vẫn là anduor.com khi Anh chuyển giao.

## Thay đổi chính so với bản gốc

- Chỉ tiếng Việt: đã gỡ hệ thống chuyển ngôn ngữ (`assets/i18n.js` đã xóa),
  mọi đoạn tiếng Anh và thuộc tính `data-en`/`data-vi` đã lược bỏ. Trang
  Triết lý vẫn giữ các chữ 日/月/明 — đó là nội dung triết lý, không phải
  bản dịch.
- Hero mới: ảnh nhà máy ngày/đêm (`assets/brand/hero-factory-day-night.png`,
  kèm bản WebP 1200px và 1600px) đặt full-width ở đầu trang, kèm tiêu đề
  “Hai nguồn sáng, một năng lượng.” và hai nút kêu gọi hành động. Hiệu ứng
  bầu trời động cũ (`assets/hero-sky.js`) đã xóa.
- Mục “Tám lĩnh vực” gộp thành một đoạn ngắn: chỉ Điện mặt trời và Lưu trữ
  (BESS) đang cung cấp; gió, hydro xanh, sinh khối, đại dương, địa nhiệt,
  hạt nhân thế hệ mới chỉ còn một dòng định hướng dài hạn.
- Thêm 3 thẻ sản phẩm ở đầu trang (C&I, Hộ gia đình, BESS) và mục Bài viết.
- Thêm 6 bài viết tại `bai-viet/` (kèm `bai-viet/index.html`), mỗi bài
  580–710 từ, chỉ dựa trên nội dung sẵn có của site và các số liệu đã
  kiểm chứng; số hoàn vốn ghi rõ là khoảng tham khảo kèm giả định.
- SEO: title/description riêng từng trang, canonical `https://anduor.com/...`,
  Open Graph + Twitter card với ảnh hero, JSON-LD Organization + WebSite +
  FAQPage (trang chủ) + Article (từng bài viết), một H1 mỗi trang, alt text
  cho ảnh, `robots.txt` và `sitemap.xml` liệt kê 11 trang nội dung
  (không gồm trang 404 và trang gửi thành công, vì hai trang đó noindex).
- Thông tin pháp lý cập nhật đến 11/12/2026 (trước đây 15/11/2026).

## Giữ nguyên

Công cụ nắng/bóng tương tác, danh mục 14 mục đọc báo giá, danh sách 9 mục
chuẩn bị khảo sát, quy trình 4 bước với kết luận nên xây / xây nhỏ hơn /
không nên xây, mục CTO (Rajendra Rajavelu, 21+ năm về pin), các mục C&I,
Hộ gia đình, BESS, Hỏi đáp (Nghị định 58/2025, 243/2026, Quyết định
963/QĐ-BCT), form liên hệ và trang Triết lý, Chính sách bảo mật, Điều khoản.

## Chạy thử local

```sh
python3 -m http.server 8000
# mở http://localhost:8000/
```

## Ghi chú

- Không copy file `CNAME`: tên miền sản xuất anduor.com vẫn do repo nguồn
  phục vụ; repo này không giành tên miền đó.
- Muốn làm lại JA/ZH/KO thì lấy lại từ repo nguồn — repo nguồn vẫn giữ đủ
  5 ngôn ngữ.
