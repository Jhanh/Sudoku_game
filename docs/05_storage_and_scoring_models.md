# 05. Mô hình dữ liệu & hệ thống tính điểm

Tài liệu này mô tả lược đồ `10` khóa lưu trữ trong `localStorage`, đường ống tính điểm có nợ `rawScore` và quy trình sao lưu / khôi phục tệp `.json`.

---

## 1. Lược đồ dữ liệu cốt lõi (`localStorage`)

Toàn bộ dữ liệu lưu trên `10` khóa độc lập (`sudoku_current_game`, `sudoku_profile`, `sudoku_stats`, `sudoku_daily`, `sudoku_zodiac_easter`, `sudoku_achievements`, `sudoku_gameplay_settings` bao gồm `13` phím tắt tùy chỉnh, `mobileVolume` (`low/medium/high`, mặc định `medium`) và `hapticEnabled` (mặc định `true`), `sudoku_sound_enabled`, `sudoku_language`, `sudoku_theme`). Riêng `Storage.getSettings()` duy trì bộ đệm RAM `settingsCache` (trả về bản sao nông an toàn và tự đồng bộ khi lưu/nhập/đặt lại) để loại bỏ thao tác đọc JSON lặp lại trên từng nước đi, kết hợp bộ nhớ RAM dự phòng và thông báo cảnh báo nhẹ một lần khi trình duyệt chặn hoặc đầy dung lượng `localStorage`.

```mermaid
erDiagram
    USER_PROFILE ||--|{ DIFFICULTY_STATS : tracks
    USER_PROFILE ||--o{ DAILY_RECORD : collects
    USER_PROFILE ||--|| ACHIEVEMENTS : earns
    USER_PROFILE ||--|| THEME_PROGRESS : unlocks
    SAVED_GAME ||--o{ UNDO_ACTION : contains

    USER_PROFILE {
        string name "Tên kỳ thủ"
        int totalPlayTime "Tổng thời gian chơi (giây)"
        string zodiac "Chủ đề đang chọn"
        bool zodiacAuto "Tự động theo tháng"
        string_array unlockedDifficulties "Độ khó mở vĩnh viễn"
        bool onboardingCompleted "Đã hoàn thành hướng dẫn"
    }

    DIFFICULTY_STATS {
        string difficulty "easy..legend"
        int played "Số trận đã chơi"
        int won "Số trận thắng"
        int perfectWins "Thắng 0 lỗi"
        int bestTime "Nhanh nhất (giây)"
        int bestScore "Điểm cao nhất"
        int totalScore "Điểm tích lũy"
    }

    DAILY_RECORD {
        string dateStr "YYYY-MM-DD"
        string result "win | lose"
        string difficulty "easy..expert"
        int score "Điểm cao nhất"
        int time "Nhanh nhất (giây)"
    }

    ACHIEVEMENTS {
        object unlocked "59 mốc con (1.1..16)"
        object counters "Bộ đếm ván thường"
        int bonusScore "Tổng thưởng (tối đa 168.250)"
        int spentBonusScore "Đã chi đổi gợi ý"
    }

    THEME_PROGRESS {
        string_array unlocked "Danh sách chủ đề đã mở"
        object seasonState "Tiến độ theo mùa"
        object dailyActivity "Nhật ký thắng (400 ngày)"
    }

    SAVED_GAME {
        string difficulty "easy..legend"
        string variantId "Biến thể tô-pô (mặc định classic)"
        int_array puzzle "81 ô đề gốc"
        int_array current "81 ô hiện tại"
        int_array solution "81 ô đáp án"
        int rawScore "Điểm có dấu (lưu nợ)"
        int mistakes "Số lỗi (0..3)"
        int hints "Gợi ý miễn phí còn lại"
        int correctStreak "Chuỗi đúng hiện tại"
        bool autoNotesUsed "Đã dùng Bút chì nhanh (trần x1.50)"
        bool isDaily "Cờ Thử thách ngày"
    }

    UNDO_ACTION {
        string type "value | note | erase | notes_batch"
        int row "Hàng 0..8"
        int col "Cột 0..8"
        bool error "Cờ lỗi sai không hoàn lại"
        int pointsEarned "Điểm trừ rawScore khi Undo"
        int_array clearedPeerCells "Ô lân cận khôi phục ghi chú khi Undo"
        string snapshot "Ảnh chụp bitmask Bút chì nhanh (tối đa 5 mốc)"
    }
```

---

## 2. Đường ống tính toán điểm số chung cuộc

$$\text{Subtotal} = \text{rawScore} + \text{PerfectBonus}$$

$$\text{FinalScore} = \text{round}\big(\max(0,\; \text{Subtotal}) \times \text{TimeMultiplier}\big)$$

```mermaid
flowchart TD
    classDef base fill:#E0F2FE,stroke:#0284C7,stroke-width:2px,color:#0369A1;
    classDef mult fill:#FEF3C7,stroke:#D97706,stroke-width:2px,color:#92400E;
    classDef penalty fill:#FEE2E2,stroke:#DC2626,stroke-width:2px,color:#991B1B;
    classDef total fill:#DCFCE7,stroke:#16A34A,stroke-width:2px,color:#15803D;

    P1["1. Điểm cơ bản mỗi ô đúng<br/>+10 / +20 / +40 / +65 / +100"]
    P2["2. Nhân Combo 6 bậc<br/>x1.0 -> x1.2 -> x1.5 -> x1.7 -> x2.0 -> x2.5"]
    P3["3. Khấu trừ trực tiếp vào rawScore (có dấu)<br/>Phạt sai, gợi ý miễn phí, hồi sinh & Undo ô đúng"]
    P4["4. Cộng thưởng 0 lỗi (nếu hoàn hảo)<br/>+100 / +200 / +300 / +500 / +700"]
    P5["5. Lấy sàn 0 & nhân hệ số tốc độ giảm mượt<br/>x2.00 -> x1.00 từng giây (Bút chì nhanh: trần x1.50)"]
    P6["Final Score -> Cộng vào Điểm Hồ Sơ vĩnh viễn<br/>(9 cấp bậc & mở khóa 5k / 15k / 40k)"]

    P1 --> P2 --> P3 --> P4 --> P5 --> P6

    class P1 base;
    class P2,P4,P5 mult;
    class P3 penalty;
    class P6 total;
```

### Bảng mốc hệ số tốc độ giảm mượt (`Linear Clamped Decay`)

Trong khoảng giữa `T_peak` và `T_base`, hệ số tốc độ giảm mượt tuyến tính từng giây từ `x2.00` về `x1.00` (làm tròn `2` chữ số thập phân). Nếu bật **Bút chì nhanh (`A`)** trong ván, hệ số tốc độ bị giới hạn ở trần **`x1.50`** cho toàn bộ ván đấu và không bị trừ điểm cuối ván.

| Độ khó | Đỉnh `x2.00` (`T_peak`) | Mốc giữa (`x1.50`) | Sàn `x1.00` (`T_base`) |
|:---|:---:|:---:|:---:|
| **Dễ** (`easy`) | `<= 00:55` | `01:35` | `>= 02:15` |
| **Trung bình** (`medium`) | `<= 02:00` | `03:30` | `>= 05:00` |
| **Khó** (`hard`) | `<= 03:45` | `06:37` | `>= 09:30` |
| **Chuyên gia** (`expert`) | `<= 07:00` | `12:15` | `>= 17:30` |
| **Huyền thoại** (`legend`) | `<= 13:30` | `23:15` | `>= 33:00` |

---

## 3. Sao lưu & khôi phục dữ liệu (JSON Backup `v3.0`)

```mermaid
flowchart LR
    classDef client fill:#E0F2FE,stroke:#0284C7,stroke-width:2px,color:#0369A1;
    classDef file fill:#FEF3C7,stroke:#D97706,stroke-width:2px,color:#92400E;
    classDef sys fill:#DCFCE7,stroke:#16A34A,stroke-width:2px,color:#15803D;

    EXP["Xuất dữ liệu"] --> PKG["Đóng gói gọn 10 khóa<br/>(mã hóa payload & ký checksum v3.0)"]
    PKG --> JSON["sudoku_backup_YYYY-MM-DD.json<br/>(5 trường: app, version, exportedAt,<br/>checksum, payload)"]
    JSON --> IMP["Nhập tệp<br/>(dọn sạch ván RAM hiện hành)"]
    IMP --> VAL["Xác thực chữ ký & tính nhất quán<br/>(chặn tệp sửa đổi, kiểm tra 81 ô,<br/>chỉ số thắng/chơi & bảo toàn Daily 'win')"]
    VAL --> SYNC["Đồng bộ tức thì toàn giao diện"]

    class EXP,IMP client;
    class JSON file;
    class PKG,VAL,SYNC sys;
```

- **Định dạng gọn & bảo vệ toàn vẹn (`v3.0`):** Tệp xuất gồm `5` trường (`app`, `version: "3.0"`, `exportedAt`, `checksum`, `payload`). Dữ liệu `10` khóa (kèm cấu hình `13` phím tắt tùy chỉnh, mức âm lượng di động `mobileVolume` và tùy chọn rung `hapticEnabled`) được nén thành chuỗi JSON `1` dòng, mã hóa bằng luồng XOR + Base64 chuẩn UTF-8 (che đáp án ván đang chơi dở và tối ưu dung lượng tệp) rồi ký bằng mã kiểm tra `checksum`.

- **Khôi phục an toàn & xác thực hai lớp:** Trước khi ghi đè dữ liệu, trò chơi giải phóng sạch ván đang mở trong RAM (`Game.destroy()`), xác thực nghiêm ngặt chữ ký `checksum` (từ chối tệp không hợp lệ hoặc bị chỉnh sửa) và chạy kiểm tra tính hợp lý dữ liệu (`won <= played`, `perfectWins <= won`, `currentStreak <= bestStreak <= won`, `spentBonusScore <= bonusScore`, cấu trúc lưới `81` ô hợp lệ, bảo toàn bản ghi Thử thách ngày đã thắng) trước khi đồng bộ giao diện.
