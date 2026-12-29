# 🧩 Sudoku Web

<p align="center">
  <b>Trò chơi Sudoku rèn luyện tư duy chuyên biệt cho PC - xây dựng 100% bằng HTML5, CSS3 và Pure Vanilla JavaScript (Zero Dependencies).</b>
  <br>
  <i>Chơi ngay trên trình duyệt hoặc tải về mở trực tiếp <code>index.html</code> - hoạt động hoàn toàn ngoại tuyến, không cần cài đặt.</i>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Pure%20JS-ES6+-F7DF1E?style=flat-square&logo=javascript&logoColor=black" alt="JavaScript">
  <img src="https://img.shields.io/badge/Dependencies-0-brightgreen?style=flat-square" alt="Zero Dependencies">
  <img src="https://img.shields.io/badge/PC%20First-1366x768+-0284C7?style=flat-square" alt="PC First">
  <img src="https://img.shields.io/badge/Audio-Web%20Audio%20API-8B5CF6?style=flat-square" alt="Web Audio API">
  <img src="https://img.shields.io/badge/License-PolyForm%20Noncommercial-blue?style=flat-square" alt="License">
</p>

<p align="center">
  👉 <b>Chơi trực tuyến ngay:</b> <a href="https://jhanh.github.io/Sudoku_game/">https://jhanh.github.io/Sudoku_game/</a>
</p>

---

## ✨ Tính năng nổi bật

- **5 cấp độ khó & bộ giải 25 kỹ thuật thuần logic:** Mỗi đề bài đều có nghiệm duy nhất, được chấm điểm đa tiêu chí và phân tầng theo `25` kỹ thuật suy luận thực tế (từ *Full House*, *Naked/Hidden Sets* đến *X-Wing*, *Empty Rectangle*, *Finned X-Wing*, *XY-Wing*, *XYZ-Wing*, *Swordfish*, *Unique Rectangle*, *X-Chain*, *XY-Chain*, *3D Medusa* và *ALS-XZ*). Các cấp cao (*Khó*, *Chuyên gia*, *Huyền thoại*) mở khóa vĩnh viễn theo thực lực tích lũy, hỗ trợ sinh biến thể đẳng cấu trong chưa tới `2ms`.

- **Gợi ý thông minh trình chiếu từng bước:** Tự động rút gọn mạch suy luận nhân quả và trình bày rõ ràng theo từng bước (`◀ 1 / N ▶`, hỗ trợ phím `[` / `]`), làm dịu vùng ngoài mẫu hình, tự chống xung đột với *Tia chớp (`F`)* và giữ nguyên toàn bộ ghi chú cá nhân trên bàn cờ.

- **Hệ thống tính điểm chiến thuật & luật chơi công bằng:** Tích hợp chuỗi Combo `6` bậc (tối đa `x2.5`), hệ số tốc độ hoàn thành, cơ chế tính nợ điểm minh bạch và hồi sinh bằng điểm trận thực. Thao tác hoàn tác và xóa được thiết kế chặt chẽ nhằm bảo toàn tính công bằng của mỗi ván đấu.

- **Tiến trình dài hạn & Thử thách hàng ngày ngoại tuyến:** Gồm `9` cấp bậc danh hiệu, `59` mốc Thành tựu lũy tiến và lịch **Thử thách hàng ngày** hoạt động hoàn toàn ngoại tuyến với độ khó thích ứng theo trình độ cùng `5` hình thái cúp tháng theo mùa.

- **Trải nghiệm tinh chỉnh chuyên sâu cho PC:** Hướng dẫn tương tác khoét sáng kèm ván chơi thử trực tiếp cho người mới, chế độ **Tia chớp (`F`)** giữ cố định bố cục Numpad theo trí nhớ cơ bắp, **Bút chì nhanh (`A`)**, tùy chỉnh tự do `13` phím tắt trong Cài đặt, giao diện *Serene Porcelain* dịu mắt (Sáng / Tối, song ngữ Việt / Anh), âm thanh tổng hợp thời gian thực bằng Web Audio API, sao lưu `.json` gọn nhẹ có chữ ký xác thực toàn vẹn - cùng nhiều bất ngờ ẩn giấu chờ người chơi tự khám phá.

---

## 🚀 Bắt đầu chơi

- **Chơi trực tuyến:** Truy cập trực tiếp [jhanh.github.io/Sudoku_game](https://jhanh.github.io/Sudoku_game/).

- **Chơi ngoại tuyến:** Tải mã nguồn hoặc gói `.zip` tại mục **Releases**, giải nén và mở tệp `index.html` bằng trình duyệt bất kỳ (Chrome, Edge, Firefox, Brave, Safari...).

---

## ⌨️ Phím tắt mặc định

Toàn bộ `13` phím di chuyển và công cụ đều có thể tùy chỉnh tại **Cài đặt -> Phím tắt** (tự chống trùng phím, đồng bộ gợi nhớ trên nút bấm và có nút khôi phục mặc định):

| Phím tắt mặc định | Chức năng |
| :--- | :--- |
| `1` - `9` | Điền số (hoặc chọn / đổi chữ số khóa khi bật Tia chớp) |
| `F` / `A` / `N` | Bật / tắt Tia chớp / Bút chì nhanh / Ghi chú thủ công |
| `H` | Gợi ý thông minh trình chiếu từng bước (`◀ 1 / N ▶`) |
| `[` / `]` | Chuyển lùi / tiến bước trong bảng Gợi ý đang mở |
| `Esc` | Đóng lớp phủ Gợi ý hoặc hộp thoại hiện hành |
| `Backspace` / `Delete` | Xóa số sai hoặc ghi chú |
| `Ctrl + Z` | Hoàn tác |
| `Space` | Tạm dừng / tiếp tục |
| `↑` `↓` `←` `→` | Di chuyển ô chọn trên bàn cờ |

---

## 📂 Cấu trúc mã nguồn

Dự án tổ chức theo kiến trúc thuần HTML5 / CSS3 / ES6+ dạng module độc lập, không cần bước biên dịch hay thư viện bên ngoài:

```text
Sudoku_game/
├── index.html                               # Khung SPA chính: 4 sảnh, bàn cờ và hệ thống hộp thoại
├── css/
│   ├── main.css                             # Biến thiết kế Serene Porcelain, bảng màu Sáng/Tối và chủ đề ẩn
│   ├── splash.css                           # Màn hình chào mừng và hiệu ứng chuyển cảnh
│   ├── lobby.css                            # Bố cục sảnh chính, thanh điều hướng và bàn cờ 3D Isometric
│   ├── daily.css                            # Sảnh Thử thách hàng ngày, lịch tháng và sân khấu cúp
│   ├── gameplay.css                         # Lưới 9x9, thanh trạng thái, bảng công cụ và lớp phủ gợi ý
│   ├── modals.css                           # Hộp thoại Cài đặt, phím tắt, sao lưu và xác nhận
│   └── profile.css                          # Sảnh Hồ sơ, thành tựu và thống kê cá nhân
├── js/
│   ├── storage.js                           # Lưu trữ localStorage, mở khóa vĩnh viễn và sao lưu JSON ký toàn vẹn
│   ├── icons.js                             # 100 biểu tượng SVG 24x24 nội tuyến chuẩn hóa
│   ├── zodiac.js                            # Hệ thống chủ đề ẩn, bảng màu và hiệu ứng nền đặc biệt
│   ├── i18n.js                              # Hệ thống song ngữ Việt / Anh đối xứng
│   ├── achievements.js                      # 12 nhóm với 59 mốc thành tựu lũy tiến
│   ├── sound.js                             # Tổng hợp âm thanh thời gian thực qua Web Audio API
│   ├── sudoku-engine.js                     # Sinh đề, kiểm định duy nhất nghiệm, 25 kỹ thuật giải và gợi ý
│   ├── game.js                              # Quản lý trạng thái trận đấu, tính điểm, combo, hoàn tác và luật chơi
│   ├── ui-board.js                          # Hiển thị bàn cờ 9x9, ghi chú và trình chiếu gợi ý từng bước
│   ├── ui-controls.js                       # Bảng số Numpad, nút công cụ và trạng thái chế độ chơi
│   ├── tutorial.js                          # Hướng dẫn tương tác khoét sáng và ván chơi thử tách biệt
│   ├── profile.js                           # Thống kê, danh hiệu, thành tựu và giao diện Hồ sơ
│   ├── variants.js                          # Bộ biến đổi đẳng cấu đề bài tốc độ cao
│   └── app.js                               # Điều phối sảnh, sự kiện bàn phím, cài đặt và vòng đời ứng dụng
├── docs/
│   ├── README.md                            # Mục lục tài liệu kiến trúc và sơ đồ hệ thống
│   ├── 01_component_architecture.md         # Kiến trúc thành phần và phụ thuộc giữa 14 module JS
│   ├── 02_game_state_lifecycle.md           # Vòng đời trạng thái trận đấu và chuyển màn hình
│   ├── 03_sudoku_engine_and_hints.md        # Cơ chế sinh đề, chấm độ khó và gợi ý từng bước
│   ├── 04_gameplay_and_progression_flows.md # Luồng gameplay, Thử thách hàng ngày và thành tựu
│   ├── 05_storage_and_scoring_models.md     # Mô hình dữ liệu lưu trữ và công thức tính điểm
│   └── Sudoku.docx                          # Cẩm nang người chơi chi tiết
├── LICENSE                                  # Giấy phép PolyForm Noncommercial 1.0.0
└── README.md                                # Giới thiệu sản phẩm và hướng dẫn sử dụng
```

Xem thêm hệ thống sơ đồ kiến trúc Mermaid tại [docs/README.md](docs/README.md) và cẩm nang người chơi tại [docs/Sudoku.docx](docs/Sudoku.docx).

---

## 📄 Giấy phép

Phát hành theo giấy phép **PolyForm Noncommercial License 1.0.0** - tự do học tập, nghiên cứu, sửa đổi và giải trí cá nhân phi thương mại.

Biểu tượng giao diện sử dụng nguồn mở **Lucide Icons** (ISC) và **Tabler Icons** (MIT).
