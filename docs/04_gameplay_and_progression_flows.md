# 04. Luồng thi đấu, Thành tựu & tiến trình dài hạn

Tài liệu này mô tả hai luồng tương tác thời gian thực quan trọng nhất trong phiên chơi: trình tự điền số / nợ điểm / hoàn tác và trình tự tổng kết chiến thắng kết nối Thành tựu cùng các chủ đề theo mùa.

---

## 1. Trình tự điền số, nợ điểm `rawScore` & hoàn tác

```mermaid
sequenceDiagram
    autonumber
    actor Player as Người chơi
    participant UI as UIBoard / UIControls
    participant Game as Game.js
    participant Storage as Storage.js
    participant Sound as Sound.js

    Player->>UI: Điền số n vào ô trống (r, c)
    UI->>Game: Game.placeNumber(n)

    alt Điền đúng (n == solution[i])
        Game->>Game: Tăng correctStreak (6 bậc x1.0..x2.5)
        Game->>Game: rawScore += round(Base * streakMult)
        Game->>Game: score = Math.max(0, rawScore)
        Game->>Storage: Xóa ghi chú liên đới nếu bật autoClearNotes
        Game->>Sound: playCorrect() / playDigitComplete() & vibrate()
    else Điền sai (n != solution[i])
        Game->>Game: mistakes += 1, correctStreak = 0
        Game->>Game: rawScore -= wrongPenalty (cho phép âm)
        Game->>Game: score = Math.max(0, rawScore)
        Game->>Sound: playError() & vibrate('error')
        opt mistakes >= 3
            Game->>Game: stopTimer(), isPaused = true & khóa thao tác
            Game-->>UI: onThreeMistakes(state) -> Mở #modal-revive
        end
    end

    Game->>Storage: saveGame(serializeState() gồm rawScore có dấu)
    Game-->>UI: onUpdate(state) -> Cập nhật điểm & nhãn Đang nợ (nếu âm)

    opt Hoàn tác ô đúng (Ctrl + Z)
        Player->>UI: Bấm Hoàn tác
        UI->>Game: Game.undo()
        Game->>Game: rawScore -= action.pointsEarned, correctStreak = 0 & khôi phục ghi chú lân cận
        Game-->>UI: onUpdate(state)
    end
```

- **Hoàn tác ghi chú lân cận & Bút chì nhanh (`A`):** Khi hoàn tác một nước điền đúng, hệ thống tự động khôi phục các ghi chú ứng viên từng bị `autoClearNotes` xóa ở toàn bộ các ô lân cận theo `TopologyConfig` (mặc định cùng hàng, cột và khối `3x3`, với điều kiện ô lân cận còn trống và không xung đột). Thao tác bật / tắt *Bút chì nhanh (`A`)* cũng ghi mốc hoàn tác gọn (tối đa `5` mốc) để tránh mất ghi chú thủ công mà vẫn giữ nguyên trần tốc độ `x1.50` cho toàn trận đấu.

- **Tối ưu hiệu năng `60 FPS` khi tương tác:** Thao tác chỉ chọn ô trên bàn cờ không ghi `localStorage` thừa; `UIBoard` áp dụng kết xuất diffing gia tăng theo từng ô và phản hồi chạm `pointerdown` tức thì, kết hợp bộ đệm RAM cài đặt trong `Storage` cùng phản hồi rung `Sound.vibrate()` độc lập với công tắc tắt âm trên Android.

- **Tự động tạm dừng & lưu an toàn khi chuyển tab:** Khi tab trình duyệt bị ẩn (`visibilitychange`), ván đấu thật đang chạy tự động tạm dừng đồng hồ và lưu ngay vào bộ nhớ cục bộ (giữ nguyên trạng thái tạm dừng khi người chơi quay lại). Các sự kiện rời trang (`beforeunload` / `pagehide`) chỉ thực hiện lưu tiến độ mà không hủy trạng thái trận đấu trong bộ nhớ RAM.

---

## 2. Trình tự tổng kết chiến thắng, Thành tựu & mở khóa độ khó

```mermaid
sequenceDiagram
    autonumber
    participant Game as Game.js
    participant Storage as Storage.js
    participant Ach as Achievements.js
    participant Zodiac as Zodiac.js
    participant App as App.js

    Game->>Storage: recordGameResult(diff, true, timer, mistakes, finalScore)
    Storage->>Storage: syncDifficultyUnlocks() (5k / 15k / 40k vĩnh viễn)
    Game->>Zodiac: recordWin(matchSummary)
    Game->>Ach: recordMatchWin(matchSummary)

    alt Ván Thử thách ngày (isDaily === true)
        Note over Ach: Chỉ xét ô 12 (Thử thách ngày), tách biệt khỏi 15 ô ván thường
    else Ván thường (Classic)
        Note over Ach: Xét đầy đủ các mốc thường & cộng thưởng vào bonusScore
    end

    Ach->>Storage: syncDifficultyUnlocks() (cộng hưởng mở khóa độ khó)
    Game-->>App: onGameOver('win', state, breakdown, zodiacResult, achResult)
    App-->>App: Hiện .achievement-popup góc dưới phải (tự gộp nếu >= 3 mốc)
    App-->>App: Hiện #modal-gameover -> mở hộp thoại vinh danh chủ đề (nếu vừa mở)
```

- **Cô lập Thử thách ngày:** Chiến thắng ở chế độ Thử thách ngày lưu kỷ lục vĩnh viễn trong `sudoku_daily`, nâng cấp cúp tháng và xét mở khóa ô Thành tựu số `12` mà không cộng dồn vào bộ đếm 15 ô của chế độ thường.

- **Cộng hưởng mở khóa độ khó:** Điểm thưởng Thành tựu cộng thẳng vào tổng Điểm Hồ Sơ vĩnh viễn; khi tổng điểm vượt ngưỡng `5.000 / 15.000 / 40.000đ`, độ khó `Khó` / `Chuyên gia` / `Huyền thoại` được mở khóa vĩnh viễn ngay lập tức.

- **Đồng bộ không gian chủ đề theo mùa:** Khi kích hoạt một chủ đề đã mở khóa (chọn tại *Cài đặt* hoặc *Hồ sơ*), toàn bộ hệ thống tự đồng bộ bảng màu Sáng / Tối dịu mắt, họa tiết khí quyển theo `4` nguyên tố, bàn cờ 3D Isometric nổi khối kèm hào quang nguyên tố SVG trên sảnh Trang chủ và phông nền chòm sao 3 lớp lấp lánh trên `4` sảnh khi bật chế độ Tối; khi vào bàn cờ thi đấu, phông nền luôn giữ sạch tuyệt đối ở cả hai chế độ Sáng và Tối để tập trung tối đa.
