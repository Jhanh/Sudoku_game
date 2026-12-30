# 03. Thuật toán 25 kỹ thuật, TopologyConfig, sinh đề Hybrid & Gợi ý Kiểu 2

Tài liệu này mô tả lõi thuật toán bên trong `js/sudoku-engine.js`: hệ thống `25` kỹ thuật giải thuần logic lũy tiến (`K01 - K25`), cơ chế chấm độ khó kép đa tiêu chí, chiến lược sinh đề Lai Hybrid đạt tốc độ `< 2ms` ở mức cao nhất, cơ chế Gợi ý Kiểu 2 trình chiếu từng bước có cắt tỉa nhân quả và kiến trúc tô-pô tổng quát `TopologyConfig`.

---

## 1. Phân tầng 25 kỹ thuật Sudoku (`K01 - K25`) & chấm độ khó kép

Mỗi độ khó cao hơn bao hàm trọn vẹn các kỹ thuật của mọi tầng thấp hơn và phải vượt qua cơ chế **chấm độ khó kép** gồm `4` điều kiện đồng thời: duy nhất `1` nghiệm, giải `100%` bằng tư duy logic thuần túy `K01 - K25` (không đoán mò), đạt ngưỡng tổng độ phức tạp tích lũy và thỏa mật độ nút thắt cùng độ sâu bàn cờ (không chấp nhận đề chỉ vướng `1` bước đơn lẻ ở cuối ván).

| Tầng | Độ khó | Số ô cho trước | Kỹ thuật đặc trưng | Điều kiện nút thắt đặc trưng |
|:---:|:---|:---:|:---|:---|
| **Tầng 1** | **Dễ** (`easy`) | `38 - 44` | `K01` Full House, `K02` Naked Single, `K03` Hidden Single | Thuần Singles trực tiếp |
| **Tầng 2** | **Trung bình** (`medium`) | `31 - 36` | `K04` Pointing Pair/Triple, `K05` Box-Line Reduction, `K06` Naked Pair, `K07` Hidden Pair | Tối thiểu `2` bước `T2` |
| **Tầng 3** | **Khó** (`hard`) | `26 - 30` | `K08` Naked Triple, `K09` Hidden Triple, `K10` Naked/Hidden Quad, `K11` X-Wing, `K12` Skyscraper, `K13` 2-String Kite, `K14` BUG+1 | Tối thiểu `2` bước `T3` (hoặc `1` bước `T3` + `>= 4` bước `T2`) |
| **Tầng 4** | **Chuyên gia** (`expert`) | `23 - 26` | `K15` Empty Rectangle, `K16` Finned/Sashimi X-Wing, `K17` W-Wing, `K18` XY-Wing, `K19` XYZ-Wing, `K20` Unique Rectangle (Types 1 - 4), `K21` Swordfish | Tối thiểu `2` bước `T4` và còn `>= 32` ô trống tại nút thắt `T4` đầu tiên |
| **Tầng 5** | **Huyền thoại** (`legend`) | `20 - 24` | `K22` X-Chain / Simple Coloring, `K23` XY-Chain, `K24` 3D Medusa, `K25` ALS-XZ | Tối thiểu `2` bước `T5` (hoặc `1` bước `T5` + `>= 3` bước `T4`) và còn `>= 38` ô trống tại nút thắt `T4/T5` đầu tiên |

---

## 2. Đường ống sinh đề Lai Hybrid & Thử thách ngày động

```mermaid
flowchart TD
    classDef start fill:#E0F2FE,stroke:#0284C7,stroke-width:2px,color:#0369A1;
    classDef proc fill:#FEF3C7,stroke:#D97706,stroke-width:2px,color:#92400E;
    classDef done fill:#DCFCE7,stroke:#16A34A,stroke-width:2px,color:#15803D;

    LOW["Dễ / Trung bình / Khó<br/>(Tầng 1 - 3)"]
    HIGH["Chuyên gia / Huyền thoại<br/>(Tầng 4 - 5)"]
    DAILY["Thử thách ngày<br/>(Mulberry32 PRNG + độ khó động<br/>tối đa tới Chuyên gia)"]

    LIVE["Sinh trực tiếp ngẫu nhiên<br/>+ kiểm định duy nhất nghiệm MRV<br/>+ chấm độ khó kép qua solveLogical()<br/>(Khó: ngân sách ~80ms + 20 đề dự phòng đẳng cấu)"]
    HYBRID["Chọn từ kho 120 đề cấp cao đã kiểm định<br/>(60 Chuyên gia, 60 Huyền thoại)<br/>+ 6 phép biến đổi đẳng cấu (< 2ms)<br/>+ giải nhanh MRV bitmask"]

    OUT["Đề Sudoku chuẩn<br/>duy nhất 1 nghiệm hợp lệ"]

    LOW --> LIVE --> OUT
    HIGH --> HYBRID --> OUT
    DAILY -->|"Dễ / TB / Khó"| LIVE
    DAILY -->|"Chuyên gia"| HYBRID

    class LOW,HIGH,DAILY start;
    class LIVE,HYBRID proc;
    class OUT done;
```

- **Kho 140 đề gốc chuẩn hóa & 6 phép biến đổi đẳng cấu:** Gồm `20` đề dự phòng `Khó`, `60` đề `Chuyên gia` và `60` đề `Huyền thoại` hoàn toàn độc lập chuẩn hóa. Mỗi lượt sinh áp dụng `6` phép biến đổi đẳng cấu (hoán vị `9` chữ số, hoán vị `3` dải hàng, hoán vị `3` dải cột, hoán vị hàng trong từng dải, hoán vị cột trong từng dải và phép đối xứng ma trận dihedral) - tạo hàng tỷ biến thể độc lập mà vẫn bảo toàn nguyên vẹn tầng kỹ thuật, tổng độ phức tạp và tính duy nhất nghiệm.

- **Phân bổ Thử thách ngày động:** Tỉ lệ độ khó tăng dần theo bậc mở khóa của người chơi (`40/60` Dễ/TB khi chưa mở Khó -> `20/40/40` khi đã mở Khó -> `20/35/35/10` Dễ/TB/Khó/Chuyên gia khi đã mở Chuyên gia trở lên). Độ khó `Huyền thoại` không đưa vào Thử thách ngày.

---

## 3. Trình tự Gợi ý thông minh Kiểu 2 (trình chiếu từng bước & cắt tỉa nhân quả)

```mermaid
sequenceDiagram
    autonumber
    actor Player as Người chơi
    participant UI as UIBoard / UIControls
    participant Game as Game.js
    participant Engine as SudokuEngine.js

    Player->>UI: Bấm nút Gợi ý (hoặc phím H)
    UI->>Game: Game.useHint() (hoặc buyExtraHint())
    Game->>Engine: getSmartHint(current, solution)
    Engine->>Engine: Dựng cleanBoard (bỏ qua tạm các ô đang điền sai màu đỏ)
    Engine->>Engine: Chạy chuỗi suy luận K01..K25 (tối đa 18 bước loại trừ, chuỗi <= 8 ô)
    Engine->>Engine: Cắt tỉa truy ngược nhân quả (Causal Pruning) & chuẩn hóa steps[] xuôi (1 -> N)
    Engine-->>Game: Trả về { index, value, hintOverlay: { steps[], activeStep: 0, ... } }
    Game->>Game: Trừ phí vào rawScore (nếu lượt miễn phí) & điền ngay đáp án chuẩn
    Game->>Game: Lưu state.hintOverlay bền vững mở tại Bước 1 / N (không sửa state.notes)
    Game-->>UI: Vẽ duy nhất steps[activeStep], làm dịu ô ngoài vùng & hiện banner 2 tầng (◀ 1 / N ▶)
    opt Chuyển bước hoặc đóng lớp phủ
        Player->>UI: Bấm ◀ / ▶ (hoặc phím [ / ]) / bấm ✕ (hoặc phím Esc)
        UI->>Game: prevHintStep() / nextHintStep() / clearHintOverlay()
        Game-->>UI: Cập nhật bước hiển thị (0 trừ lượt, 0 sửa state.notes)
    end
```

- **Bỏ qua tạm ô sai màu đỏ:** Bộ giải tự lọc các ô đang điền sai khi phân tích để kết luận logic không bị mâu thuẫn.

- **Cắt tỉa truy ngược nhân quả (`Causal Pruning`):** Truy ngược từ bước đặt số cuối cùng (`placementStep`) để chỉ giữ các bước loại trừ thực sự tạo tiền đề cho đáp án, loại bỏ bước râu ria nằm ở vùng khác của bàn cờ; khi rơi về nhánh đặt trực tiếp (`Direct Placement` sau `18` bước), chỉ giữ tối đa `3` bước loại trừ bậc cao nhất theo đúng thứ tự thời gian kèm bước đặt số (tối đa `4` bước gọn gàng).

- **Trình chiếu từng bước sạch sẽ (`◀ 1 / N ▶`):** Khi kích hoạt gợi ý, ô đáp án được điền ngay để bảo toàn trạng thái kết thúc ván và tải lại trang, trong khi banner `2` tầng cố định mở tại Bước `1 / N`. Mỗi bước chỉ tô sáng đúng `1` kỹ thuật, làm dịu nhẹ các ô ngoài vùng mẫu hình (`.hint-dimmed`), nhấn nổi ô đáp án tại bước cuối `N / N` và tạm ẩn các lớp tô sáng của chế độ *Tia chớp (`F`)* để tránh xung đột màu.

- **Giới hạn chuỗi dễ theo dõi:** Các kỹ thuật chuỗi (`K22` X-Chain, `K23` XY-Chain) được giới hạn hiển thị tối đa `8` ô trong chế độ gợi ý để người chơi dễ quan sát trực tiếp bằng mắt thường.

- **Không ghi đè ghi chú cá nhân:** Các ứng viên minh họa và ứng viên bị gạch bỏ chỉ tồn tại trên lớp phủ thị giác tạm `hintOverlay`, không làm thay đổi `state.notes`.

- **Không tự tắt theo đồng hồ:** Lớp phủ và banner giữ nguyên cho người chơi tự do đọc hiểu (chuyển bước bằng `◀` / `▶` hoặc `[` / `]`) và chỉ đóng khi bấm `✕`, nhấn `Esc`, điền một chữ số mới hoặc xin gợi ý tiếp theo.

---

## 4. Kiến trúc tô-pô tổng quát (`TopologyConfig`)

Để tách rời quy luật nhóm / ô lân cận khỏi giả định cứng lưới khối `3x3`, `js/sudoku-engine.js` chuẩn hóa cấu trúc bàn cờ qua đối tượng `TopologyConfig` và kho đăng ký `TOPOLOGIES` (`CLASSIC_TOPOLOGY` là cấu hình chuẩn gồm `27` đơn vị, `20` ô lân cận mỗi ô và `regionMap` `3x3`):

```mermaid
flowchart LR
    classDef cfg fill:#F3E8FF,stroke:#9333EA,stroke-width:2px,color:#6B21A8;
    classDef eng fill:#FEF3C7,stroke:#D97706,stroke-width:2px,color:#92400E;
    classDef ui fill:#E0F2FE,stroke:#0284C7,stroke-width:2px,color:#0369A1;

    TOPO["TopologyConfig<br/>units, peers, regionMap, cages,<br/>extraValidator, hintHooks, renderHooks"]
    ENG["SudokuEngine<br/>getUnits, getPeers, arePeers,<br/>computeCandidates, findConflicts,<br/>isValidPlacement, getSmartHint"]
    GAME["Game.js (variantId)<br/>Xung đột, autoClearNotes & Undo,<br/>Bút chì nhanh, hoàn thành nhóm"]
    BOARD["UIBoard.js<br/>Biên .box-right / .box-bottom động,<br/>tô sáng ô lân cận & renderHooks"]

    TOPO --> ENG
    TOPO --> GAME
    TOPO --> BOARD
    ENG --> GAME
    GAME --> BOARD

    class TOPO cfg;
    class ENG,GAME eng;
    class BOARD ui;
```

- **Chuẩn hóa & mở rộng an toàn (`createTopology` / `registerTopology` / `getTopology`):** Tự tính sẵn bảng truy vấn `peers`, `peersArr`, `isPeer` cùng mặt nạ bit `3x27-bit` (`peerLo` / `peerMid` / `peerHi`) cho bàn cờ `<= 81` ô, giữ nguyên tốc độ đường nhanh `K01 - K25` trên Classic đồng thời cho phép bổ sung đơn vị mới (ví dụ đường chéo, vùng bất quy tắc, lồng tổng `cages`) và hàm kiểm định mở rộng `extraValidator`.

- **Tích hợp xuyên suốt `Game` & `UIBoard`:** `Game` lưu trường `variantId` (mặc định `'classic'`, an toàn với bản lưu cũ) và sử dụng `TopologyConfig` cho mọi kiểm tra xung đột, tự xóa / hoàn tác ghi chú ở ô lân cận, Bút chì nhanh và kiểm tra hoàn thành đơn vị. `UIBoard` vẽ đường phân vùng `.box-right` / `.box-bottom` trực tiếp từ `topology.regionMap`, tô sáng ô lân cận qua `SudokuEngine.arePeers` và hỗ trợ `topology.renderHooks` (`onInit` / `afterRender`).

- **Mở rộng Gợi ý qua `hintHooks`:** `getSmartHint()` ưu tiên gọi `topology.hintHooks` của biến thể (nếu có) trước khi chuyển về chuỗi suy luận chuẩn `K01 - K25`.
