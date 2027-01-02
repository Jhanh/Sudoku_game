# 01. Kiến trúc phân tầng & bản đồ module

Tài liệu này chia nhỏ kiến trúc của **Sudoku Web** thành 3 góc nhìn độc lập: tổng quan 3 tầng, sơ đồ kết nối giữa các module JavaScript lõi, và kiến trúc 8 tệp CSS kèm PWA Manifest.

---

## 1. Tổng quan 3 tầng (3-Tier Architecture)

```mermaid
flowchart TB
    classDef pres fill:#E0F2FE,stroke:#0284C7,stroke-width:2px,color:#0369A1;
    classDef logic fill:#FEF3C7,stroke:#D97706,stroke-width:2px,color:#92400E;
    classDef infra fill:#DCFCE7,stroke:#16A34A,stroke-width:2px,color:#15803D;

    L1["Tầng trình diễn (Presentation)<br/>index.html, manifest.json, assets/icons/, 8 tệp CSS<br/>UIBoard, UIControls, Profile, Tutorial, Variants"]
    L2["Tầng nghiệp vụ & thuật toán (Business Logic)<br/>App, Game, SudokuEngine (TopologyConfig), Achievements"]
    L3["Tầng dịch vụ nền & hạ tầng (Infrastructure)<br/>Storage, Sound, I18n, Icons (101 SVG), Zodiac"]

    L1 ==>|"Sự kiện chuột, bàn phím & điều hướng"| L2
    L2 ==>|"Callback cập nhật trạng thái DOM"| L1
    L2 ==>|"Đọc / ghi dữ liệu, phát SFX, đổi chủ đề"| L3
    L3 -.->|"Biểu tượng SVG, văn bản VI/EN, token màu"| L1

    class L1 pres;
    class L2 logic;
    class L3 infra;
```

---

## 2. Bản đồ kết nối các module JavaScript lõi

Sơ đồ dưới đây tập trung vào luồng gọi trực tiếp giữa bộ điều phối `App`, nguồn chân lý `Game` và các thành phần phụ trợ:

```mermaid
flowchart LR
    classDef core fill:#FEF3C7,stroke:#D97706,stroke-width:2px,color:#92400E;
    classDef ui fill:#E0F2FE,stroke:#0284C7,stroke-width:2px,color:#0369A1;
    classDef svc fill:#DCFCE7,stroke:#16A34A,stroke-width:2px,color:#15803D;

    APP["App.js<br/>(Router & phím tắt)"]
    GAME["Game.js<br/>(Single Source of Truth)"]
    ENG["SudokuEngine.js<br/>(TopologyConfig, K01-K25 & Hybrid)"]
    ACH["Achievements.js<br/>(16 ô / 59 mốc)"]

    BOARD["UIBoard.js<br/>(81 ô diffing, chạm tức thì & Hint)"]
    CTRL["UIControls.js<br/>(Numpad chạm tức thì, HUD & in A4)"]
    PROF["Profile.js<br/>(Hồ sơ & Thành tựu)"]

    STOR["Storage.js<br/>(10 khóa, RAM cache & JSON)"]
    SFX["Sound.js<br/>(11 SFX PC/Mobile & Rung)"]
    ZOD["Zodiac.js<br/>(Chủ đề theo mùa)"]

    APP -->|"Khởi tạo / tiếp tục ván"| GAME
    APP -->|"Chuyển tab & cập nhật"| PROF
    APP -->|"Áp dụng giao diện"| ZOD

    GAME -->|"Sinh đề & Gợi ý Kiểu 2"| ENG
    GAME -->|"Xét mốc khi thắng"| ACH
    GAME -->|"onUpdate"| BOARD
    GAME -->|"onUpdate / timer"| CTRL
    GAME -->|"Lưu ván & kỷ lục"| STOR
    GAME -->|"Phát hiệu ứng"| SFX

    ACH -->|"Cộng thưởng & đồng bộ R5"| STOR

    class APP,GAME,ENG,ACH core;
    class BOARD,CTRL,PROF ui;
    class STOR,SFX,ZOD svc;
```

---

## 3. Thứ tự nạp 14 module JavaScript & trách nhiệm

Các tệp được nạp tuần tự cuối thẻ `<body>` trong `index.html` nhằm bảo đảm mọi phụ thuộc luôn sẵn sàng trước khi `App` khởi chạy:

| Thứ tự | Module | Tệp nguồn | Vai trò chính |
|:---:|:---|:---|:---|
| 1 | `Storage` | `js/storage.js` | Lưu trữ `10` khóa `localStorage` (kèm bộ đệm RAM `settingsCache` chống đọc JSON lặp, bộ nhớ RAM dự phòng & cảnh báo), `13` phím tắt tùy chỉnh, `mobileVolume` (`low/medium/high`) & `hapticEnabled` trong cài đặt, mở khóa độ khó vĩnh viễn và sao lưu JSON `v3.0` gọn nhẹ có chữ ký toàn vẹn & kiểm tra nhất quán. |
| 2 | `Icons` | `js/icons.js` | Kho `101` biểu tượng vector `24x24` chuẩn hóa (`80` Lucide + `21` Tabler Icons) thích ứng `currentColor`. |
| 3 | `Zodiac` | `js/zodiac.js` | Quản lý bảng màu chủ đề theo mùa (gồm sắc độ tối hoàng hôn dịu mắt), phông nền chòm sao 3 lớp cho sảnh chế độ Tối, hào quang 4 nguyên tố SVG quanh bàn cờ 3D, đồng bộ `[data-zodiac]` và cập nhật tự động `<meta name="theme-color">` (`syncThemeColor()`). |
| 4 | `I18n` | `js/i18n.js` | Chuyển đổi song ngữ tức thì Việt - Anh (`413` khóa đối xứng) có hỗ trợ nội suy tham số. |
| 5 | `Achievements` | `js/achievements.js` | Hệ thống Thành tựu `16` ô / `59` mốc con (`168.250đ`), cô lập Thử thách ngày và cộng hưởng mở khóa độ khó. |
| 6 | `Sound` | `js/sound.js` | Bộ tổng hợp `11` hiệu ứng âm thanh Web Audio API định tuyến qua `DynamicsCompressorNode`, tự nhận diện hồ sơ loa điện thoại (`isMobileAudioProfile()`, `3` mức âm lượng `low/medium/high`, lớp hòa âm ấm không sóng răng cưa, tự khôi phục `AudioContext` khi quay lại tab) và phản hồi rung độc lập trên Android (`vibrate()`). |
| 7 | `SudokuEngine` | `js/sudoku-engine.js` | Kiến trúc tô-pô tổng quát `TopologyConfig` (`CLASSIC_TOPOLOGY`, `createTopology`, `TOPOLOGIES` registry), bộ giải `25` kỹ thuật thuần logic `K01 - K25`, chấm độ khó kép, sinh đề Lai Hybrid (`140` đề gốc kiểm định), Gợi ý Kiểu 2 từng bước có cắt tỉa nhân quả và chọn độ khó Daily động. |
| 8 | `Game` | `js/game.js` | Nguồn trạng thái ván đấu duy nhất: `5` độ khó, `variantId` (mặc định `'classic'`) tra cứu `TopologyConfig` cho xung đột / xóa ghi chú ô lân cận / hoàn thành nhóm, nợ `rawScore`, Combo `6` bậc, Hồi sinh, điều hướng từng bước gợi ý, tối ưu không ghi `localStorage` thừa khi chỉ chọn ô, kích hoạt phản hồi rung `Sound.vibrate()`, chống gian lận và chế độ ván chơi thử cô lập (`isTutorial`). |
| 9 | `UIBoard` | `js/ui-board.js` | Kết xuất `81` ô bàn cờ bằng kỹ thuật diffing gia tăng theo từng ô (`resetRenderCache()` tự đồng bộ khi khởi tạo, hoạt ảnh mở màn, tạm dừng, xung đột và in A4), đường biên khối động theo `topology.regionMap` (`.box-right` / `.box-bottom`), tô sáng ô lân cận qua `SudokuEngine.arePeers`, chọn ô cảm ứng tức thì qua `pointerdown` kèm chặn kích hoạt kép `click` (giữ nguyên chuột/phím PC), hỗ trợ `topology.renderHooks` và lớp phủ gợi ý từng bước. |
| 10 | `UIControls` | `js/ui-controls.js` | Thanh thông số, nhãn nợ dịu, Numpad giữ cố định vị trí có phản hồi cảm ứng tức thì qua `pointerdown` kèm chặn kích hoạt kép, `6` công cụ đồng bộ gợi nhớ phím tắt động cùng phản hồi rung nhẹ trên thiết bị hỗ trợ, nút **In bàn cờ** trên màn hình Tạm dừng và banner giải thích gợi ý `2` tầng cố định (`◀ 1 / N ▶`). |
| 11 | `Tutorial` | `js/tutorial.js` | Hướng dẫn tương tác khoét sáng `9` bước + ván chơi thử cô lập trên bàn cờ thật (song ngữ VI/EN), tự định vị thích ứng trên màn hình hẹp (`< 768px`) và tự ẩn gợi ý phím tắt trên thiết bị cảm ứng. |
| 12 | `Profile` | `js/profile.js` | Sảnh Hồ sơ thích ứng đa màn hình, `9` bậc danh hiệu, `5` tab độ khó, biểu đồ Donut và hộp thoại Thành tựu (`4` cột trên PC, `3` cột trên Điện thoại). |
| 13 | `Variants` | `js/variants.js` | Sảnh giới thiệu `4` biến thể Sudoku kèm hộp thoại tra cứu luật chơi. |
| 14 | `App` | `js/app.js` | Điều phối SPA `4` sảnh (`body[data-screen]`), lịch Thử thách ngày cùng `5` cúp tháng SVG, luồng in bàn cờ A4 (`App.printBoard()` cùng `beforeprint` / `afterprint`), xử lý chung nút **Bỏ cuộc** (thanh trên PC & màn hình Tạm dừng di động), hộp thoại hệ thống (gồm Cài đặt phím tắt `#modal-shortcuts`, mức âm lượng di động `3` cấp và công tắc phản hồi rung tự ẩn khi không hỗ trợ) và điều phối phím tắt toàn cục. |

---

## 4. Kiến trúc 8 tệp CSS & tài nguyên PWA

```mermaid
flowchart LR
    classDef base fill:#E0E7FF,stroke:#4F46E5,stroke-width:2px,color:#312E81;
    classDef screen fill:#E0F2FE,stroke:#0284C7,stroke-width:2px,color:#0369A1;
    classDef overlay fill:#F3E8FF,stroke:#9333EA,stroke-width:2px,color:#6B21A8;
    classDef adapt fill:#DCFCE7,stroke:#16A34A,stroke-width:2px,color:#15803D;

    MAIN["main.css<br/>Tokens Sáng/Tối & chủ đề"]
    SPLASH["splash.css<br/>Màn hình chào"]
    LOBBY["lobby.css<br/>Trang chủ, Biến thể, Dock"]
    DAILY["daily.css<br/>Lịch ngày & 5 cúp tháng"]
    GAME["gameplay.css<br/>Bàn cờ, Hint & Numpad"]
    PROF["profile.css<br/>Hồ sơ & 5 tab"]
    MOD["modals.css<br/>Hộp thoại, Khoét sáng, Thành tựu & Toast"]
    RESP["responsive.css<br/>Đa thiết bị (PC/Tablet/Mobile)<br/>& @media print giấy A4"]

    MAIN --> SPLASH
    MAIN --> LOBBY
    MAIN --> DAILY
    MAIN --> GAME
    MAIN --> PROF
    MAIN --> MOD
    SPLASH & LOBBY & DAILY & GAME & PROF & MOD --> RESP

    class MAIN base;
    class SPLASH,LOBBY,DAILY,GAME,PROF screen;
    class MOD overlay;
    class RESP adapt;
```

- **`css/main.css`:** Khai báo hệ biến màu `:root`, `[data-theme="dark"]`, các bảng màu chủ đề `[data-zodiac]` với sắc độ tối dịu mắt kèm `4` họa tiết khí quyển theo nguyên tố, lớp phông nền chòm sao toàn màn hình (hiển thị riêng trên `4` sảnh ở chế độ Tối, nền ván đấu luôn sạch tuyệt đối), token bàn cờ 3D Isometric (`--iso-*`), độ nổi bề mặt sứ (`Porcelain Elevation`) và phím bấm xúc giác.

- **6 tệp theo màn hình & lớp phủ (`splash`, `lobby`, `daily`, `gameplay`, `profile`, `modals`):** Cô lập bố cục theo từng khu vực trên màn hình desktop chuẩn (`1366x768`, `0` cuộn dọc ở Trang chủ và Hồ sơ).

- **`css/responsive.css` (nạp cuối cùng):** Đảm nhiệm toàn bộ tầng thích ứng đa thiết bị, tối ưu GPU `60 FPS` cho di động và in ấn: tinh chỉnh mật độ cho cửa sổ desktop không bật `F11` (`max-height: 700px`), bố cục Máy tính bảng (`<= 1099px` / `<= 920px`), bố cục Điện thoại (`<= 767px` & cảm ứng thô): bề mặt sứ phẳng thay cho lớp làm mờ nặng `backdrop-filter` và đổ bóng động, cô lập vẽ `contain: layout style paint` trên bàn cờ/ô, thanh tiêu đề `2` tầng đối xứng (đưa nút **Bỏ cuộc** vào cạnh **In bàn cờ** trong màn hình Tạm dừng trên di động, giữ nguyên **Bỏ cuộc** ở thanh trên cho PC), bàn cờ `96vw` tự co gọn qua `:has()` khi mở bảng Gợi ý, cụm công cụ `2` hàng (công tắc **Tia chớp** dạng viên thuốc tách riêng phía trên `5` nút công cụ phẳng), dãy phím số `1 - 9` rộng `96vw` giữ nguyên quy tắc ẩn `.completed`, lưới Thành tựu `3` cột, thanh điều hướng sát đáy màn hình, các hàng Cài đặt riêng cho di động (ẩn hoàn toàn trên PC), chế độ xoay ngang nhỏ (`max-height: 500px`), tối ưu cảm ứng (`pointer: coarse` ẩn phần phím tắt) và `@media print` in khổ A4 nền trắng tinh chỉ giữ các chữ số đề gốc.

- **`manifest.json` & `assets/icons/`:** Khai báo chuẩn W3C Web App Manifest (`display: "standalone"`) cùng bộ biểu tượng `icon.svg`, `icon-192.png`, `icon-512.png` (maskable safe zone) và `apple-touch-icon.png` (`180x180`). Không dùng Service Worker để bảo đảm mở trực tiếp tệp `index.html` qua `file://` hoạt động hoàn toàn độc lập.
