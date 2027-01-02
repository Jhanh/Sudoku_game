# Tài liệu kiến trúc hệ thống - Sudoku Web

Bộ tài liệu này trình bày kiến trúc kỹ thuật của **Sudoku Web** (100% Pure Vanilla HTML5, CSS3 và ES6+ JavaScript, Zero Dependencies) thông qua các sơ đồ **Mermaid** được tách gọn theo từng chủ đề để dễ theo dõi trực tiếp trên GitHub.

---

## 1. Bức tranh tổng thể 4 phân hệ

```mermaid
flowchart LR
    classDef ui fill:#E0F2FE,stroke:#0284C7,stroke-width:2px,color:#0369A1;
    classDef logic fill:#FEF3C7,stroke:#D97706,stroke-width:2px,color:#92400E;
    classDef state fill:#F3E8FF,stroke:#9333EA,stroke-width:2px,color:#6B21A8;
    classDef infra fill:#DCFCE7,stroke:#16A34A,stroke-width:2px,color:#15803D;

    UI["1. Trình diễn & giao diện<br/>Bàn cờ 9x9, 4 sảnh, hộp thoại,<br/>8 tệp CSS (Responsive & A4), 101 icon SVG"]
    LOGIC["2. Logic & thuật toán lõi<br/>Game, TopologyConfig, K01-K25,<br/>sinh đề Hybrid, Thành tựu"]
    STATE["3. Điều phối & vòng đời<br/>Router SPA, phím tắt, in A4,<br/>khóa 3 lỗi & hộp thoại"]
    INFRA["4. Dịch vụ nền & lưu trữ<br/>10 khóa LocalStorage (RAM cache), JSON,<br/>11 SFX Web Audio (PC/Mobile) & Rung, I18n (413), PWA"]

    UI -->|"Thao tác người chơi"| LOGIC
    LOGIC -->|"Callback cập nhật UI"| UI
    LOGIC <-->|"Chuyển trạng thái ván"| STATE
    STATE -->|"Điều hướng & khóa bảo vệ"| UI
    LOGIC -->|"Lưu tiến trình & kỷ lục"| INFRA
    INFRA -->|"Âm thanh, chủ đề, ngôn ngữ"| UI

    class UI ui;
    class LOGIC logic;
    class STATE state;
    class INFRA infra;
```

---

## 2. Bản đồ tài liệu chuyên sâu

Mỗi chủ đề được tách riêng thành một tài liệu gọn gàng với các sơ đồ cỡ vừa, dễ phóng to và tra cứu:

| STT | Tài liệu | Nội dung chính | Liên kết |
|:---:|:---|:---|:---:|
| **01** | **Kiến trúc phân tầng & module** | Mô hình 3 tầng, quan hệ giữa 14 module JS IIFE, cấu trúc nạp 8 tệp CSS (Responsive & Print) và PWA Manifest. | [01_component_architecture.md](01_component_architecture.md) |
| **02** | **Vòng đời & máy trạng thái** | Luồng điều hướng SPA 4 sảnh, chế độ nhập liệu, Gợi ý Kiểu 2, in bàn cờ A4 và vòng đời 3 mạng lỗi. | [02_game_state_lifecycle.md](02_game_state_lifecycle.md) |
| **03** | **Thuật toán Sudoku, TopologyConfig & Gợi ý** | Hệ 25 kỹ thuật `K01 - K25`, chấm độ khó kép, sinh đề Lai Hybrid, kiến trúc tô-pô tổng quát `TopologyConfig` và Gợi ý từng bước. | [03_sudoku_engine_and_hints.md](03_sudoku_engine_and_hints.md) |
| **04** | **Luồng thi đấu, Thành tựu & Thử thách ngày** | Trình tự điền số, nợ điểm `rawScore`, hoàn tác an toàn và luồng tổng kết chiến thắng. | [04_gameplay_and_progression_flows.md](04_gameplay_and_progression_flows.md) |
| **05** | **Mô hình dữ liệu & hệ thống tính điểm** | Lược đồ 10 khóa `localStorage`, đường ống tính điểm chung cuộc và sao lưu JSON nguyên tử. | [05_storage_and_scoring_models.md](05_storage_and_scoring_models.md) |
| **-** | **Cẩm nang người chơi (Word)** | Tài liệu tra cứu đầy đủ quy tắc, 5 độ khó, 9 bậc danh hiệu, 59 mốc Thành tựu và phím tắt. | [Sudoku.docx](Sudoku.docx) |

---

## 3. Nguyên tắc kiến trúc cốt lõi

- **Zero Dependencies:** Toàn bộ trò chơi chạy trực tiếp từ `index.html` mà không cần framework, bundler hay máy chủ trung gian.

- **Module Pattern (IIFE):** Mỗi tệp trong `js/` đóng gói phạm vi riêng, chỉ phơi bày giao diện lập trình (API) tối giản để tránh xung đột biến toàn cục.

- **Single Source of Truth:** Module `Game` (`js/game.js`) là nguồn sở hữu duy nhất của trạng thái ván đấu; các module giao diện chỉ lắng nghe callback để kết xuất lại DOM.

- **Đa thiết bị `60 FPS` & cài đặt như ứng dụng:** Giao diện thích ứng đầy đủ trên PC, Laptop, Máy tính bảng, Điện thoại và bản in giấy A4; tối ưu bề mặt sứ phẳng, kết xuất bàn cờ gia tăng (`incremental diffing`), phản hồi chạm `pointerdown` tức thì, âm thanh tự thích ứng loa điện thoại (`3` mức âm lượng) cùng phản hồi rung Android; hỗ trợ PWA Manifest (`manifest.json`) để cài đặt ra màn hình chính mà không dùng Service Worker nên mở trực tiếp `index.html` ngoại tuyến vẫn hoạt động trọn vẹn.

- **Lưu trữ bản địa an toàn:** Mọi tiến trình được ghi tự động vào `localStorage` kèm bộ đệm RAM cho cài đặt (`settingsCache`) lẫn dự phòng lưu trữ, tránh đọc/ghi lặp không cần thiết và hỗ trợ xuất/nhập tệp `.json` có kiểm định toàn vẹn.
