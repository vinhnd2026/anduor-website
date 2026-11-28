# Khao-Sat-Site-Survey — bản làm việc VI/EN

Bản sao của website ANDUOR để sửa trước bằng tiếng Việt và tiếng Anh.

- Nguồn: `ANDUOR-Energy/anduor-website`, commit `9497253` ("Nguyet-v3").
- Chỉ giữ 2 ngôn ngữ VI + EN. Các bản dịch Nhật/Trung/Hàn đã lược bỏ khỏi
  HTML (thuộc tính theo ngôn ngữ, các `<span>` theo ngôn ngữ, nút
  chuyển ngôn ngữ JA/ZH/KO), `assets/i18n.js` (từ điển đã bỏ, chỉ giữ
  API `ANDUOR_I18N` với `LANGS = ['vi', 'en']`), `assets/shade.js`,
  `assets/mobile-nav.js`, `assets/site.js` (ngày pháp lý) và
  `assets/style.css` (font/quy tắc theo ngôn ngữ).
- Muốn làm lại JA/ZH/KO thì lấy lại từ repo nguồn ở trên — repo nguồn
  vẫn giữ đủ 5 ngôn ngữ.
- Không copy file `CNAME` (anduor.com): tên miền sản xuất vẫn do repo
  nguồn phục vụ; copy sang đây sẽ làm repo này giành tên miền đó.
- Tên công ty đã là ANDUOR ở khắp nơi trong bản nguồn (không còn tên
  công ty cũ trong code), email liên hệ là
  `ANDUOR.Energy@gmail.com`.
