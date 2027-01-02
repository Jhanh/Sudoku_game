# 02. Vòng đời & máy trạng thái

Tài liệu này mô tả ba máy trạng thái chính của trò chơi: điều hướng SPA giữa các màn hình, chuyển đổi chế độ nhập liệu / gợi ý trong trận, và vòng đời giới hạn `3` mạng lỗi sai.

---

## 1. Điều hướng màn hình & 4 sảnh chính

```mermaid
flowchart TD
    classDef screen fill:#E0F2FE,stroke:#0284C7,stroke-width:2px,color:#0369A1;
    classDef tabNode fill:#E0E7FF,stroke:#4F46E5,stroke-width:2px,color:#312E81;
    classDef game fill:#FEF3C7,stroke:#D97706,stroke-width:2px,color:#92400E;
    classDef endNode fill:#DCFCE7,stroke:#16A34A,stroke-width:2px,color:#15803D;

    START(("Mở index.html")) --> SPLASH["Màn hình chào (Splash)"]
    SPLASH -->|"Khám phá ngay"| LOBBY["Sảnh chính (Lobby + Dock kính mờ)"]

    LOBBY --- T_HOME["Trang chủ<br/>5 thẻ độ khó ngang / Ván dở"]
    LOBBY --- T_DAILY["Thử thách ngày<br/>Lịch tháng & 5 cúp"]
    LOBBY --- T_VAR["Biến thể<br/>4 biến thể & luật chơi"]
    LOBBY --- T_PROF["Hồ sơ<br/>9 bậc, Thành tựu 4x4, 5 tab"]

    T_HOME -->|"Chọn độ khó đã mở"| GAME["Màn hình thi đấu (Gameplay)"]
    T_DAILY -->|"Chơi bài ngày"| GAME

    GAME -->|"Điền đủ 81 ô"| WIN["Tổng kết chiến thắng<br/>(Thành tựu & mở khóa mới)"]
    GAME -->|"Thua 3/3 hoặc bỏ cuộc"| LOSE["Kết thúc ván đấu"]

    WIN --> LOBBY
    LOSE --> LOBBY

    class SPLASH,LOBBY screen;
    class T_HOME,T_DAILY,T_VAR,T_PROF tabNode;
    class GAME game;
    class WIN,LOSE endNode;
```

- **Mở khóa độ khó vĩnh viễn:** `Dễ` và `Trung bình` mở sẵn; đạt `5.000đ` mở vĩnh viễn `Khó`, `15.000đ` mở `Chuyên gia` và `40.000đ` mở `Huyền thoại`.

- **Hộp thoại & hướng dẫn tương tác:** `Hướng dẫn tương tác khoét sáng 9 bước + ván chơi thử` (tự bật một lần cho người chơi mới hoặc mở lại từ nút `Cách chơi`, chạy ván thử cô lập hoàn toàn trên bàn cờ thật mà không ảnh hưởng ván đang chơi dở hay thống kê), cùng `Cài đặt & Sao lưu JSON` (tích hợp thêm tùy chọn `Mức âm lượng` `3` cấp và `Phản hồi rung` Android trên thiết bị di động, giữ nguyên Cài đặt gọn nhẹ trên PC), `Tùy chỉnh phím tắt (13 thao tác)`, `Thành tựu` (`4` cột trên PC / `3` cột trên Điện thoại), `Luật chơi (1 nút)` và `Bộ chọn chủ đề` mở trực tiếp trên sảnh tương ứng mà không làm mất trạng thái tab. Hộp thoại tổng kết trận đấu (`#modal-gameover`) giữ thiết kế tối giản, hiển thị điểm chung cuộc đi kèm thời gian hoàn thành (`MM:SS`).

---

## 2. Trạng thái chế độ nhập liệu, Gợi ý Kiểu 2 & chống gian lận

```mermaid
flowchart LR
    classDef normal fill:#E0F2FE,stroke:#0284C7,stroke-width:2px,color:#0369A1;
    classDef fast fill:#FEF3C7,stroke:#D97706,stroke-width:2px,color:#92400E;
    classDef hint fill:#F3E8FF,stroke:#9333EA,stroke-width:2px,color:#6B21A8;

    NORMAL["Chế độ thường<br/>Chọn ô -> điền số 1 - 9<br/>Đủ 9/9 ẩn phím, giữ vị trí"]
    FAST["Chế độ Tia chớp (F)<br/>Khóa số -> nhấp điền liên tiếp<br/>Đủ 9/9 tự nhả khóa"]
    HINT["Gợi ý Kiểu 2 (H)<br/>Trình chiếu từng bước (1 / N)<br/>Chuyển bước bằng [ / ], đóng bằng Esc"]

    NORMAL <-->|"Phím F"| FAST
    NORMAL <-->|"Phím H"| HINT
    FAST <-->|"Phím H"| HINT

    class NORMAL normal;
    class FAST fast;
    class HINT hint;
```

- **Phím tắt tùy chỉnh & điều khiển Gợi ý không xung đột:** Người chơi có thể tùy chỉnh `13` phím tắt di chuyển và công cụ trong **Cài đặt -> Phím tắt** (tự chống trùng phím, tự đồng bộ tooltip nút công cụ, giữ nguyên mặc định `↑↓←→`, `N`, `A`, `F`, `H`, `Backspace`, `Ctrl+Z`, `Space`, `[`, `]`, và bảo vệ các phím `1 - 9`, `Esc`). Khi lớp phủ Gợi ý đang mở, các hiệu ứng tô sáng ô chọn / cùng số (kể cả từ chế độ *Tia chớp (`F`)*) tạm ẩn để mẫu hình gợi ý hiển thị rõ nét; phím di chuyển vẫn điều hướng bàn cờ `9x9`, trong khi phím chuyển bước gợi ý (`[` / `]`) đi lùi / tiến bước và `Esc` đóng lớp phủ (vẫn tôn trọng khóa cứng `#modal-revive` ở mốc `3/3` lỗi).

- **Bảo vệ vị trí Numpad & cảm ứng tức thì (`3x3` PC / `1x9` Mobile):** Khi một chữ số xuất hiện đủ `9/9` lần, phím tương ứng ẩn bằng `visibility: hidden; pointer-events: none; opacity: 0;` để giữ nguyên cấu trúc lưới vật lý cho trí nhớ cơ bắp. Trên thiết bị cảm ứng, chạm chọn ô và bấm phím số phản hồi tức thì ngay tại `pointerdown` kèm cơ chế chặn kích hoạt kép `click` (kể cả khi giữ ngón tay lâu), còn trên điện thoại bàn cờ `96vw` tự co gọn khi mở bảng Gợi ý để giữ trọn không gian quan sát.

- **Bảo vệ công bằng (`Erase` & `Undo`):** `Erase` (`Backspace`) không bao giờ xóa ô đề bài hoặc ô đã điền đúng. `Undo` (`Ctrl + Z`) không hoàn lại số lỗi sai hay tiền phạt lỗi; hoàn tác một ô đúng trừ thẳng điểm đã nhận vào `rawScore`, đặt lại `correctStreak = 0` và khôi phục lại các ghi chú lân cận đã bị `autoClearNotes` xóa trên những ô trống hợp lệ. Thao tác bật / tắt *Bút chì nhanh (`A`)* cũng lưu ảnh chụp ghi chú gọn (tối đa `5` mốc) để hoàn tác an toàn mà vẫn giữ nguyên trần tốc độ `x1.50` đã kích hoạt.

- **Tự động tạm dừng, bố cục màn hình Tạm dừng & in bàn cờ A4:** Khi người chơi chuyển tab hoặc ẩn cửa sổ trình duyệt (`visibilitychange`), ván đấu đang diễn ra tự động tạm dừng đồng hồ và lưu tiến độ (giữ nguyên trạng thái tạm dừng khi quay lại). Trên điện thoại, nút **Bỏ cuộc** được đặt gọn ngay cạnh nút **In bàn cờ** bên trong màn hình Tạm dừng để thanh tiêu đề `2` tầng luôn thoáng và tránh bấm nhầm, trong khi PC giữ nút **Bỏ cuộc** ngay thanh tiêu đề phía trên. Khi nhấn `Ctrl + P` hoặc nút **In bàn cờ** trong màn hình Tạm dừng, hook `beforeprint` / `afterprint` tự điền tiêu đề đề bài vào `#print-meta`, tạm kết xuất duy nhất các ô đề gốc (`.cell.given`) nếu đang che bảng khi tạm dừng rồi khôi phục nguyên trạng ngay sau khi in - bảo đảm trang A4 nền trắng tinh không lẫn ghi chú, tô sáng gợi ý hay màu nền tối. Khi rời hoặc tải lại trang (`beforeunload` / `pagehide`), hệ thống chỉ lưu tiến độ ván đấu mà không hủy trạng thái đang giữ trong bộ nhớ RAM.

---

## 3. Vòng đời 3 mạng lỗi sai & Hồi sinh không ghi nợ

```mermaid
flowchart TD
    classDef safe fill:#DCFCE7,stroke:#16A34A,stroke-width:2px,color:#15803D;
    classDef warn fill:#FEF9C3,stroke:#CA8A04,stroke-width:2px,color:#854D0E;
    classDef alert fill:#FEE2E2,stroke:#DC2626,stroke-width:2px,color:#991B1B;
    classDef modal fill:#F3E8FF,stroke:#9333EA,stroke-width:2px,color:#6B21A8;
    classDef finish fill:#1E293B,stroke:#0F172A,stroke-width:2px,color:#F8FAFC;

    M0["0/3 lỗi - Đủ điều kiện thưởng 0 lỗi"]
    M1["1/3 lỗi - Trừ phạt vào rawScore<br/>(hiện Đang nợ nếu rawScore < 0)"]
    M2["2/3 lỗi - Cảnh báo cam & reset combo"]
    M3["3/3 lỗi - Dừng đồng hồ & khóa cứng bàn cờ"]
    REVIVE["Hộp thoại Hồi sinh (#modal-revive)<br/>Chặn đóng bằng nền tối, Escape, Space"]
    OVER["Thất bại - Kết thúc ván đấu"]

    M0 --> M1 --> M2 --> M3 --> REVIVE
    REVIVE -->|"rawScore >= chi phí: trừ điểm,<br/>giảm lỗi 3/3 -> 2/3 & xóa ô sai thứ 3"| M2
    REVIVE -->|"Đang nợ / không đủ điểm / Bỏ cuộc"| OVER

    class M0 safe;
    class M1,M2 warn;
    class M3 alert;
    class REVIVE modal;
    class OVER finish;
```

### Bảng chi phí & giới hạn theo 5 độ khó

| Độ khó | Phạt mỗi lỗi sai | Hồi sinh lần $k$ (điểm trận thật) | Đổi thêm gợi ý lần $k$ (Điểm Hồ Sơ) | Trần tốc độ Bút chì nhanh |
|:---|:---:|:---:|:---:|:---:|
| **Dễ** | `-5đ` | $k \times 50\text{đ}$ | $50 \times 2^{k-1}\text{đ}$ | `x1.50` |
| **Trung bình** | `-7đ` | $k \times 100\text{đ}$ | $100 \times 2^{k-1}\text{đ}$ | `x1.50` |
| **Khó** | `-10đ` | $k \times 150\text{đ}$ | $150 \times 2^{k-1}\text{đ}$ | `x1.50` |
| **Chuyên gia** | `-15đ` | $k \times 250\text{đ}$ | $250 \times 2^{k-1}\text{đ}$ | `x1.50` |
| **Huyền thoại** | `-25đ` | $k \times 400\text{đ}$ | $400 \times 2^{k-1}\text{đ}$ | `x1.50` |

- **Bút chì nhanh (`A`):** Không trừ điểm cuối ván; nếu được bật trong ván, hệ số tốc độ tối đa sẽ bị giới hạn ở trần `x1.50` cho toàn bộ trận đấu.
