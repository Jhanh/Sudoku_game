# 🏛️ Sơ đồ 01: Kiến trúc phân tầng 13 module (Component architecture)

Tài liệu này mô tả kiến trúc 3 tầng (**3-Tier Architecture**) của trò chơi Sudoku Web, danh sách **13 module JavaScript** theo chuẩn **Module Pattern (IIFE)** cùng hệ thống **7 tệp CSS** định hình phong cách thị giác *Serene Sky & Tactile Porcelain* và hệ chủ đề **12 cung hoàng đạo**.

---

## 🏗️ 1. Sơ đồ phân tầng tổng thể

```mermaid
flowchart TD
    classDef presLayer fill:#E0F2FE,stroke:#0284C7,stroke-width:2px,color:#0369A1;
    classDef logicLayer fill:#FEF3C7,stroke:#D97706,stroke-width:2px,color:#92400E;
    classDef infraLayer fill:#DCFCE7,stroke:#16A34A,stroke-width:2px,color:#15803D;

    subgraph L1 ["🖥️ Tầng trình diễn (Presentation Layer - 7 tệp CSS & các module UI)"]
        direction TB
        subgraph L1_Lobbies ["4 sảnh điều hướng chính trên thanh Dock"]
            TAB_HOME["Sảnh Trang chủ<br/>(Bàn cờ 3D Isometric, chơi nhanh/ván dở & Whisper Hint)"]
            TAB_DAILY["Sảnh Thử thách ngày<br/>(Lịch tháng, 5 cúp tiến hóa & 4 dấu ấn mùa)"]
            TAB_VAR["Variants.js - Sảnh Biến thể<br/>(4 thẻ biến thể & tra cứu luật chơi)"]
            TAB_PROF["Profile.js - Sảnh Hồ sơ<br/>(Thẻ cung hoàng đạo ẩn/mở, 9 bậc danh hiệu & kỷ lục)"]
        end
        subgraph L1_Gameplay ["Giao diện thi đấu trực tiếp"]
            UI_BOARD["UIBoard.js<br/>- Render 81 ô bàn cờ sứ có bộ nhớ đệm DOM<br/>- Tô sáng hàng/cột/khối, cùng số & ứng viên<br/>- Cảnh báo xung đột ghi chú 1.2s & sóng mở màn"]
            UI_CTRL["UIControls.js<br/>- Bàn phím số 3x3 xúc giác giữ cố định vị trí<br/>- Đồng hồ, điểm số, bộ đếm lỗi 0/3 & huy hiệu combo<br/>- 6 nút công cụ 3x2 & banner giải thích gợi ý"]
        end
        subgraph L1_Modals ["Hộp thoại chức năng"]
            MOD_TUT["Tutorial.js<br/>(Hướng dẫn 3 bước trực quan)"]
            MOD_SYS["Cài đặt, 12 cung hoàng đạo (#modal-zodiac),<br/>Vinh danh mở khóa Style A, Hồi sinh, Đổi gợi ý & Kết quả"]
        end
    end
    class L1,TAB_HOME,TAB_DAILY,TAB_VAR,TAB_PROF,UI_BOARD,UI_CTRL,MOD_TUT,MOD_SYS presLayer;

    subgraph L2 ["⚙️ Tầng điều phối, logic & thuật toán (Business Logic Layer)"]
        direction TB
        APP_CORE["App.js (Router & Orchestrator)<br/>- Điều hướng màn hình Splash / 4 tab Lobby / Gameplay<br/>- Đồng bộ [data-zodiac], Whisper Hint & vinh danh Style A<br/>- Khóa bảo vệ an toàn các hộp thoại Hồi sinh, Đổi gợi ý & Kết quả"]
        GAME_CORE["Game.js (Single Source of Truth)<br/>- Quản lý 81 ô, điểm số, chuỗi combo, hoàn tác & cờ matchSummary<br/>- Chế độ Tia chớp, Ghi chú, Bút chì nhanh & bảo vệ ô đúng khi Xóa<br/>- Giới hạn 3 mạng lỗi, Hồi sinh bù điểm & Đổi gợi ý cấp số nhân"]
        ENGINE["SudokuEngine.js (Algorithms)<br/>- Sinh đề duy nhất 1 nghiệm có chấm độ khó logic 3 cấp<br/>- Sinh đề theo hạt giống ngày bằng Mulberry32 PRNG<br/>- Phân tích Gợi ý thông minh & quét ứng viên bằng bitmask"]
    end
    class L2,APP_CORE,GAME_CORE,ENGINE logicLayer;

    subgraph L3 ["💾 Tầng dịch vụ nền & hạ tầng (Infrastructure & Services Layer)"]
        direction TB
        STORAGE["Storage.js<br/>- Quản trị 9 khóa LocalStorage kèm bộ nhớ dự phòng<br/>- Lưu ván dở, sudoku_zodiac_easter, điểm Hồ sơ & lịch sử ngày<br/>- Xuất / nhập tệp sao lưu JSON chuẩn File System Access API"]
        SOUND["Sound.js<br/>- Tổng hợp âm thanh thời gian thực Web Audio API<br/>- 10 hiệu ứng SFX không dùng tệp âm thanh ngoài"]
        I18N["I18n.js<br/>- Bản địa hóa song ngữ tức thì (Tiếng Việt / English)<br/>- Tự động đồng bộ nhãn DOM & các thành phần động"]
        ICONS["Icons.js<br/>- Động cơ biểu tượng vector chuẩn Lucide 24x24<br/>- Tự động thích ứng màu sắc theo chủ đề Sáng / Tối"]
        ZODIAC["Zodiac.js<br/>- Hệ thống Easter Egg 12 cung hoàng đạo (mặc định 0/12)<br/>- Thời gian Offline-First new Date(), Whisper Hint & chòm sao SVG"]
    end
    class L3,STORAGE,SOUND,I18N,ICONS,ZODIAC infraLayer;

    APP_CORE ==>|"Khởi tạo ván thường hoặc ván ngày"| GAME_CORE
    GAME_CORE ==>|"Gọi thuật toán sinh đề & gợi ý"| ENGINE
    GAME_CORE ==>|"Đồng bộ trạng thái ván đấu"| UI_BOARD
    GAME_CORE ==>|"Cập nhật bảng điều khiển & đồng hồ"| UI_CTRL
    GAME_CORE ==>|"Lưu tiến trình, thành tích & cúp ngày"| STORAGE
    GAME_CORE ==>|"Phát hiệu ứng âm thanh tương tác"| SOUND
    APP_CORE ==>|"Chuyển đổi ngôn ngữ phản ứng"| I18N
    APP_CORE ==>|"Kết xuất biểu tượng SVG sắc nét"| ICONS
    APP_CORE ==>|"Áp dụng chủ đề [data-zodiac] cho 4 sảnh"| ZODIAC
```

---

## 📋 2. Trách nhiệm chi tiết của 13 module JavaScript

| STT | Module | Tệp nguồn | Trách nhiệm cốt lõi | API công khai tiêu biểu |
|:---:|:---|:---|:---|:---|
| 1 | **Icons** | `js/icons.js` | Quản lý tập trung `79` biểu tượng SVG chuẩn Lucide 24x24 (bao gồm `palette`, `check`, `lock`, `circle-pause`), xuất duy nhất một thuộc tính `stroke` sạch và tự động thích ứng `currentColor` theo giao diện Sáng / Tối. | `get(name, opts)`, `has(name)`, `list()` |
| 2 | **Zodiac** | `js/zodiac.js` | Quản lý hệ thống Easter Egg 12 cung hoàng đạo (mặc định `UNLOCK_ALL = false`, khởi đầu `0/12` với chủ đề Serene Sky), áp dụng `[data-zodiac]`, dùng đồng hồ thiết bị Offline-First `new Date()` qua `getNow()`, tạo dữ liệu Lời thì thầm Hào quang thức tỉnh, ghi nhận tiến trình thắng/thua theo mùa và kết xuất chòm sao / huy hiệu SVG. | `getAll()`, `getDefault()`, `getById(id)`, `getNow()`, `isUnlocked(id)`, `hasAnyUnlocked()`, `getUnlockedCount()`, `getSeasonKey()`, `getZodiacForDate()`, `getActiveId()`, `applyTheme()`, `getWhisperData()`, `recordWin()`, `recordLossOrAbandon()`, `renderConstellationSVG()`, `renderAvatarSVG()` |
| 3 | **SudokuEngine** | `js/sudoku-engine.js` | Sinh bàn cờ duy nhất 1 nghiệm qua bộ đếm MRV `countSolutions()` và đường ống `_generateWithRng()`, phân loại độ khó 3 cấp gồm *Pointing Pairs* & *Box-Line Reduction (Claiming)* (mức Khó bắt buộc cấp 3), sinh đề cố định theo ngày (Mulberry32 PRNG) và phân tích Gợi ý thông minh. | `generate()`, `generateFromSeed()`, `getDailyDifficulty()`, `getSmartHint()`, `getAllValidCandidates()` |
| 4 | **Game** | `js/game.js` | Trung tâm trạng thái duy nhất của ván đấu: kiểm tra nước đi, bảo vệ ô đúng khi Xóa & ô đã gợi ý khi Hoàn tác, tính điểm combo (có `revivePenalties`), quản lý Tia chớp, Bút chì nhanh, 3 mạng lỗi (tự kích hoạt lại `#modal-revive` khi tải lại trang ở `3/3`), Hồi sinh, Đổi gợi ý và theo dõi cờ ván (`matchId`, `notesPlaced`, `undoUsed`, `firstMoveMade`, `fastFillAlwaysOn`) gửi `matchSummary` sang `Zodiac`. | `start()`, `startFromPuzzle()`, `resume()`, `selectCell()`, `placeNumber()`, `erase()`, `undo()`, `useHint()`, `buyExtraHint()`, `revive()` |
| 5 | **Storage** | `js/storage.js` | Lưu trữ bền vững trên 9 khóa `localStorage` (gồm `sudoku_zodiac_easter`, có fallback bộ nhớ RAM), lưu `zodiac` và `zodiacAuto` trong `sudoku_profile`, quản lý điểm Hồ sơ vĩnh viễn, tổng kết cúp tháng động (28-31 ngày) và sao lưu / khôi phục JSON xác thực nguyên tử bảo vệ bản ghi ngày `'win'`. | `saveGame()`, `loadGame()`, `getProfile()`, `getZodiac()`, `setZodiac()`, `isZodiacAuto()`, `setZodiacAuto()`, `getZodiacEaster()`, `saveZodiacEaster()`, `resetZodiacEaster()`, `getStats()`, `getTotalPermanentScore()`, `saveDailyResult()`, `getDailyMonthSummary()`, `exportData()`, `importData()` |
| 6 | **Sound** | `js/sound.js` | Bộ tổng hợp sóng âm thời gian thực bằng Web Audio API với bảng tần số chuẩn âm nhạc và khởi tạo an toàn `try/catch`, cung cấp 10 hiệu ứng âm thanh không tốn dung lượng tải. | `playTap()`, `playCorrect()`, `playDigitComplete()`, `playError()`, `playErase()`, `playHint()`, `playDanger()`, `playWin()`, `playGameOver()`, `syncWithStorage()` |
| 7 | **I18n** | `js/i18n.js` | Động cơ đa ngôn ngữ song ngữ Việt - Anh (`356` khóa đối xứng `vi`/`en`), quét thuộc tính `data-i18n*` và kích hoạt làm mới tức thì toàn bộ sảnh chơi, hộp thoại hướng dẫn cùng hộp thoại cung hoàng đạo khi đổi ngôn ngữ. | `init()`, `t(key, params)`, `getLanguage()`, `setLanguage(lang)` |
| 8 | **UIBoard** | `js/ui-board.js` | Quản lý 81 ô DOM đã lưu đệm, phân cấp nét chữ số đề (600) và số điền (500), tô sáng vùng liên đới, ứng viên trùng, nhấp nháy xung đột ghi chú và sóng mở màn. | `init()`, `render(state)`, `playIntroAnimation(state)`, `destroy()` |
| 9 | **UIControls** | `js/ui-controls.js` | Vận hành bàn phím số 3x3 (ẩn phím hoàn thành nhưng giữ nguyên vị trí vật lý), đồng hồ nhịp 1 giây kèm icon Lucide `circle-pause` cố định chiều rộng, bộ đếm lỗi `0/3`, huy hiệu combo và 6 nút công cụ. | `init()`, `update(state)`, `updateTimer(state)` |
| 10 | **Profile** | `js/profile.js` | Kết xuất bảng điều khiển Hồ sơ PC 1 màn hình: thẻ kỳ thủ theo cung hoàng đạo (ẩn bộ chọn cung & khóa bấm avatar khi `0/12`), hộp thoại `#modal-zodiac` (hiển thị thẻ mở khóa, thẻ khóa `???` với icon `lock` và huy hiệu `Đã mở khóa {count}/12`), 9 bậc danh hiệu đọc trực tiếp `Storage.getTotalPermanentScore()`, biểu đồ tròn và 2 nhóm thẻ thông số. | `render()`, `bindEvents()`, `setDifficulty(diff)`, `openZodiacModal()`, `renderZodiacPicker()` |
| 11 | **Tutorial** | `js/tutorial.js` | Hiển thị cẩm nang hướng dẫn trực quan 3 bước tĩnh song ngữ VI/EN (Quy tắc cơ bản, chế độ Tia chớp `F` và Bút chì nhanh `A`), 100% Lucide SVG và CSS thích ứng Sáng / Tối / `[data-zodiac]`. | `show()`, `hide()`, `bindEvents()`, `updateLanguage()` |
| 12 | **Variants** | `js/variants.js` | Hiển thị lưới 2x2 giới thiệu 4 biến thể Sudoku (Killer, Đường chéo, Samurai, Jigsaw) với màu nhận diện riêng và hộp thoại xem luật chơi. | `init()` |
| 13 | **App** | `js/app.js` | Nhạc trưởng điều phối toàn cục: chuyển đổi màn hình và 4 tab sảnh, khởi tạo đề Thử thách ngày bất đồng bộ kèm chống tranh chấp, hiển thị Lời thì thầm Hào quang thức tỉnh trên Sảnh Trang chủ (`_renderHomeWhisper`), điều phối hộp thoại vinh danh Style A `#modal-zodiac-unlock` sau khi đóng `#modal-gameover`, kích hoạt `Zodiac.applyTheme()` / `refreshZodiacUI()`, dựng lịch Thử thách ngày cùng 5 cúp tháng SVG, quản lý `showInfoModal` / `confirm`, toast và khóa bảo vệ phím tắt / hộp thoại. | `init()`, `confirm()`, `showInfoModal()`, `showZodiacUnlockModal()`, `refreshZodiacUI()`, `onZodiacStreakReset()`, `toast()`, `handleUndo()`, `handleToggleAutoNotes()`, `onLanguageChange()` |

---

## 🎨 3. Kiến trúc 7 tệp định dạng giao diện CSS

Hệ thống giao diện được module hóa thành 7 tệp CSS độc lập trong thư mục `css/`:

| Tệp CSS | Phạm vi định dạng chính |
|:---|:---|
| `css/main.css` | Biến thiết kế `:root`, `[data-theme="dark"]`, 12 bộ biến `[data-zodiac]` Sáng và Tối đồng bộ toàn bộ 4 sảnh (kèm phân tách `--cell-user` an toàn cho `aries` và `scorpio`), hoạt ảnh `@keyframes fadeIn` dùng chung, độ nổi sứ (`--surface-porcelain`), nút bấm xúc giác và thông báo màn hình PC. |
| `css/splash.css` | Màn hình chào mừng toàn khung hình với chữ số bay lơ lửng và biểu tượng lưới 3x3 chuyển động nhịp nhàng. |
| `css/lobby.css` | Sảnh Trang chủ (bàn cờ 3D Isometric, 3 thẻ chơi nhanh, thẻ tiếp tục ván dở gọn 350px, dải Lời thì thầm & thanh tiến độ 2px), lưới 2x2 sảnh Biến thể và thanh Dock kính mờ đáy màn hình đồng bộ theo chủ đề đang chọn. |
| `css/daily.css` | Bố cục ngang 2 cột của sảnh Thử thách ngày, sân khấu trưng bày 5 hình thái cúp tháng hòa sắc cùng chủ đề cung hoàng đạo, thanh 4 mốc thưởng và lưới lịch đồng xu sao vàng vừa khít 6 hàng tuần. |
| `css/gameplay.css` | Khung bàn cờ sứ 9x9, hệ màu tô sáng công thái học thích ứng `[data-zodiac]`, bàn phím Numpad 3x3 và 6 nút công cụ dập nổi 3D như phím cơ sứ, huy hiệu nảy combo và banner gợi ý. |
| `css/profile.css` | Bố cục Dashboard 2 cột vừa trọn 1 màn hình PC, thẻ kỳ thủ theo cung hoàng đạo (dải màu riêng, chòm sao SVG, huy hiệu avatar sứ tương phản cao cùng trạng thái khóa `.zodiac-locked-avatar` khi `0/12`, nhãn cung), huy hiệu cấp bậc ánh kim và 2 thẻ nhóm thống kê. |
| `css/modals.css` | Toàn bộ hộp thoại phủ kính mờ, hộp thoại chọn 12 cung hoàng đạo (`#modal-zodiac` lưới 4 cột với thẻ khóa `.zodiac-card-locked` hiển thị `???`, công tắc tự động theo tháng), hộp thoại vinh danh mở khóa Style A (`#modal-zodiac-unlock`), chế độ xem thông tin một nút bấm (`.modal-box.info-mode`), thanh gạt cài đặt và thông báo nổi Toast. |
