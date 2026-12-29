/* =========================================================
   achievements.js - 16-Slot / 59-Milestone Achievement Engine
   Pure Vanilla JS, ES6+ IIFE, Zero External Dependencies
   Total Possible Profile Bonus: 168,250 pts
   ========================================================= */
const Achievements = (() => {
  const DIFFS = ['easy', 'medium', 'hard', 'expert', 'legend'];
  const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

  const ELEMENTS = {
    fire: ['aries', 'leo', 'sagittarius'],
    earth: ['taurus', 'virgo', 'capricorn'],
    air: ['gemini', 'libra', 'aquarius'],
    water: ['cancer', 'scorpio', 'pisces']
  };

  const VALID_ZODIAC_IDS = new Set([
    'aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo',
    'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'
  ]);

  const SLOTS = [
    {
      id: 'total_wins',
      slotNum: 1,
      icon: 'military-award',
      tierType: 'five',
      groupNameVi: 'Tổng trận thắng',
      groupNameEn: 'Total wins',
      milestones: [
        { id: '1.1', tier: 1, target: 1, reward: 150, nameVi: 'Chiến thắng đầu tay', nameEn: 'First Victory', descVi: 'Thắng tổng cộng 1 trận thường (mọi độ khó, mọi công cụ, cho phép sai).', descEn: 'Win 1 regular match (any difficulty, any tool, mistakes allowed).' },
        { id: '1.2', tier: 2, target: 10, reward: 200, nameVi: 'Kỳ thủ triển vọng', nameEn: 'Rising Solver', descVi: 'Thắng tổng cộng 10 trận thường.', descEn: 'Win 10 regular matches.' },
        { id: '1.3', tier: 3, target: 100, reward: 500, nameVi: 'Chiến binh bền bỉ', nameEn: 'Seasoned Veteran', descVi: 'Thắng tổng cộng 100 trận thường.', descEn: 'Win 100 regular matches.' },
        { id: '1.4', tier: 4, target: 500, reward: 1000, nameVi: 'Bậc thầy chinh chiến', nameEn: 'Grand Tactician', descVi: 'Thắng tổng cộng 500 trận thường.', descEn: 'Win 500 regular matches.' },
        { id: '1.5', tier: 5, target: 1000, reward: 3000, nameVi: 'Huyền thoại trăm trận', nameEn: 'Thousand Wins', descVi: 'Thắng tổng cộng 1.000 trận thường.', descEn: 'Win 1,000 regular matches.' }
      ]
    },
    {
      id: 'all_diffs',
      slotNum: 2,
      icon: 'clover',
      tierType: 'single',
      groupNameVi: 'Chinh phục 5 độ khó',
      groupNameEn: 'Five difficulties',
      milestones: [
        { id: '2', tier: 1, target: 5, reward: 1000, nameVi: 'Kỳ thủ toàn năng', nameEn: 'All-Rounder', descVi: 'Thắng ít nhất 1 ván thường ở mỗi độ khó (Dễ, Trung bình, Khó, Chuyên gia, Huyền thoại).', descEn: 'Win at least 1 regular match on each of the 5 difficulties.' }
      ]
    },
    {
      id: 'easy_wins',
      slotNum: 3,
      icon: 'leaf',
      tierType: 'five',
      groupNameVi: 'Thắng mức Dễ',
      groupNameEn: 'Easy wins',
      milestones: [
        { id: '3.1', tier: 1, target: 1, reward: 100, nameVi: 'Bước chân khởi đầu', nameEn: 'Easy Starter', descVi: 'Thắng 1 ván thường mức Dễ.', descEn: 'Win 1 regular Easy match.' },
        { id: '3.2', tier: 2, target: 10, reward: 250, nameVi: 'Người yêu nhẹ nhàng', nameEn: 'Easy Regular', descVi: 'Thắng 10 ván thường mức Dễ.', descEn: 'Win 10 regular Easy matches.' },
        { id: '3.3', tier: 3, target: 100, reward: 500, nameVi: 'Thủ lĩnh bàn Dễ', nameEn: 'Easy Specialist', descVi: 'Thắng 100 ván thường mức Dễ.', descEn: 'Win 100 regular Easy matches.' },
        { id: '3.4', tier: 4, target: 500, reward: 1000, nameVi: 'Vua khởi động', nameEn: 'Easy Master', descVi: 'Thắng 500 ván thường mức Dễ.', descEn: 'Win 500 regular Easy matches.' },
        { id: '3.5', tier: 5, target: 1000, reward: 3000, nameVi: 'Bất bại mức Dễ', nameEn: 'Easy Sovereign', descVi: 'Thắng 1.000 ván thường mức Dễ.', descEn: 'Win 1,000 regular Easy matches.' }
      ]
    },
    {
      id: 'medium_wins',
      slotNum: 4,
      icon: 'focus-2',
      tierType: 'five',
      groupNameVi: 'Thắng mức Trung bình',
      groupNameEn: 'Medium wins',
      milestones: [
        { id: '4.1', tier: 1, target: 1, reward: 150, nameVi: 'Nhập môn logic', nameEn: 'Medium Starter', descVi: 'Thắng 1 ván thường mức Trung bình.', descEn: 'Win 1 regular Medium match.' },
        { id: '4.2', tier: 2, target: 10, reward: 300, nameVi: 'Nhịp giải vững vàng', nameEn: 'Medium Regular', descVi: 'Thắng 10 ván thường mức Trung bình.', descEn: 'Win 10 regular Medium matches.' },
        { id: '4.3', tier: 3, target: 100, reward: 600, nameVi: 'Chuyên viên phân tích', nameEn: 'Medium Specialist', descVi: 'Thắng 100 ván thường mức Trung bình.', descEn: 'Win 100 regular Medium matches.' },
        { id: '4.4', tier: 4, target: 500, reward: 1500, nameVi: 'Trụ cột Trung bình', nameEn: 'Medium Master', descVi: 'Thắng 500 ván thường mức Trung bình.', descEn: 'Win 500 regular Medium matches.' },
        { id: '4.5', tier: 5, target: 1000, reward: 5000, nameVi: 'Đỉnh cao Trung bình', nameEn: 'Medium Sovereign', descVi: 'Thắng 1.000 ván thường mức Trung bình.', descEn: 'Win 1,000 regular Medium matches.' }
      ]
    },
    {
      id: 'hard_wins',
      slotNum: 5,
      icon: 'pickaxe',
      tierType: 'five',
      groupNameVi: 'Thắng mức Khó',
      groupNameEn: 'Hard wins',
      milestones: [
        { id: '5.1', tier: 1, target: 1, reward: 300, nameVi: 'Phá đá mở đường', nameEn: 'Hard Breaker', descVi: 'Thắng 1 ván thường mức Khó.', descEn: 'Win 1 regular Hard match.' },
        { id: '5.2', tier: 2, target: 10, reward: 700, nameVi: 'Tư duy sắc bén', nameEn: 'Hard Tactician', descVi: 'Thắng 10 ván thường mức Khó.', descEn: 'Win 10 regular Hard matches.' },
        { id: '5.3', tier: 3, target: 100, reward: 1500, nameVi: 'Chinh phục thử thách', nameEn: 'Hard Specialist', descVi: 'Thắng 100 ván thường mức Khó.', descEn: 'Win 100 regular Hard matches.' },
        { id: '5.4', tier: 4, target: 300, reward: 3000, nameVi: 'Chiến tướng mức Khó', nameEn: 'Hard Master', descVi: 'Thắng 300 ván thường mức Khó.', descEn: 'Win 300 regular Hard matches.' },
        { id: '5.5', tier: 5, target: 500, reward: 5500, nameVi: 'Đế vương mức Khó', nameEn: 'Hard Sovereign', descVi: 'Thắng 500 ván thường mức Khó.', descEn: 'Win 500 regular Hard matches.' }
      ]
    },
    {
      id: 'expert_wins',
      slotNum: 6,
      icon: 'puzzle',
      tierType: 'five',
      groupNameVi: 'Thắng mức Chuyên gia',
      groupNameEn: 'Expert wins',
      milestones: [
        { id: '6.1', tier: 1, target: 1, reward: 700, nameVi: 'Ghi danh Chuyên gia', nameEn: 'Expert Debut', descVi: 'Thắng 1 ván thường mức Chuyên gia.', descEn: 'Win 1 regular Expert match.' },
        { id: '6.2', tier: 2, target: 10, reward: 2500, nameVi: 'Bộ óc chiến thuật', nameEn: 'Expert Strategist', descVi: 'Thắng 10 ván thường mức Chuyên gia.', descEn: 'Win 10 regular Expert matches.' },
        { id: '6.3', tier: 3, target: 75, reward: 5000, nameVi: 'Tinh anh suy luận', nameEn: 'Expert Virtuoso', descVi: 'Thắng 75 ván thường mức Chuyên gia.', descEn: 'Win 75 regular Expert matches.' },
        { id: '6.4', tier: 4, target: 150, reward: 7500, nameVi: 'Đại sư Chuyên gia', nameEn: 'Expert Grandmaster', descVi: 'Thắng 150 ván thường mức Chuyên gia.', descEn: 'Win 150 regular Expert matches.' },
        { id: '6.5', tier: 5, target: 300, reward: 10000, nameVi: 'Siêu trí tuệ', nameEn: 'Expert Sovereign', descVi: 'Thắng 300 ván thường mức Chuyên gia.', descEn: 'Win 300 regular Expert matches.' }
      ]
    },
    {
      id: 'legend_wins',
      slotNum: 7,
      icon: 'chess-king',
      tierType: 'five',
      groupNameVi: 'Thắng mức Huyền thoại',
      groupNameEn: 'Legend wins',
      milestones: [
        { id: '7.1', tier: 1, target: 1, reward: 1000, nameVi: 'Chạm đỉnh Huyền thoại', nameEn: 'Legend Debut', descVi: 'Thắng 1 ván thường mức Huyền thoại.', descEn: 'Win 1 regular Legend match.' },
        { id: '7.2', tier: 2, target: 10, reward: 3000, nameVi: 'Kẻ phá giải cực hạn', nameEn: 'Legend Challenger', descVi: 'Thắng 10 ván thường mức Huyền thoại.', descEn: 'Win 10 regular Legend matches.' },
        { id: '7.3', tier: 3, target: 50, reward: 7500, nameVi: 'Ngôi vương trí tuệ', nameEn: 'Legend Commander', descVi: 'Thắng 50 ván thường mức Huyền thoại.', descEn: 'Win 50 regular Legend matches.' },
        { id: '7.4', tier: 4, target: 100, reward: 15000, nameVi: 'Bất khả chiến bại', nameEn: 'Legend Immortal', descVi: 'Thắng 100 ván thường mức Huyền thoại.', descEn: 'Win 100 regular Legend matches.' },
        { id: '7.5', tier: 5, target: 150, reward: 30000, nameVi: 'Huyền thoại sống', nameEn: 'Living Legend', descVi: 'Thắng 150 ván thường mức Huyền thoại.', descEn: 'Win 150 regular Legend matches.' }
      ]
    },
    {
      id: 'combo_peak',
      slotNum: 8,
      icon: 'sparkles-2',
      tierType: 'five',
      groupNameVi: 'Chuỗi điền đúng',
      groupNameEn: 'Combo streak',
      milestones: [
        { id: '8.1', tier: 1, diff: 'easy', target: 31, reward: 150, nameVi: 'Nhịp tay mượt mà', nameEn: 'Smooth Flow', descVi: 'Thắng mức Dễ và đạt đỉnh chuỗi x1.7 (từ 31 ô đúng liên tiếp).', descEn: 'Win Easy with peak streak x1.7 (31+ consecutive right moves).' },
        { id: '8.2', tier: 2, diff: 'medium', target: 41, reward: 350, nameVi: 'Chuỗi sáng rực rỡ', nameEn: 'Blazing Streak', descVi: 'Thắng mức Trung bình và đạt đỉnh chuỗi x2.0 (từ 41 ô).', descEn: 'Win Medium with peak streak x2.0 (41+ consecutive right moves).' },
        { id: '8.3', tier: 3, diff: 'hard', target: 41, reward: 700, nameVi: 'Mạch giải bất tận', nameEn: 'Unbroken Rhythm', descVi: 'Thắng mức Khó và đạt đỉnh chuỗi x2.0 (từ 41 ô).', descEn: 'Win Hard with peak streak x2.0 (41+ consecutive right moves).' },
        { id: '8.4', tier: 4, diff: 'expert', target: 51, reward: 1500, nameVi: 'Ngọn lửa siêu phàm', nameEn: 'Inferno Streak', descVi: 'Thắng mức Chuyên gia và đạt đỉnh chuỗi x2.5 (từ 51 ô).', descEn: 'Win Expert with peak streak x2.5 (51+ consecutive right moves).' },
        { id: '8.5', tier: 5, diff: 'legend', target: 51, reward: 3000, nameVi: 'Đỉnh cao liền mạch', nameEn: 'Apex Combo', descVi: 'Thắng mức Huyền thoại và đạt đỉnh chuỗi x2.5 (từ 51 ô).', descEn: 'Win Legend with peak streak x2.5 (51+ consecutive right moves).' }
      ]
    },
    {
      id: 'fast_fill',
      slotNum: 9,
      icon: 'bolt',
      tierType: 'single',
      groupNameVi: 'Bậc thầy Tia chớp',
      groupNameEn: 'Fast-Fill master',
      milestones: [
        { id: '9', tier: 1, target: 1, reward: 250, nameVi: 'Tia chớp thuần thục', nameEn: 'Lightning Tactician', descVi: 'Thắng 1 ván thường với chế độ Tia chớp (F) bật xuyên suốt từ nước đầu đến cuối.', descEn: 'Win 1 regular match with Fast-Fill (F) enabled from the first move to victory.' }
      ]
    },
    {
      id: 'perfect_wins',
      slotNum: 10,
      icon: 'gem',
      tierType: 'five',
      groupNameVi: 'Chiến thắng 0 lỗi',
      groupNameEn: 'Spotless wins',
      milestones: [
        { id: '10.1', tier: 1, target: 1, reward: 150, nameVi: 'Không tì vết', nameEn: 'Spotless Win', descVi: 'Tích lũy 1 ván thường thắng với 0 lỗi sai.', descEn: 'Win 1 regular match with 0 mistakes.' },
        { id: '10.2', tier: 2, target: 10, reward: 500, nameVi: 'Đôi mắt chuẩn xác', nameEn: 'Sharp Eye', descVi: 'Tích lũy 10 ván thường thắng với 0 lỗi sai.', descEn: 'Win 10 regular matches with 0 mistakes.' },
        { id: '10.3', tier: 3, target: 50, reward: 1000, nameVi: 'Bàn tay chính xác', nameEn: 'Precision Hand', descVi: 'Tích lũy 50 ván thường thắng với 0 lỗi sai.', descEn: 'Win 50 regular matches with 0 mistakes.' },
        { id: '10.4', tier: 4, target: 100, reward: 3000, nameVi: 'Tuyệt đối hoàn mỹ', nameEn: 'Flawless Mind', descVi: 'Tích lũy 100 ván thường thắng với 0 lỗi sai.', descEn: 'Win 100 regular matches with 0 mistakes.' },
        { id: '10.5', tier: 5, target: 300, reward: 7500, nameVi: 'Viên ngọc toàn bích', nameEn: 'Pure Perfection', descVi: 'Tích lũy 300 ván thường thắng với 0 lỗi sai.', descEn: 'Win 300 regular matches with 0 mistakes.' }
      ]
    },
    {
      id: 'speed_x2',
      slotNum: 11,
      icon: 'rocket',
      tierType: 'five',
      groupNameVi: 'Tốc độ siêu hạng',
      groupNameEn: 'Speed x2.0',
      milestones: [
        { id: '11.1', tier: 1, diff: 'easy', target: 55, reward: 500, nameVi: 'Vút bay khởi đầu', nameEn: 'Easy Speedster', descVi: 'Thắng 1 ván thường Dễ trong <= 0:55 (đạt hệ số x2.0).', descEn: 'Win 1 regular Easy match in <= 0:55 (x2.0 speed).' },
        { id: '11.2', tier: 2, diff: 'medium', target: 120, reward: 1000, nameVi: 'Chớp nhoáng Trung bình', nameEn: 'Medium Speedster', descVi: 'Thắng 1 ván thường Trung bình trong <= 2:00 (đạt hệ số x2.0).', descEn: 'Win 1 regular Medium match in <= 2:00 (x2.0 speed).' },
        { id: '11.3', tier: 3, diff: 'hard', target: 225, reward: 2000, nameVi: 'Thần tốc vượt khó', nameEn: 'Hard Speedster', descVi: 'Thắng 1 ván thường Khó trong <= 3:45 (đạt hệ số x2.0).', descEn: 'Win 1 regular Hard match in <= 3:45 (x2.0 speed).' },
        { id: '11.4', tier: 4, diff: 'expert', target: 420, reward: 4500, nameVi: 'Tia sáng Chuyên gia', nameEn: 'Expert Speedster', descVi: 'Thắng 1 ván thường Chuyên gia trong <= 7:00 (đạt hệ số x2.0).', descEn: 'Win 1 regular Expert match in <= 7:00 (x2.0 speed).' },
        { id: '11.5', tier: 5, diff: 'legend', target: 810, reward: 10000, nameVi: 'Tốc độ Huyền thoại', nameEn: 'Legendary Speed', descVi: 'Thắng 1 ván thường Huyền thoại trong <= 13:30 (đạt hệ số x2.0).', descEn: 'Win 1 regular Legend match in <= 13:30 (x2.0 speed).' }
      ]
    },
    {
      id: 'daily_challenge',
      slotNum: 12,
      icon: 'calendar-star',
      tierType: 'five',
      groupNameVi: 'Thử thách hàng ngày',
      groupNameEn: 'Daily Challenge',
      milestones: [
        { id: '12.1', tier: 1, target: 1, reward: 150, nameVi: 'Ngày đầu ghi danh', nameEn: 'Daily Debut', descVi: 'Hoàn thành 1 bài Thử thách hàng ngày.', descEn: 'Win 1 Daily Challenge.' },
        { id: '12.2', tier: 2, target: 7, reward: 250, nameVi: 'Cúp đồng bền bỉ', nameEn: 'Bronze Daily', descVi: 'Đạt Cúp đồng (7 ngày thắng trong 1 tháng).', descEn: 'Earn a Bronze Daily cup (7 wins in a month).' },
        { id: '12.3', tier: 3, target: 14, reward: 500, nameVi: 'Cúp bạc kiên trì', nameEn: 'Silver Daily', descVi: 'Đạt Cúp bạc (14 ngày thắng trong 1 tháng).', descEn: 'Earn a Silver Daily cup (14 wins in a month).' },
        { id: '12.4', tier: 4, target: 21, reward: 1000, nameVi: 'Cúp vàng xuất sắc', nameEn: 'Gold Daily', descVi: 'Đạt Cúp vàng (21 ngày thắng trong 1 tháng).', descEn: 'Earn a Gold Daily cup (21 wins in a month).' },
        { id: '12.5', tier: 5, target: 30, reward: 2500, nameVi: 'Trọn vẹn tháng vàng', nameEn: 'Platinum Month', descVi: 'Đạt Cúp bạch kim (thắng trọn bộ ngày trong 1 tháng).', descEn: 'Earn a Platinum Daily cup (every day in a month).' }
      ]
    },
    {
      id: 'zodiac_collection',
      slotNum: 13,
      icon: 'radiant-sun',
      tierType: 'four',
      groupNameVi: '12 cung hoàng đạo',
      groupNameEn: '12 Zodiac signs',
      milestones: [
        { id: '13.1', tier: 1, target: 1, reward: 300, nameVi: 'Ánh sao đầu tiên', nameEn: 'First Constellation', descVi: 'Mở khóa 1/12 cung hoàng đạo.', descEn: 'Unlock 1/12 Zodiac themes.' },
        { id: '13.2', tier: 2, target: 6, reward: 1000, nameVi: 'Nửa bầu trời sao', nameEn: 'Half the Sky', descVi: 'Mở khóa 6/12 cung hoàng đạo.', descEn: 'Unlock 6/12 Zodiac themes.' },
        { id: '13.3', tier: 3, target: 1, reward: 3000, nameVi: 'Chủ nhân nguyên tố', nameEn: 'Elemental Master', descVi: 'Mở khóa trọn 1/4 nguyên tố (3 cung cùng nguyên tố).', descEn: 'Unlock all 3 signs of any element.' },
        { id: '13.4', tier: 4, target: 12, reward: 10000, nameVi: 'Bầu trời viên mãn', nameEn: 'Celestial Sovereign', descVi: 'Mở khóa toàn bộ 12/12 cung hoàng đạo.', descEn: 'Unlock all 12/12 Zodiac themes.' }
      ]
    },
    {
      id: 'revive_comeback',
      slotNum: 14,
      icon: 'heart-up',
      tierType: 'single',
      groupNameVi: 'Lội ngược dòng',
      groupNameEn: 'Phoenix comeback',
      milestones: [
        { id: '14', tier: 1, target: 1, reward: 1000, nameVi: 'Trở về từ bờ vực', nameEn: 'Phoenix Comeback', descVi: 'Đạt 3/3 lỗi, hồi sinh bù điểm và vẫn thắng ván thường.', descEn: 'Revive from 3/3 mistakes and win a regular match.' }
      ]
    },
    {
      id: 'early_bird',
      slotNum: 15,
      icon: 'sunrise',
      tierType: 'single',
      groupNameVi: 'Đón bình minh',
      groupNameEn: 'Early bird',
      milestones: [
        { id: '15', tier: 1, target: 1, reward: 500, nameVi: 'Đón ánh bình minh', nameEn: 'Early Bird', descVi: 'Thắng 1 ván thường trong khung giờ 05:00:00 - 06:59:59.', descEn: 'Win 1 regular match between 05:00:00 and 06:59:59.' }
      ]
    },
    {
      id: 'night_owl',
      slotNum: 16,
      icon: 'moon-stars',
      tierType: 'single',
      groupNameVi: 'Cú đêm khuya',
      groupNameEn: 'Night owl',
      milestones: [
        { id: '16', tier: 1, target: 1, reward: 500, nameVi: 'Kỳ thủ đêm khuya', nameEn: 'Night Owl', descVi: 'Thắng 1 ván thường trong khung giờ 22:00:00 - 23:59:59.', descEn: 'Win 1 regular match between 22:00:00 and 23:59:59.' }
      ]
    }
  ];

  const SLOT_MAP = {};
  let TOTAL_MILESTONES = 0;
  let TOTAL_BONUS = 0;
  SLOTS.forEach(slot => {
    SLOT_MAP[slot.id] = slot;
    TOTAL_MILESTONES += slot.milestones.length;
    slot.milestones.forEach(m => {
      TOTAL_BONUS += m.reward;
    });
  });

  function getTierMeta(tierType, tier) {
    const t = Number(tier) || 0;
    if (t <= 0) {
      return { key: 'locked', color: '#94A3B8', hasGlow: false };
    }
    if (tierType === 'single') {
      return { key: 'special', color: '#8B5CF6', hasGlow: false };
    }
    if (tierType === 'four') {
      if (t === 1) return { key: 'bronze', color: '#C05638', hasGlow: false };
      if (t === 2) return { key: 'silver', color: '#5B6E87', hasGlow: false };
      if (t === 3) return { key: 'gold', color: '#EAB308', hasGlow: false };
      return { key: 'diamond', color: '#0EA5E9', hasGlow: true };
    }
    if (t === 1) return { key: 'bronze', color: '#C05638', hasGlow: false };
    if (t === 2) return { key: 'silver', color: '#5B6E87', hasGlow: false };
    if (t === 3) return { key: 'gold', color: '#EAB308', hasGlow: false };
    if (t === 4) return { key: 'emerald', color: '#10B981', hasGlow: false };
    return { key: 'diamond', color: '#0EA5E9', hasGlow: true };
  }

  function _nonNegInt(v) {
    const n = Number(v);
    return (Number.isFinite(n) && n > 0) ? Math.floor(n) : 0;
  }

  function _formatTime(seconds) {
    const s = _nonNegInt(seconds);
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return String(m).padStart(2, '0') + ':' + String(rem).padStart(2, '0');
  }

  function _resolveCompletedDate(raw) {
    if (raw instanceof Date && !isNaN(raw.getTime())) return raw;
    if (typeof raw === 'number' && Number.isFinite(raw)) {
      const d = new Date(raw);
      if (!isNaN(d.getTime())) return d;
    }
    if (typeof raw === 'string' && raw) {
      const d = new Date(raw);
      if (!isNaN(d.getTime())) return d;
    }
    if (typeof Zodiac !== 'undefined' && typeof Zodiac.getNow === 'function') {
      const d = Zodiac.getNow();
      if (d instanceof Date && !isNaN(d.getTime())) return d;
    }
    return new Date();
  }

  function _getData() {
    if (typeof Storage !== 'undefined' && typeof Storage.getAchievements === 'function') {
      return Storage.getAchievements();
    }
    return { unlocked: {}, counters: {}, bonusScore: 0, spentBonusScore: 0 };
  }

  function _saveData(data) {
    if (typeof Storage !== 'undefined' && typeof Storage.saveAchievements === 'function') {
      return Storage.saveAchievements(data);
    }
    return data;
  }

  function _ensureCounters(data) {
    const c = (data.counters && typeof data.counters === 'object' && !Array.isArray(data.counters))
      ? { ...data.counters }
      : {};
    const rw = (c.regularWins && typeof c.regularWins === 'object' && !Array.isArray(c.regularWins))
      ? { ...c.regularWins }
      : {};
    const bs = (c.bestStreakByDiff && typeof c.bestStreakByDiff === 'object' && !Array.isArray(c.bestStreakByDiff))
      ? { ...c.bestStreakByDiff }
      : {};
    const bt = (c.bestTimeByDiff && typeof c.bestTimeByDiff === 'object' && !Array.isArray(c.bestTimeByDiff))
      ? { ...c.bestTimeByDiff }
      : {};

    const regularWins = { total: _nonNegInt(rw.total) };
    const bestStreakByDiff = {};
    const bestTimeByDiff = {};
    DIFFS.forEach(d => {
      regularWins[d] = _nonNegInt(rw[d]);
      bestStreakByDiff[d] = _nonNegInt(bs[d]);
      bestTimeByDiff[d] = _nonNegInt(bt[d]);
    });

    c.regularWins = regularWins;
    c.regularPerfectWins = _nonNegInt(c.regularPerfectWins);
    c.bestStreakByDiff = bestStreakByDiff;
    c.bestTimeByDiff = bestTimeByDiff;
    c.dailyWins = _nonNegInt(c.dailyWins);
    data.counters = c;
    return c;
  }

  function _getDailyStats(counters) {
    const dailyMap = (typeof Storage !== 'undefined' && typeof Storage.getAllDailyResults === 'function')
      ? (Storage.getAllDailyResults() || {})
      : {};
    const monthCounts = {};
    let mapWonTotal = 0;

    Object.keys(dailyMap).forEach(dateKey => {
      if (!DATE_KEY_RE.test(dateKey)) return;
      const entry = dailyMap[dateKey];
      if (!entry || typeof entry !== 'object') return;
      if (entry.result === 'win' || entry.status === 'win') {
        mapWonTotal++;
        const ym = dateKey.slice(0, 7);
        monthCounts[ym] = (monthCounts[ym] || 0) + 1;
      }
    });

    let maxMonthWins = 0;
    let hasBronze = false;
    let hasSilver = false;
    let hasGold = false;
    let hasPlatinum = false;
    let platinumTarget = 30;

    Object.keys(monthCounts).forEach(ym => {
      const wonCount = monthCounts[ym];
      const parts = ym.split('-');
      const year = Number(parts[0]);
      const month = Number(parts[1]);
      const daysInMonth = (year > 0 && month >= 1 && month <= 12)
        ? new Date(year, month, 0).getDate()
        : 30;

      if (wonCount > maxMonthWins) {
        maxMonthWins = wonCount;
        platinumTarget = daysInMonth;
      }
      if (wonCount >= 7) hasBronze = true;
      if (wonCount >= 14) hasSilver = true;
      if (wonCount >= 21) hasGold = true;
      if (wonCount >= daysInMonth) hasPlatinum = true;
    });

    const totalDailyWins = Math.max(mapWonTotal, _nonNegInt(counters && counters.dailyWins));
    return {
      totalDailyWins,
      maxMonthWins,
      hasBronze,
      hasSilver,
      hasGold,
      hasPlatinum,
      platinumTarget
    };
  }

  function _getZodiacStats() {
    let rawUnlocked = [];
    if (typeof Zodiac !== 'undefined' && typeof Zodiac.getUnlockedIds === 'function') {
      rawUnlocked = Zodiac.getUnlockedIds();
    } else if (typeof Storage !== 'undefined' && typeof Storage.getZodiacEaster === 'function') {
      rawUnlocked = Storage.getZodiacEaster().unlocked || [];
    }
    const set = new Set();
    if (Array.isArray(rawUnlocked)) {
      rawUnlocked.forEach(id => {
        if (typeof id === 'string' && VALID_ZODIAC_IDS.has(id)) {
          set.add(id);
        }
      });
    }
    let completeElements = 0;
    Object.keys(ELEMENTS).forEach(elKey => {
      if (ELEMENTS[elKey].every(signId => set.has(signId))) {
        completeElements++;
      }
    });
    return {
      count: set.size,
      completeElements
    };
  }

  function _grantMilestone(data, slot, milestone, prevHighestTier, nowTs, newlyUnlocked) {
    if (data.unlocked[milestone.id]) return 0;
    const prevTier = typeof prevHighestTier === 'number' ? prevHighestTier : _getHighestUnlockedTier(data, slot);
    data.unlocked[milestone.id] = nowTs;
    data.bonusScore = _nonNegInt(data.bonusScore) + milestone.reward;
    const tierMeta = getTierMeta(slot.tierType, milestone.tier);
    newlyUnlocked.push({
      id: milestone.id,
      slotId: slot.id,
      slotNum: slot.slotNum,
      slotIcon: slot.icon,
      tierType: slot.tierType,
      tier: milestone.tier,
      tierKey: tierMeta.key,
      tierColor: tierMeta.color,
      hasGlow: tierMeta.hasGlow,
      isUpgrade: slot.tierType !== 'single' && prevTier > 0 && milestone.tier > prevTier,
      nameVi: milestone.nameVi,
      nameEn: milestone.nameEn,
      reward: milestone.reward,
      unlockedAt: nowTs
    });
    return milestone.reward;
  }

  function _getHighestUnlockedTier(data, slot) {
    let highest = 0;
    for (let i = 0; i < slot.milestones.length; i++) {
      const m = slot.milestones[i];
      if (data.unlocked[m.id] && m.tier > highest) {
        highest = m.tier;
      }
    }
    return highest;
  }

  function _evaluateZodiacSlot(data, nowTs, newlyUnlocked) {
    const slot = SLOT_MAP.zodiac_collection;
    const prevHighestTier = _getHighestUnlockedTier(data, slot);
    const zStats = _getZodiacStats();
    let earned = 0;

    if (zStats.count >= 1) earned += _grantMilestone(data, slot, slot.milestones[0], prevHighestTier, nowTs, newlyUnlocked);
    if (zStats.count >= 6) earned += _grantMilestone(data, slot, slot.milestones[1], prevHighestTier, nowTs, newlyUnlocked);
    if (zStats.completeElements >= 1) earned += _grantMilestone(data, slot, slot.milestones[2], prevHighestTier, nowTs, newlyUnlocked);
    if (zStats.count >= 12) earned += _grantMilestone(data, slot, slot.milestones[3], prevHighestTier, nowTs, newlyUnlocked);
    return earned;
  }

  function _evaluateDailySlot(data, counters, nowTs, newlyUnlocked) {
    const slot = SLOT_MAP.daily_challenge;
    const prevHighestTier = _getHighestUnlockedTier(data, slot);
    const ds = _getDailyStats(counters);
    let earned = 0;

    if (ds.totalDailyWins >= 1) earned += _grantMilestone(data, slot, slot.milestones[0], prevHighestTier, nowTs, newlyUnlocked);
    if (ds.hasBronze) earned += _grantMilestone(data, slot, slot.milestones[1], prevHighestTier, nowTs, newlyUnlocked);
    if (ds.hasSilver) earned += _grantMilestone(data, slot, slot.milestones[2], prevHighestTier, nowTs, newlyUnlocked);
    if (ds.hasGold) earned += _grantMilestone(data, slot, slot.milestones[3], prevHighestTier, nowTs, newlyUnlocked);
    if (ds.hasPlatinum) earned += _grantMilestone(data, slot, slot.milestones[4], prevHighestTier, nowTs, newlyUnlocked);
    return earned;
  }

  function recordMatchWin(matchSummary) {
    const match = (matchSummary && typeof matchSummary === 'object') ? matchSummary : {};
    const data = _getData();
    if (!data.unlocked || typeof data.unlocked !== 'object') data.unlocked = {};
    const counters = _ensureCounters(data);
    const nowTs = Date.now();
    const newlyUnlocked = [];
    let totalBonusEarned = 0;

    // STRICT C3: Daily wins ONLY evaluate Slot 12 and never touch regular counters or Slots 1-11, 13-16
    if (match.isDaily === true) {
      counters.dailyWins = _nonNegInt(counters.dailyWins) + 1;
      totalBonusEarned += _evaluateDailySlot(data, counters, nowTs, newlyUnlocked);

      _saveData(data);
      let newlyUnlockedDifficulties = [];
      if (totalBonusEarned > 0 && typeof Storage !== 'undefined' && typeof Storage.syncDifficultyUnlocks === 'function') {
        newlyUnlockedDifficulties = Storage.syncDifficultyUnlocks();
      }
      return { newlyUnlocked, totalBonusEarned, newlyUnlockedDifficulties };
    }

    // Regular match win
    const diff = (typeof match.difficulty === 'string' && DIFFS.includes(match.difficulty))
      ? match.difficulty
      : null;
    const mistakes = _nonNegInt(match.mistakes);
    const maxStreak = _nonNegInt(match.maxStreak);
    const timer = _nonNegInt(match.timer);
    const reviveCount = _nonNegInt(match.reviveCount);

    counters.regularWins.total += 1;
    if (diff) {
      counters.regularWins[diff] += 1;
      if (maxStreak > counters.bestStreakByDiff[diff]) {
        counters.bestStreakByDiff[diff] = maxStreak;
      }
      if (timer > 0 && (counters.bestTimeByDiff[diff] === 0 || timer < counters.bestTimeByDiff[diff])) {
        counters.bestTimeByDiff[diff] = timer;
      }
    }
    if (mistakes === 0) {
      counters.regularPerfectWins += 1;
    }

    // Slot 1: total_wins
    {
      const slot = SLOT_MAP.total_wins;
      const prevHighestTier = _getHighestUnlockedTier(data, slot);
      slot.milestones.forEach(m => {
        if (counters.regularWins.total >= m.target) {
          totalBonusEarned += _grantMilestone(data, slot, m, prevHighestTier, nowTs, newlyUnlocked);
        }
      });
    }

    // Slot 2: all_diffs
    {
      const slot = SLOT_MAP.all_diffs;
      const prevHighestTier = _getHighestUnlockedTier(data, slot);
      if (DIFFS.every(d => counters.regularWins[d] >= 1)) {
        totalBonusEarned += _grantMilestone(data, slot, slot.milestones[0], prevHighestTier, nowTs, newlyUnlocked);
      }
    }

    // Slots 3-7: per-difficulty win counts
    const diffSlotMap = {
      easy: 'easy_wins',
      medium: 'medium_wins',
      hard: 'hard_wins',
      expert: 'expert_wins',
      legend: 'legend_wins'
    };
    DIFFS.forEach(d => {
      const slot = SLOT_MAP[diffSlotMap[d]];
      const prevHighestTier = _getHighestUnlockedTier(data, slot);
      const count = counters.regularWins[d];
      slot.milestones.forEach(m => {
        if (count >= m.target) {
          totalBonusEarned += _grantMilestone(data, slot, m, prevHighestTier, nowTs, newlyUnlocked);
        }
      });
    });

    // Slot 8: combo_peak (checked on the winning match's difficulty)
    {
      const slot = SLOT_MAP.combo_peak;
      const prevHighestTier = _getHighestUnlockedTier(data, slot);
      slot.milestones.forEach(m => {
        if (diff === m.diff && maxStreak >= m.target) {
          totalBonusEarned += _grantMilestone(data, slot, m, prevHighestTier, nowTs, newlyUnlocked);
        }
      });
    }

    // Slot 9: fast_fill
    {
      const slot = SLOT_MAP.fast_fill;
      const prevHighestTier = _getHighestUnlockedTier(data, slot);
      if (match.fastFillAlwaysOn === true && match.firstMoveMade === true) {
        totalBonusEarned += _grantMilestone(data, slot, slot.milestones[0], prevHighestTier, nowTs, newlyUnlocked);
      }
    }

    // Slot 10: perfect_wins
    {
      const slot = SLOT_MAP.perfect_wins;
      const prevHighestTier = _getHighestUnlockedTier(data, slot);
      slot.milestones.forEach(m => {
        if (counters.regularPerfectWins >= m.target) {
          totalBonusEarned += _grantMilestone(data, slot, m, prevHighestTier, nowTs, newlyUnlocked);
        }
      });
    }

    // Slot 11: speed_x2 (<= T_peak and genuine x2.0 multiplier, blocking Auto-Notes cap)
    {
      const slot = SLOT_MAP.speed_x2;
      const prevHighestTier = _getHighestUnlockedTier(data, slot);
      const timeMult = Number(match.timeMultiplier);
      slot.milestones.forEach(m => {
        if (diff === m.diff && timer > 0 && timer <= m.target && timeMult >= 2.0) {
          totalBonusEarned += _grantMilestone(data, slot, m, prevHighestTier, nowTs, newlyUnlocked);
        }
      });
    }

    // Slot 13: zodiac_collection (evaluated on regular win, never on Daily)
    totalBonusEarned += _evaluateZodiacSlot(data, nowTs, newlyUnlocked);

    // Slot 14: revive_comeback
    {
      const slot = SLOT_MAP.revive_comeback;
      const prevHighestTier = _getHighestUnlockedTier(data, slot);
      if (reviveCount > 0) {
        totalBonusEarned += _grantMilestone(data, slot, slot.milestones[0], prevHighestTier, nowTs, newlyUnlocked);
      }
    }

    // Slots 15 & 16: local time-of-day achievements
    const completedDate = _resolveCompletedDate(match.completedAt);
    const hour = completedDate.getHours();
    if (hour >= 5 && hour < 7) {
      const slot = SLOT_MAP.early_bird;
      const prevHighestTier = _getHighestUnlockedTier(data, slot);
      totalBonusEarned += _grantMilestone(data, slot, slot.milestones[0], prevHighestTier, nowTs, newlyUnlocked);
    }
    if (hour >= 22 && hour <= 23) {
      const slot = SLOT_MAP.night_owl;
      const prevHighestTier = _getHighestUnlockedTier(data, slot);
      totalBonusEarned += _grantMilestone(data, slot, slot.milestones[0], prevHighestTier, nowTs, newlyUnlocked);
    }

    _saveData(data);

    let newlyUnlockedDifficulties = [];
    if (totalBonusEarned > 0 && typeof Storage !== 'undefined' && typeof Storage.syncDifficultyUnlocks === 'function') {
      newlyUnlockedDifficulties = Storage.syncDifficultyUnlocks();
    }

    return { newlyUnlocked, totalBonusEarned, newlyUnlockedDifficulties };
  }

  function syncZodiacAchievements() {
    const data = _getData();
    if (!data.unlocked || typeof data.unlocked !== 'object') data.unlocked = {};
    _ensureCounters(data);
    const nowTs = Date.now();
    const newlyUnlocked = [];
    const totalBonusEarned = _evaluateZodiacSlot(data, nowTs, newlyUnlocked);

    let newlyUnlockedDifficulties = [];
    if (totalBonusEarned > 0 || newlyUnlocked.length > 0) {
      _saveData(data);
      if (totalBonusEarned > 0 && typeof Storage !== 'undefined' && typeof Storage.syncDifficultyUnlocks === 'function') {
        newlyUnlockedDifficulties = Storage.syncDifficultyUnlocks();
      }
    }

    return { newlyUnlocked, totalBonusEarned, newlyUnlockedDifficulties };
  }

  function _getMilestoneProgress(slot, milestone, counters, dailyStats, zodiacStats, isUnlocked) {
    let current = 0;
    let target = milestone.target;
    let progressLabel = '';

    if (slot.id === 'total_wins') {
      current = Math.min(target, counters.regularWins.total);
      progressLabel = `${current}/${target}`;
    } else if (slot.id === 'all_diffs') {
      current = DIFFS.filter(d => counters.regularWins[d] >= 1).length;
      progressLabel = `${current}/${target}`;
    } else if (slot.id === 'easy_wins') {
      current = Math.min(target, counters.regularWins.easy);
      progressLabel = `${current}/${target}`;
    } else if (slot.id === 'medium_wins') {
      current = Math.min(target, counters.regularWins.medium);
      progressLabel = `${current}/${target}`;
    } else if (slot.id === 'hard_wins') {
      current = Math.min(target, counters.regularWins.hard);
      progressLabel = `${current}/${target}`;
    } else if (slot.id === 'expert_wins') {
      current = Math.min(target, counters.regularWins.expert);
      progressLabel = `${current}/${target}`;
    } else if (slot.id === 'legend_wins') {
      current = Math.min(target, counters.regularWins.legend);
      progressLabel = `${current}/${target}`;
    } else if (slot.id === 'combo_peak') {
      const best = counters.bestStreakByDiff[milestone.diff] || 0;
      current = Math.min(target, best);
      progressLabel = `${current}/${target}`;
    } else if (slot.id === 'perfect_wins') {
      current = Math.min(target, counters.regularPerfectWins);
      progressLabel = `${current}/${target}`;
    } else if (slot.id === 'speed_x2') {
      const best = counters.bestTimeByDiff[milestone.diff] || 0;
      current = isUnlocked ? 1 : 0;
      target = 1;
      const limitStr = _formatTime(milestone.target);
      progressLabel = best > 0 ? `${_formatTime(best)} / <= ${limitStr}` : `--:-- / <= ${limitStr}`;
    } else if (slot.id === 'daily_challenge') {
      if (milestone.id === '12.1') {
        current = Math.min(1, dailyStats.totalDailyWins);
        target = 1;
      } else if (milestone.id === '12.5') {
        target = dailyStats.platinumTarget || 30;
        current = Math.min(target, isUnlocked ? target : dailyStats.maxMonthWins);
      } else {
        current = Math.min(target, dailyStats.maxMonthWins);
      }
      progressLabel = `${current}/${target}`;
    } else if (slot.id === 'zodiac_collection') {
      if (milestone.id === '13.3') {
        current = Math.min(1, zodiacStats.completeElements);
        target = 1;
      } else {
        current = Math.min(target, zodiacStats.count);
      }
      progressLabel = `${current}/${target}`;
    } else {
      // Single binary slots (9, 14, 15, 16)
      current = isUnlocked ? 1 : 0;
      target = 1;
      progressLabel = `${current}/${target}`;
    }

    return { current, target, progressLabel };
  }

  function _resolveLang(lang) {
    if (lang === 'en' || lang === 'vi') return lang;
    if (typeof Storage !== 'undefined' && typeof Storage.getLanguage === 'function') {
      return Storage.getLanguage();
    }
    return 'vi';
  }

  function _buildEnrichedSlot(slot, data, counters, dailyStats, zodiacStats, lang) {
    const isEn = lang === 'en';
    let highestTier = 0;
    let unlockedCount = 0;
    let earnedBonus = 0;
    let maxBonus = 0;
    let latestUnlockedAt = 0;

    const milestones = slot.milestones.map(m => {
      maxBonus += m.reward;
      const rawVal = data.unlocked[m.id];
      const unlocked = Boolean(rawVal);
      const unlockedAt = (typeof rawVal === 'number' && Number.isFinite(rawVal) && rawVal > 0) ? rawVal : 0;
      if (unlocked) {
        unlockedCount++;
        earnedBonus += m.reward;
        if (m.tier > highestTier) highestTier = m.tier;
        if (unlockedAt > latestUnlockedAt) latestUnlockedAt = unlockedAt;
      }
      const prog = _getMilestoneProgress(slot, m, counters, dailyStats, zodiacStats, unlocked);
      return {
        id: m.id,
        tier: m.tier,
        tierMeta: getTierMeta(slot.tierType, m.tier),
        nameVi: m.nameVi,
        nameEn: m.nameEn,
        name: isEn ? m.nameEn : m.nameVi,
        descVi: m.descVi,
        descEn: m.descEn,
        desc: isEn ? m.descEn : m.descVi,
        reward: m.reward,
        unlocked,
        unlockedAt,
        current: prog.current,
        target: prog.target,
        progressLabel: prog.progressLabel
      };
    });

    return {
      id: slot.id,
      slotNum: slot.slotNum,
      icon: slot.icon,
      tierType: slot.tierType,
      groupNameVi: slot.groupNameVi,
      groupNameEn: slot.groupNameEn,
      groupName: isEn ? slot.groupNameEn : slot.groupNameVi,
      highestTier,
      tierMeta: getTierMeta(slot.tierType, highestTier),
      unlockedCount,
      totalCount: slot.milestones.length,
      isCompleted: unlockedCount === slot.milestones.length,
      earnedBonus,
      maxBonus,
      latestUnlockedAt,
      milestones
    };
  }

  function getSnapshot(lang) {
    const resolvedLang = _resolveLang(lang);
    const data = _getData();
    if (!data.unlocked || typeof data.unlocked !== 'object') data.unlocked = {};
    const counters = _ensureCounters(data);
    const dailyStats = _getDailyStats(counters);
    const zodiacStats = _getZodiacStats();

    let unlockedCount = 0;
    const slots = SLOTS.map(slot => {
      const enriched = _buildEnrichedSlot(slot, data, counters, dailyStats, zodiacStats, resolvedLang);
      unlockedCount += enriched.unlockedCount;
      return enriched;
    });

    const showcase = slots
      .filter(s => s.unlockedCount > 0)
      .sort((a, b) => {
        if (b.latestUnlockedAt !== a.latestUnlockedAt) return b.latestUnlockedAt - a.latestUnlockedAt;
        if (b.highestTier !== a.highestTier) return b.highestTier - a.highestTier;
        return a.slotNum - b.slotNum;
      })
      .slice(0, 5);

    const bonusScore = _nonNegInt(data.bonusScore);
    const spentBonusScore = _nonNegInt(data.spentBonusScore);

    return {
      unlockedCount,
      totalMilestones: TOTAL_MILESTONES,
      bonusScore,
      spentBonusScore,
      netBonusScore: Math.max(0, bonusScore - spentBonusScore),
      totalPossibleBonus: TOTAL_BONUS,
      slots,
      showcase
    };
  }

  function getSlotDetail(slotId, lang) {
    if (typeof slotId !== 'string' || !Object.prototype.hasOwnProperty.call(SLOT_MAP, slotId)) return null;
    const slot = SLOT_MAP[slotId];
    const resolvedLang = _resolveLang(lang);
    const data = _getData();
    if (!data.unlocked || typeof data.unlocked !== 'object') data.unlocked = {};
    const counters = _ensureCounters(data);
    const dailyStats = _getDailyStats(counters);
    const zodiacStats = _getZodiacStats();
    return _buildEnrichedSlot(slot, data, counters, dailyStats, zodiacStats, resolvedLang);
  }

  return {
    SLOTS,
    TOTAL_MILESTONES,
    TOTAL_BONUS,
    ELEMENTS,
    getTierMeta,
    recordMatchWin,
    syncZodiacAchievements,
    getSnapshot,
    getSlotDetail
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = Achievements;
}
