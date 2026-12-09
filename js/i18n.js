/* =========================================================
   i18n.js - Bilingual Internationalization Engine (VI & EN)
   Pure Vanilla JS, Zero Dependencies, Real-time Reactive
   ========================================================= */
const I18n = (() => {

  const translations = {
    vi: {
      // General & Common
      app_title: 'Sudoku - Rèn luyện tư duy',
      brand_name: 'Sudoku Web',
      btn_cancel: 'Hủy',
      btn_confirm: 'Xác nhận',
      btn_got_it: 'Đã hiểu',
      btn_close: 'Đóng',
      btn_save: 'Lưu',
      btn_back: 'Quay lại',
      btn_next: 'Tiếp theo',
      btn_resume: 'Tiếp tục',
      btn_new_game: 'Ván chơi mới',
      btn_give_up: 'Bỏ cuộc',
      confirm_title: 'Xác nhận',
      confirm_default_msg: 'Bạn có chắc chắn muốn thực hiện?',

      // Splash Screen
      splash_title_welcome: 'Chào mừng bạn đến với<br>thế giới <span class="gradient-text">Sudoku</span>',
      splash_subtitle: 'Rèn luyện tư duy & sự tập trung mỗi ngày',
      splash_btn_explore: 'Khám phá ngay',

      // Lobby / Home
      home_title: 'Sudoku cổ điển',
      home_desc: 'Trò chơi trí tuệ kinh điển - điền số, rèn logic, chinh phục mọi thử thách',
      home_btn_how_to_play: 'Cách chơi',
      home_btn_start: 'Bắt đầu thử thách',
      home_btn_continue: 'Tiếp tục ván đang chơi',
      home_btn_abandon: 'Bỏ cuộc / hủy ván',
      home_abandon_confirm_title: 'Bỏ cuộc',
      home_abandon_confirm_msg: 'Ván đang chơi sẽ bị xóa. Bạn có chắc chắn muốn bỏ cuộc?',
      home_quick_play_title: 'Ván chơi nhanh',
      home_quick_easy_desc: 'Khởi động thư giãn',
      home_quick_medium_desc: 'Rèn luyện logic',
      home_quick_hard_desc: 'Thử thách đỉnh cao',
      home_daily_title: 'Thử thách mỗi ngày',
      home_daily_subtitle_unplayed: 'Chưa hoàn thành hôm nay',
      home_daily_subtitle_completed: 'Đã hoàn thành xuất sắc',
      home_daily_cta: 'Chơi ngay',

      // Daily Challenge
      daily_title: 'Thử thách hàng ngày',
      daily_desc: 'Mỗi ngày một thử thách mới - thu thập sao vàng và nâng cấp cúp tháng',
      daily_btn_play: 'Chơi',
      daily_share_btn: 'Chia sẻ kết quả',
      daily_not_unlocked: 'Chưa mở',
      daily_day_sun: 'CN',
      daily_day_mon: 'HAI',
      daily_day_tue: 'BA',
      daily_day_wed: 'TƯ',
      daily_day_thu: 'NĂM',
      daily_day_fri: 'SÁU',
      daily_day_sat: 'BẢY',
      daily_month_prefix: 'Tháng ',
      daily_status_completed: 'Đã hoàn thành',
      daily_status_unplayed: 'Chưa giải',
      daily_countdown_prefix: 'Còn ',
      daily_toast_copied: 'Đã sao chép kết quả thử thách vào bộ nhớ tạm!',
      daily_info_title: 'Luật thử thách hàng ngày',
      daily_rules_title: 'Luật thử thách hàng ngày',
      daily_info_content: '• Mỗi ngày mở khóa 1 thử thách Sudoku mới.\n• Chọn bất kỳ ngày nào trên lịch để giải và nhận sao vàng.\n• Đạt mốc 7, 14, 21 ngày và trọn tháng để nâng cấp cúp.',
      daily_rules_body: '• Mỗi ngày mở khóa 1 thử thách Sudoku mới.\n• Chọn bất kỳ ngày nào trên lịch để giải và nhận sao vàng.\n• Đạt mốc 7, 14, 21 ngày và trọn tháng để nâng cấp cúp.',
      daily_milestone_week1: 'Tuần 1: Cúp đồng (7 ngày)',
      daily_milestone_week2: 'Tuần 2: Cúp bạc (14 ngày)',
      daily_milestone_week3: 'Tuần 3: Cúp vàng (21 ngày)',
      daily_milestone_week4: 'Trọn tháng: Vương miện bạch kim',
      daily_trophy_tier_none: 'Tinh thể chờ đánh thức',
      daily_trophy_tier_bronze: 'Cúp khiên đồng nguyệt quế',
      daily_trophy_tier_silver: 'Bình bạc đôi cánh tinh anh',
      daily_trophy_tier_gold: 'Tháp ba ngôi sao hoàng kim',
      daily_trophy_tier_platinum: 'Vương miện pha lê bạch kim',
      daily_season_spring: 'Dấu ấn mùa xuân',
      daily_season_summer: 'Dấu ấn mùa hạ',
      daily_season_autumn: 'Dấu ấn mùa thu',
      daily_season_winter: 'Dấu ấn mùa đông',
      btn_back_to_daily: 'Về lịch thử thách',
      btn_retry_daily: 'Thử lại ngày này',
      daily_continue_prefix: 'Thử thách',

      // Navigation Dock
      nav_home: 'Trang chủ',
      nav_daily: 'Thử thách ngày',
      nav_variants: 'Biến thể',
      nav_profile: 'Hồ sơ',

      // Variants Tab
      variants_title: 'Khám phá biến thể',
      variants_desc: 'Các phiên bản nâng cao dành cho những kỳ thủ đam mê thử thách',
      variants_badge_coming_soon: 'Sắp ra mắt',
      variant_killer_name: 'Killer Sudoku',
      variant_killer_desc: 'Lồng nét đứt với tổng ở góc. Kết hợp Sudoku và phép cộng!',
      variant_diagonal_name: 'Sudoku đường chéo',
      variant_diagonal_desc: 'Hai đường chéo chính cũng phải chứa 1-9 không trùng lặp.',
      variant_samurai_name: 'Samurai Sudoku',
      variant_samurai_desc: '5 bảng Sudoku chồng lên nhau tạo hình chữ thập khổng lồ.',
      variant_jigsaw_name: 'Jigsaw Sudoku',
      variant_jigsaw_desc: 'Các vùng có hình dạng bất quy tắc thay vì khối 3×3 tiêu chuẩn.',
      variant_btn_rules: 'Xem luật chơi',
      variant_rules_title: 'Luật chơi biến thể',
      variant_killer_full_rules: 'Điền số không trùng lặp vào từng lồng nét đứt sao cho tổng các ô bằng con số ở góc.',
      variant_diagonal_full_rules: 'Điền số 1-9 không trùng lặp trên từng hàng, cột, khối 3×3 và cả hai đường chéo chính.',
      variant_samurai_full_rules: 'Giải 5 bảng Sudoku 9×9 ghép thành hình chữ thập, trong đó 4 bảng góc giao nhau với bảng giữa.',
      variant_jigsaw_full_rules: 'Điền số 1-9 không trùng lặp vào từng hàng, cột và các vùng 9 ô bất quy tắc.',

      // Profile Tab
      profile_default_name: 'Kỳ thủ Sudoku',
      profile_btn_edit_name: 'Đổi tên',
      profile_btn_settings: 'Cài đặt',
      profile_btn_zodiac: 'Chủ đề cung hoàng đạo',
      profile_name_placeholder: 'Nhập tên mới…',

      // 12 Zodiac Themes
      zodiac_modal_title: '12 cung hoàng đạo',
      zodiac_modal_subtitle: 'Chọn thẻ Hồ sơ và bảng màu đồng bộ cho cả 4 sảnh',
      zodiac_unlocked_badge: 'Đang mở khóa tất cả',
      zodiac_unlocked_count: 'Đã mở khóa {count}/12',
      zodiac_locked_name: '???',
      zodiac_locked_hint: 'Bí ẩn chưa thức tỉnh',
      zodiac_progress_gemini: 'Dễ {e}/8 • TB {m}/8 • Khó {h}/8',
      zodiac_unlock_kicker: 'Bí mật chòm sao',
      zodiac_unlock_title: 'Bạn đã đánh thức chòm sao {name}!',
      zodiac_unlock_desc: 'Thẻ Hồ sơ và bảng màu {name} đã được mở khóa cho toàn bộ 4 sảnh.',
      zodiac_unlock_btn_apply: 'Áp dụng ngay',
      zodiac_unlock_btn_later: 'Để sau',
      zodiac_whisper_aries: 'Ngọn lửa tiên phong đang rực cháy - chuỗi chiến thắng bất bại liên tiếp trong cùng một ngày sẽ đánh thức nó.',
      zodiac_whisper_taurus: 'Sức mạnh của đất nằm ở sự tích lũy bền bỉ - hãy ghi dấu chiến thắng trong phần lớn số ngày của mùa này.',
      zodiac_whisper_gemini: 'Ngọn gió song sinh tôn vinh sự cân bằng đa sắc - hãy chinh phục đều cả ba cấp độ trong mùa này mà không cần gợi ý.',
      zodiac_whisper_cancer: 'Ánh trăng lặng lẽ soi sáng tâm trí tĩnh tại - những chiến thắng không một vết lỗi trong đêm khuya đang chờ bạn.',
      zodiac_whisper_leo: 'Vầng dương hoàng kim dành cho những bước đi thần tốc - hãy hoàn thành nhiều ván cờ với tốc độ tối đa x2.0.',
      zodiac_whisper_virgo: 'Sự tinh khiết không chấp nhận tì vết - hãy giành những trận thắng hoàn hảo không lỗi, không gợi ý và không bút chì nhanh.',
      zodiac_whisper_libra: 'Cán cân gió thu tôn vinh sự độc lập - tích lũy chiến thắng mùa này không dùng Gợi ý hay Bút chì nhanh (sai sót vẫn được tha thứ).',
      zodiac_whisper_scorpio: 'Ánh sáng ruby chỉ lóe lên nơi vực sâu tưởng chừng đã khép lại - hãy xoay chuyển cục diện từ khoảnh khắc mong manh nhất.',
      zodiac_whisper_sagittarius: 'Mũi tên tinh tú đòi hỏi sự sắc bén ở độ khó cao - tích lũy những ván thắng Trung bình hoặc Khó với chuỗi điền đúng thật dài.',
      zodiac_whisper_capricorn: 'Đỉnh núi đá phiến chỉ cúi đầu trước bản lĩnh - những chiến thắng ở độ khó Khó mùa này đang cất giữ một bí mật.',
      zodiac_whisper_aquarius: 'Dòng chảy vị lai không quay đầu nhìn lại - hãy bật Tia chớp từ nước đi đầu tiên đến hết ván mà không dùng Hoàn tác hay Gợi ý.',
      zodiac_whisper_pisces: 'Lắng nghe trực giác như mặt nước phẳng lặng - thắng những ván cờ không ghi chú, không bút chì nhanh và không gợi ý.',
      zodiac_auto_title: 'Tự động theo cung tháng hiện tại',
      zodiac_auto_desc: 'Tự đổi bảng màu theo ngày hiện tại trên máy',
      zodiac_default_name: 'Mặc định (Serene Sky)',
      zodiac_default_short: 'Mặc định',
      zodiac_default_motif: 'Bầu trời sương mai thanh tĩnh',
      zodiac_el_fire: 'Lửa',
      zodiac_el_earth: 'Đất',
      zodiac_el_air: 'Khí',
      zodiac_el_water: 'Nước',
      zodiac_aries: 'Bạch Dương',
      zodiac_taurus: 'Kim Ngưu',
      zodiac_gemini: 'Song Tử',
      zodiac_cancer: 'Cự Giải',
      zodiac_leo: 'Sư Tử',
      zodiac_virgo: 'Xử Nữ',
      zodiac_libra: 'Thiên Bình',
      zodiac_scorpio: 'Bọ Cạp',
      zodiac_sagittarius: 'Nhân Mã',
      zodiac_capricorn: 'Ma Kết',
      zodiac_aquarius: 'Bảo Bình',
      zodiac_pisces: 'Song Ngư',
      zodiac_motif_aries: 'Bình minh san hô rực rỡ',
      zodiac_motif_taurus: 'Rừng ngọc bích trầm tĩnh',
      zodiac_motif_gemini: 'Ánh mật ong linh hoạt',
      zodiac_motif_cancer: 'Biển đêm ánh trăng thanh',
      zodiac_motif_leo: 'Hổ phách hoàng gia ấm áp',
      zodiac_motif_virgo: 'Ngọc bạc hà tinh khiết',
      zodiac_motif_libra: 'Thạch anh hồng cân bằng',
      zodiac_motif_scorpio: 'Hồng ngọc rượu vang sâu lắng',
      zodiac_motif_sagittarius: 'Oải hương hoàng gia phóng khoáng',
      zodiac_motif_capricorn: 'Đá phiến đỉnh núi vững chãi',
      zodiac_motif_aquarius: 'Cực quang xanh ngọc sáng tạo',
      zodiac_motif_pisces: 'Chàm biển sâu mộng mơ',
      profile_total_time: 'Tổng thời gian: ',
      profile_rank_title: 'Cấp bậc danh hiệu',
      profile_rank_1: 'Nhập môn',
      profile_rank_2: 'Tập sự',
      profile_rank_3: 'Sơ cấp',
      profile_rank_4: 'Thấu suốt',
      profile_rank_5: 'Tinh anh',
      profile_rank_6: 'Chuyên gia',
      profile_rank_7: 'Bậc thầy',
      profile_rank_8: 'Kiện tướng',
      profile_rank_9: 'Huyền thoại Sudoku',
      profile_rank_apprentice: 'Tập sự',
      profile_rank_skilled: 'Thạo việc',
      profile_rank_expert: 'Cao thủ',
      profile_rank_grandmaster: 'Đại kiện tướng',
      profile_rank_pts: 'điểm',
      profile_rank_wins: '{count} trận thắng',
      profile_rank_target: 'Mục tiêu: {target}',
      profile_rank_max: 'Đỉnh cao danh vọng • Đạt cấp tối đa',
      stat_win_rate: 'Tỉ lệ thắng',
      stat_games_won: 'Số trận đã thắng',
      stat_games_played: 'Số trận đã chơi',
      stat_best_score: 'Điểm cao nhất',
      stat_perfect_wins: 'Thắng hoàn hảo',
      stat_current_streak: 'Chuỗi thắng hiện tại',
      stat_best_streak: 'Chuỗi thắng tốt nhất',
      stat_best_time: 'Thời gian nhanh nhất',
      stat_avg_time: 'Thời gian trung bình',
      profile_group_achievements: 'Chiến tích thi đấu',
      profile_group_time: 'Kỷ lục thời gian',

      // Difficulties
      diff_easy: 'Dễ',
      diff_medium: 'Trung bình',
      diff_hard: 'Khó',
      diff_modal_title: 'Chọn độ khó',
      diff_easy_clues: 'Khởi động thư giãn',
      diff_easy_sub: 'Phù hợp người mới bắt đầu',
      diff_medium_clues: 'Rèn luyện logic',
      diff_medium_sub: 'Thử thách vừa phải',
      diff_hard_clues: 'Thử thách đỉnh cao',
      diff_hard_sub: 'Độ khó cao, đòi hỏi tư duy sâu',

      // Gameplay Screen
      game_label_difficulty: 'Độ khó',
      game_label_score: 'Điểm',
      game_label_mistakes: 'Lỗi',
      game_label_time: 'Thời gian',
      game_label_give_up: 'Bỏ cuộc',
      game_paused_title: 'Tạm dừng',
      game_paused_instruction: 'Nhấn Space để tiếp tục',
      btn_pause_tooltip: 'Tạm dừng [Space]',
      btn_resume_tooltip: 'Tiếp tục [Space]',
      game_streak_warning: 'Cảnh báo chuỗi sai',
      tool_undo: 'Hoàn tác',
      tool_undo_title: 'Hoàn tác (Ctrl+Z)',
      tool_erase: 'Xóa',
      tool_erase_title: 'Xóa (Backspace)',
      tool_fast_fill: 'Tia chớp',
      tool_fast_fill_title: 'Chế độ Tia chớp (F)',
      tool_auto_notes: 'Bút chì nhanh',
      tool_auto_notes_title: 'Bút chì nhanh (A)',
      tool_notes: 'Ghi chú',
      tool_notes_title: 'Ghi chú (N)',
      tool_hint: 'Gợi ý',
      tool_hint_title: 'Gợi ý thông minh (H)',
      in_game_new_game_confirm_title: 'Ván chơi mới',
      in_game_new_game_confirm_msg: 'Bạn có muốn bắt đầu ván mới không? (Ván hiện tại sẽ bị hủy)',
      in_game_give_up_confirm_title: 'Bỏ cuộc',
      in_game_give_up_confirm_msg: 'Ván này sẽ được tính là thua. Bạn có chắc chắn?',

      // Game Over / Victory Modal
      gameover_win_title: 'Chiến thắng!',
      gameover_win_subtitle: 'Bạn đã hoàn thành bảng Sudoku!',
      gameover_giveup_title: 'Đã bỏ cuộc',
      gameover_giveup_subtitle: 'Bảng tổng kết điểm ván đấu:',
      gameover_streak_title: 'Hết lượt sai liên tiếp!',
      gameover_streak_subtitle: 'Ván đấu kết thúc do mắc {maxStreak} lỗi sai liên tiếp.',
      gameover_lose_title: 'Thất bại!',
      gameover_lose_subtitle: 'Đã vượt quá giới hạn 3 lỗi sai cho phép.',
      breakdown_base_score: 'Điểm cơ bản',
      breakdown_combo_bonus: 'Thưởng combo',
      breakdown_perfect_bonus: 'Thắng hoàn hảo',
      breakdown_time_multiplier: 'Hệ số thời gian',
      breakdown_hint_penalty: 'Trừ điểm gợi ý',
      breakdown_wrong_penalty: 'Trừ điểm chuỗi sai',
      breakdown_auto_notes_penalty: 'Trừ điểm bút chì nhanh',
      breakdown_final_score: 'Tổng điểm đạt được',
      breakdown_time: 'Thời gian hoàn thành',
      breakdown_mistakes: 'Số lỗi vi phạm',
      btn_play_again: 'Ván mới',
      btn_back_lobby: 'Về sảnh chính',

      // Revive Modal (3 Mistakes)
      revive_title: 'Bạn đã mắc 3 lỗi!',
      revive_desc: 'Dùng điểm trận đấu để giảm lỗi về 2/3 và chơi tiếp.',
      revive_current_score: 'Điểm trận hiện có:',
      revive_cost: 'Chi phí tiếp tục:',
      revive_remaining_score: 'Điểm còn lại:',
      revive_note: 'Sau khi bù điểm, lỗi sai giảm về 2/3 (thêm 1 cơ hội).',
      revive_btn_continue: 'Bù điểm & chơi tiếp',
      revive_btn_giveup: 'Chấp nhận thua',
      revive_insufficient: 'Không đủ điểm trận đấu để tiếp tục.',

      // Buy Hint Modal (Mastery Points)
      buy_hint_title: 'Đổi thêm gợi ý',
      buy_hint_desc: 'Dùng Điểm Hồ Sơ vĩnh viễn để mở thêm 1 ô gợi ý.',
      buy_hint_current_points: 'Điểm Hồ Sơ hiện có:',
      buy_hint_cost: 'Chi phí đổi:',
      buy_hint_remaining_points: 'Điểm còn lại:',
      buy_hint_btn_confirm: 'Đổi gợi ý',
      buy_hint_btn_cancel: 'Hủy',
      buy_hint_insufficient: 'Không đủ điểm Hồ Sơ để đổi thêm gợi ý.',

      // Tutorial Modal (3 Trang Tĩnh Trực Quan)
      tut_title: 'Cách chơi Sudoku',
      tut_step1_title: '1. Quy tắc cơ bản (Hàng, Cột & Khối 3×3)',
      tut_step1_desc: 'Mỗi <strong>hàng ngang</strong>, <strong>cột dọc</strong> và mỗi <strong>khối 3×3</strong> đều phải chứa đủ các chữ số từ 1 đến 9 mà <strong>không được trùng lặp</strong>.',
      tut_step2_title: '2. Chế độ Tia chớp (Lightning)',
      tut_step2_desc: 'Phím tắt <code>F</code>. Chọn 1 số để khóa, rồi nhấn liên tiếp vào các ô trống để điền nhanh.',
      tut_step3_title: '3. Bút chì nhanh (Auto Notes)',
      tut_step3_desc: 'Phím tắt <code>A</code>. Tự điền toàn bộ số khả dĩ vào các ô trống. Nhấn lại bất kỳ lúc nào để tắt và xóa ghi chú.',
      tut_btn_start_play: 'Bắt đầu chơi!',

      // Settings Modal
      settings_title: 'Cài đặt hệ thống',
      settings_grp_appearance: 'Giao diện & ngôn ngữ',
      settings_lang_title: 'Ngôn ngữ',
      settings_lang_desc: 'Chọn ngôn ngữ hiển thị',
      settings_theme_title: 'Chế độ giao diện',
      settings_theme_desc: 'Chuyển đổi giao diện Sáng / Tối',
      settings_theme_light: 'Sáng',
      settings_theme_dark: 'Tối',
      settings_zodiac_title: 'Chủ đề cung hoàng đạo',
      settings_zodiac_desc: 'Đổi màu nền 4 sảnh và thẻ Hồ sơ theo 12 cung',
      settings_zodiac_btn: 'Chọn cung',
      settings_grp_audio: 'Âm thanh & hiệu ứng',
      settings_sound_title: 'Hiệu ứng âm thanh',
      settings_sound_desc: 'Bật hoặc tắt âm thanh trò chơi',
      settings_grp_gameplay: 'Hỗ trợ giải đố',
      settings_autoclear_title: 'Tự động xóa ghi chú',
      settings_autoclear_desc: 'Tự động xóa số ghi chú ở hàng, cột và khối khi điền đúng',
      settings_same_num_title: 'Làm nổi bật số giống nhau',
      settings_same_num_desc: 'Làm nổi bật các ô có cùng chữ số',
      settings_mistakes_title: 'Cảnh báo lỗi ngay lập tức',
      settings_mistakes_desc: 'Báo đỏ khi điền số sai',
      settings_fastfill_title: 'Tự động bật chế độ Tia chớp',
      settings_fastfill_desc: 'Luôn bật Tia chớp khi bắt đầu ván mới',
      settings_grp_data: 'Sao lưu & khôi phục dữ liệu',
      settings_export_title: 'Xuất dữ liệu trò chơi',
      settings_export_desc: 'Tải tệp sao lưu dữ liệu (.json) về máy',
      settings_export_btn: 'Xuất dữ liệu',
      settings_import_title: 'Nhập dữ liệu trò chơi',
      settings_import_desc: 'Khôi phục dữ liệu từ tệp sao lưu (.json)',
      settings_import_btn: 'Nhập tệp',
      settings_import_confirm_title: 'Khôi phục dữ liệu',
      settings_import_confirm_msg: 'Nhập dữ liệu từ tệp này sẽ ghi đè toàn bộ tiến trình, lịch sử đấu và cài đặt hiện tại trên máy. Bạn có chắc chắn muốn tiếp tục?',
      settings_grp_danger: 'Vùng nguy hiểm & dữ liệu',
      settings_reset_title: 'Đặt lại toàn bộ dữ liệu',
      settings_reset_desc: 'Xóa toàn bộ tiến trình, thống kê và đưa game về mặc định',
      settings_reset_btn: 'Xóa dữ liệu',
      settings_reset_confirm_title: 'Xóa dữ liệu',
      settings_reset_confirm_msg: 'Bạn có chắc chắn muốn xóa toàn bộ lịch sử đấu, thời gian chơi và đưa game về trạng thái ban đầu?',

      // Toast Notifications & Sound Prompts
      toast_sound_on: 'Đã bật âm thanh',
      toast_sound_off: 'Đã tắt âm thanh',
      toast_name_saved: 'Đổi tên thành công!',
      toast_data_reset: 'Đã xóa toàn bộ dữ liệu thành công!',
      toast_export_success: 'Đã xuất dữ liệu sao lưu thành công!',
      toast_export_failed: 'Có lỗi khi tạo tệp sao lưu!',
      toast_import_success: 'Đã khôi phục dữ liệu thành công!',
      toast_import_invalid: 'Tệp dữ liệu không hợp lệ hoặc bị lỗi định dạng!',
      toast_import_failed: 'Lỗi khi đọc tệp sao lưu!',
      toast_settings_saved: 'Đã lưu cài đặt',
      toast_zodiac_changed: 'Đã áp dụng chủ đề: {name}',
      toast_zodiac_progress: 'Ánh sao đang dần thức tỉnh... ({progress})',
      toast_zodiac_aries_reset: 'Ngọn lửa vừa vụt tắt - chuỗi trở về 0',
      toast_zodiac_auto_pending: 'Đã bật tự động: sẽ áp dụng khi bạn mở khóa cung tháng này',
      toast_no_hints: 'Không còn gợi ý nào!',
      toast_hint_used: 'Đã tự động điền 1 số gợi ý',
      toast_undo_penalty: 'Hoàn tác sẽ trừ điểm combo hiện tại!',
      sound_mute: 'Tắt âm thanh',
      sound_unmute: 'Bật âm thanh',

      // Mobile Notice
      mobile_notice_badge: 'Tối ưu cho máy tính',
      mobile_notice_title: 'Trải nghiệm tốt nhất trên máy tính',
      mobile_notice_desc: 'Trò chơi được thiết kế cho màn hình máy tính (PC / Laptop) với thao tác chuột và bàn phím.',
      mobile_notice_note: 'Hãy mở trên máy tính để có trải nghiệm thoải mái nhất.',
      mobile_notice_spec: 'Độ phân giải khuyến nghị: 1280 × 720 trở lên',
      mobile_notice_dismiss: 'Tôi hiểu rồi, vẫn tiếp tục xem'
    },

    en: {
      // General & Common
      app_title: 'Sudoku - Brain Training & Logic',
      brand_name: 'Sudoku Web',
      btn_cancel: 'Cancel',
      btn_confirm: 'Confirm',
      btn_got_it: 'Got it',
      btn_close: 'Close',
      btn_save: 'Save',
      btn_back: 'Back',
      btn_next: 'Next',
      btn_resume: 'Resume',
      btn_new_game: 'New Game',
      btn_give_up: 'Give Up',
      confirm_title: 'Confirm',
      confirm_default_msg: 'Are you sure you want to proceed?',

      // Splash Screen
      splash_title_welcome: 'Welcome to the world of<br><span class="gradient-text">Sudoku</span>',
      splash_subtitle: 'Sharpen your logic & daily focus',
      splash_btn_explore: 'Explore Now',

      // Lobby / Home
      home_title: 'Classic Sudoku',
      home_desc: 'The timeless logic puzzle - fill digits, sharpen reasoning, conquer every challenge',
      home_btn_how_to_play: 'How to Play',
      home_btn_start: 'Start Challenge',
      home_btn_continue: 'Continue Game',
      home_btn_abandon: 'Abandon Game',
      home_abandon_confirm_title: 'Abandon Game',
      home_abandon_confirm_msg: 'The current game will be lost. Are you sure you want to abandon?',
      home_quick_play_title: 'Quick play',
      home_quick_easy_desc: 'Relaxing warmup',
      home_quick_medium_desc: 'Logic training',
      home_quick_hard_desc: 'Ultimate challenge',
      home_daily_title: 'Daily challenge',
      home_daily_subtitle_unplayed: 'Today puzzle ready',
      home_daily_subtitle_completed: 'Completed today',
      home_daily_cta: 'Play now',

      // Daily Challenge
      daily_title: 'Daily Challenge',
      daily_desc: 'A new challenge every day - collect stars and upgrade your monthly trophy',
      daily_btn_play: 'Play',
      daily_share_btn: 'Share Result',
      daily_not_unlocked: 'Locked',
      daily_day_sun: 'SUN',
      daily_day_mon: 'MON',
      daily_day_tue: 'TUE',
      daily_day_wed: 'WED',
      daily_day_thu: 'THU',
      daily_day_fri: 'FRI',
      daily_day_sat: 'SAT',
      daily_month_prefix: 'Month ',
      daily_status_completed: 'Completed',
      daily_status_unplayed: 'Unsolved',
      daily_countdown_prefix: 'Left: ',
      daily_toast_copied: 'Challenge result copied to clipboard!',
      daily_info_title: 'Daily Challenge Rules',
      daily_rules_title: 'Daily Challenge Rules',
      daily_info_content: '• Unlock a new Sudoku puzzle every day.\n• Pick any unlocked day on the calendar to play and earn stars.\n• Reach 7, 14, 21 days, and the full month to upgrade your trophy.',
      daily_rules_body: '• Unlock a new Sudoku puzzle every day.\n• Pick any unlocked day on the calendar to play and earn stars.\n• Reach 7, 14, 21 days, and the full month to upgrade your trophy.',
      daily_milestone_week1: 'Week 1: Bronze Trophy (7 days)',
      daily_milestone_week2: 'Week 2: Silver Trophy (14 days)',
      daily_milestone_week3: 'Week 3: Gold Trophy (21 days)',
      daily_milestone_week4: 'Full month: Platinum Crown',
      daily_trophy_tier_none: 'Dormant crystal',
      daily_trophy_tier_bronze: 'Bronze laurel chalice',
      daily_trophy_tier_silver: 'Silver winged amphora',
      daily_trophy_tier_gold: 'Golden triple-star spire',
      daily_trophy_tier_platinum: 'Platinum crystal crown',
      daily_season_spring: 'Spring blossom crest',
      daily_season_summer: 'Summer sun crest',
      daily_season_autumn: 'Autumn leaf crest',
      daily_season_winter: 'Winter crystal crest',
      btn_back_to_daily: 'Back to calendar',
      btn_retry_daily: 'Retry this day',
      daily_continue_prefix: 'Daily',

      // Navigation Dock
      nav_home: 'Home',
      nav_daily: 'Daily Challenge',
      nav_variants: 'Variants',
      nav_profile: 'Profile',

      // Variants Tab
      variants_title: 'Explore Variants',
      variants_desc: 'Advanced editions tailored for passionate puzzle solvers',
      variants_badge_coming_soon: 'Coming Soon',
      variant_killer_name: 'Killer Sudoku',
      variant_killer_desc: 'Dotted cages with corner sums. A fusion of Sudoku and arithmetic!',
      variant_diagonal_name: 'Diagonal Sudoku',
      variant_diagonal_desc: 'Both main diagonals must also contain 1-9 without duplicates.',
      variant_samurai_name: 'Samurai Sudoku',
      variant_samurai_desc: '5 overlapping Sudoku grids forming a giant cross puzzle.',
      variant_jigsaw_name: 'Jigsaw Sudoku',
      variant_jigsaw_desc: 'Irregular nonomino shapes instead of standard 3×3 blocks.',
      variant_btn_rules: 'View rules',
      variant_rules_title: 'Variant rules',
      variant_killer_full_rules: 'Fill each dotted cage with non-repeating digits that add up to the corner total.',
      variant_diagonal_full_rules: 'Fill digits 1-9 without duplicates in every row, column, 3×3 box, and both main diagonals.',
      variant_samurai_full_rules: 'Solve 5 overlapping 9×9 Sudoku grids arranged in a cross sharing corner 3×3 boxes.',
      variant_jigsaw_full_rules: 'Fill digits 1-9 without duplicates in every row, column, and irregular 9-cell region.',

      // Profile Tab
      profile_default_name: 'Sudoku Player',
      profile_btn_edit_name: 'Edit name',
      profile_btn_settings: 'Settings',
      profile_btn_zodiac: 'Zodiac theme',
      profile_name_placeholder: 'Enter new name…',

      // 12 Zodiac Themes
      zodiac_modal_title: '12 Zodiac themes',
      zodiac_modal_subtitle: 'Choose a Profile card and theme palette for all 4 lobbies',
      zodiac_unlocked_badge: 'All unlocked',
      zodiac_unlocked_count: 'Unlocked {count}/12',
      zodiac_locked_name: '???',
      zodiac_locked_hint: 'Mystery awaiting awakening',
      zodiac_progress_gemini: 'Easy {e}/8 • Med {m}/8 • Hard {h}/8',
      zodiac_unlock_kicker: 'Celestial secret',
      zodiac_unlock_title: 'You awakened {name}!',
      zodiac_unlock_desc: 'The {name} Profile card and theme palette are now unlocked across all 4 lobbies.',
      zodiac_unlock_btn_apply: 'Apply now',
      zodiac_unlock_btn_later: 'Later',
      zodiac_whisper_aries: 'A pioneering flame burns bright - an unbroken streak of victories within a single day will awaken it.',
      zodiac_whisper_taurus: 'The strength of earth lies in steady accumulation - mark victories across most days of this season.',
      zodiac_whisper_gemini: 'Twin winds honor versatile minds - conquer all three difficulties evenly this season without a single hint.',
      zodiac_whisper_cancer: 'Moonlight guides serene minds - spotless zero-mistake victories deep in the night await you.',
      zodiac_whisper_leo: 'The golden sun rewards swift mastery - claim victories at peak x2.0 speed throughout this season.',
      zodiac_whisper_virgo: 'Purity leaves no trace of flaw - earn spotless zero-mistake victories with no hints and no auto notes.',
      zodiac_whisper_libra: 'Autumn scales honor free thought - gather victories this season without Hints or Auto Notes (mistakes are forgiven).',
      zodiac_whisper_scorpio: 'The ruby gleam awakens only at the edge of collapse - turn the tide when defeat seems all but certain.',
      zodiac_whisper_sagittarius: 'A starlit arrow demands precision under pressure - gather Medium or Hard victories with long unbroken streaks.',
      zodiac_whisper_capricorn: 'The alpine peak yields only to grit - victories on Hard difficulty this season hold a hidden reward.',
      zodiac_whisper_aquarius: 'Future currents never look back - keep Lightning mode active from the very first move with no Undo or Hints.',
      zodiac_whisper_pisces: 'Trust your intuition like still water - win games with no notes, no auto notes, and no hints.',
      zodiac_auto_title: 'Auto-match current month sign',
      zodiac_auto_desc: 'Automatically switch palette based on today date',
      zodiac_default_name: 'Default (Serene Sky)',
      zodiac_default_short: 'Default',
      zodiac_default_motif: 'Calm morning sky',
      zodiac_el_fire: 'Fire',
      zodiac_el_earth: 'Earth',
      zodiac_el_air: 'Air',
      zodiac_el_water: 'Water',
      zodiac_aries: 'Aries',
      zodiac_taurus: 'Taurus',
      zodiac_gemini: 'Gemini',
      zodiac_cancer: 'Cancer',
      zodiac_leo: 'Leo',
      zodiac_virgo: 'Virgo',
      zodiac_libra: 'Libra',
      zodiac_scorpio: 'Scorpio',
      zodiac_sagittarius: 'Sagittarius',
      zodiac_capricorn: 'Capricorn',
      zodiac_aquarius: 'Aquarius',
      zodiac_pisces: 'Pisces',
      zodiac_motif_aries: 'Radiant coral dawn',
      zodiac_motif_taurus: 'Calm emerald sage',
      zodiac_motif_gemini: 'Lively honey gold',
      zodiac_motif_cancer: 'Serene moonlit sky',
      zodiac_motif_leo: 'Warm royal amber',
      zodiac_motif_virgo: 'Pure porcelain mint',
      zodiac_motif_libra: 'Balanced rose quartz',
      zodiac_motif_scorpio: 'Deep ruby burgundy',
      zodiac_motif_sagittarius: 'Free-spirited royal lavender',
      zodiac_motif_capricorn: 'Steadfast alpine slate',
      zodiac_motif_aquarius: 'Creative aurora cyan',
      zodiac_motif_pisces: 'Dreamy deep indigo',
      profile_total_time: 'Total Play Time: ',
      profile_rank_title: 'Player Rank',
      profile_rank_1: 'Novice',
      profile_rank_2: 'Apprentice',
      profile_rank_3: 'Adept',
      profile_rank_4: 'Skilled',
      profile_rank_5: 'Tactician',
      profile_rank_6: 'Expert',
      profile_rank_7: 'Master',
      profile_rank_8: 'Grandmaster',
      profile_rank_9: 'Sudoku Legend',
      profile_rank_apprentice: 'Apprentice',
      profile_rank_skilled: 'Skilled',
      profile_rank_expert: 'Expert',
      profile_rank_grandmaster: 'Grandmaster',
      profile_rank_pts: 'pts',
      profile_rank_wins: '{count} wins',
      profile_rank_target: 'Target: {target}',
      profile_rank_max: 'Peak of Mastery • Max Rank Achieved',
      stat_win_rate: 'Win Rate',
      stat_games_won: 'Games Won',
      stat_games_played: 'Games Played',
      stat_best_score: 'High Score',
      stat_perfect_wins: 'Perfect Wins',
      stat_current_streak: 'Current Streak',
      stat_best_streak: 'Best Streak',
      stat_best_time: 'Best Time',
      stat_avg_time: 'Average Time',
      profile_group_achievements: 'Match achievements',
      profile_group_time: 'Time records',

      // Difficulties
      diff_easy: 'Easy',
      diff_medium: 'Medium',
      diff_hard: 'Hard',
      diff_modal_title: 'Select Difficulty',
      diff_easy_clues: 'Relaxing warmup',
      diff_easy_sub: 'Great for beginners',
      diff_medium_clues: 'Logic training',
      diff_medium_sub: 'Balanced challenge',
      diff_hard_clues: 'Ultimate challenge',
      diff_hard_sub: 'High difficulty with deep reasoning',

      // Gameplay Screen
      game_label_difficulty: 'Difficulty',
      game_label_score: 'Score',
      game_label_mistakes: 'Mistakes',
      game_label_time: 'Time',
      game_label_give_up: 'Give Up',
      game_paused_title: 'Paused',
      game_paused_instruction: 'Press Space to resume',
      btn_pause_tooltip: 'Pause [Space]',
      btn_resume_tooltip: 'Resume [Space]',
      game_streak_warning: 'Mistake Streak Warning',
      tool_undo: 'Undo',
      tool_undo_title: 'Undo (Ctrl+Z)',
      tool_erase: 'Erase',
      tool_erase_title: 'Erase (Backspace)',
      tool_fast_fill: 'Lightning',
      tool_fast_fill_title: 'Lightning Mode (F)',
      tool_auto_notes: 'Fast Notes',
      tool_auto_notes_title: 'Auto Notes (A)',
      tool_notes: 'Notes',
      tool_notes_title: 'Pencil Notes (N)',
      tool_hint: 'Hint',
      tool_hint_title: 'Smart Hint (H)',
      in_game_new_game_confirm_title: 'New Game',
      in_game_new_game_confirm_msg: 'Do you want to start a new game? (Current game will be abandoned)',
      in_game_give_up_confirm_title: 'Give Up',
      in_game_give_up_confirm_msg: 'This game will count as a loss. Are you sure?',

      // Game Over / Victory Modal
      gameover_win_title: 'Victory!',
      gameover_win_subtitle: 'You have completed the Sudoku board!',
      gameover_giveup_title: 'Game Abandoned',
      gameover_giveup_subtitle: 'Game score breakdown:',
      gameover_streak_title: 'Max Consecutive Mistakes!',
      gameover_streak_subtitle: 'Game over due to {maxStreak} consecutive mistakes.',
      gameover_lose_title: 'Game Over!',
      gameover_lose_subtitle: 'Exceeded the 3-mistake limit.',
      breakdown_base_score: 'Base Score',
      breakdown_combo_bonus: 'Combo Bonus',
      breakdown_perfect_bonus: 'Perfect Win Bonus',
      breakdown_time_multiplier: 'Time Multiplier',
      breakdown_hint_penalty: 'Hint Penalty',
      breakdown_wrong_penalty: 'Mistake Streak Penalty',
      breakdown_auto_notes_penalty: 'Fast Notes Penalty',
      breakdown_final_score: 'Final Score',
      breakdown_time: 'Completion Time',
      breakdown_mistakes: 'Total Mistakes',
      btn_play_again: 'New Game',
      btn_back_lobby: 'Back to Lobby',

      // Revive Modal (3 Mistakes)
      revive_title: '3 Mistakes Reached!',
      revive_desc: 'Spend match points to reduce mistakes to 2/3 and continue.',
      revive_current_score: 'Current match score:',
      revive_cost: 'Cost to continue:',
      revive_remaining_score: 'Remaining score:',
      revive_note: 'Mistakes reduced to 2/3 (giving you 1 more chance).',
      revive_btn_continue: 'Spend & Continue',
      revive_btn_giveup: 'Accept Defeat',
      revive_insufficient: 'Not enough match points to continue.',

      // Buy Hint Modal (Mastery Points)
      buy_hint_title: 'Get Extra Hint',
      buy_hint_desc: 'Spend Profile points to reveal 1 hint cell.',
      buy_hint_current_points: 'Current Profile points:',
      buy_hint_cost: 'Cost to exchange:',
      buy_hint_remaining_points: 'Remaining points:',
      buy_hint_btn_confirm: 'Exchange Hint',
      buy_hint_btn_cancel: 'Cancel',
      buy_hint_insufficient: 'Not enough Profile points to exchange for a hint.',

      // Tutorial Modal (3 Static Visual Steps)
      tut_title: 'How to Play Sudoku',
      tut_step1_title: '1. Basic Rules (Row, Column & 3×3 Box)',
      tut_step1_desc: 'Every <strong>row</strong>, <strong>column</strong>, and <strong>3×3 box</strong> must contain digits 1 through 9 with <strong>no duplicates</strong>.',
      tut_step2_title: '2. Lightning Mode (Fast-Fill)',
      tut_step2_desc: 'Shortcut <code>F</code>. Lock a digit on the keypad, then tap empty cells repeatedly to fill fast.',
      tut_step3_title: '3. Auto Notes (Fast Candidates)',
      tut_step3_desc: 'Shortcut <code>A</code>. Auto-fills all valid candidates into empty cells. Toggle off anytime to clear notes.',
      tut_btn_start_play: 'Start Playing!',

      // Settings Modal
      settings_title: 'Game Settings',
      settings_grp_appearance: 'Appearance & Language',
      settings_lang_title: 'Language',
      settings_lang_desc: 'Choose interface language',
      settings_theme_title: 'Theme Mode',
      settings_theme_desc: 'Switch between Light and Dark mode',
      settings_theme_light: 'Light',
      settings_theme_dark: 'Dark',
      settings_zodiac_title: 'Zodiac theme',
      settings_zodiac_desc: 'Change all 4 lobbies and Profile card by Zodiac sign',
      settings_zodiac_btn: 'Choose',
      settings_grp_audio: 'Audio & Effects',
      settings_sound_title: 'Sound Effects',
      settings_sound_desc: 'Enable or disable game audio',
      settings_grp_gameplay: 'Gameplay Helpers',
      settings_autoclear_title: 'Auto-Clear Notes',
      settings_autoclear_desc: 'Remove filled digit from notes in matching row, column & box',
      settings_same_num_title: 'Highlight Duplicate Numbers',
      settings_same_num_desc: 'Highlight all cells sharing the same number',
      settings_mistakes_title: 'Highlight Mistakes Immediately',
      settings_mistakes_desc: 'Show a red outline when placing an invalid digit',
      settings_fastfill_title: 'Auto-enable Lightning Mode',
      settings_fastfill_desc: 'Always activate Lightning Mode when starting a new game',
      settings_grp_data: 'Data Backup & Transfer',
      settings_export_title: 'Export Game Data',
      settings_export_desc: 'Download backup file (.json) to your computer',
      settings_export_btn: 'Export Data',
      settings_import_title: 'Import Game Data',
      settings_import_desc: 'Restore game progress from a backup file (.json)',
      settings_import_btn: 'Import File',
      settings_import_confirm_title: 'Restore Game Data',
      settings_import_confirm_msg: 'Importing data will overwrite your current progress, match history, and settings on this device. Are you sure you want to proceed?',
      settings_grp_danger: 'Danger Zone & Data',
      settings_reset_title: 'Reset All Data',
      settings_reset_desc: 'Clear all progress, stats and reset game to default',
      settings_reset_btn: 'Reset Data',
      settings_reset_confirm_title: 'Reset All Data',
      settings_reset_confirm_msg: 'Are you sure you want to delete all match history, play time, and restore the game to initial state?',

      // Toast Notifications & Sound Prompts
      toast_sound_on: 'Sound enabled',
      toast_sound_off: 'Sound muted',
      toast_name_saved: 'Name updated successfully!',
      toast_data_reset: 'All data has been reset successfully!',
      toast_export_success: 'Game data exported successfully!',
      toast_export_failed: 'Failed to create backup file!',
      toast_import_success: 'Game data restored successfully!',
      toast_import_invalid: 'Invalid or corrupted backup file format!',
      toast_import_failed: 'Failed to read backup file!',
      toast_settings_saved: 'Settings saved',
      toast_zodiac_changed: 'Theme applied: {name}',
      toast_zodiac_progress: 'Starlight is awakening... ({progress})',
      toast_zodiac_aries_reset: 'The flame flickered out - streak reset to 0',
      toast_zodiac_auto_pending: 'Auto-match enabled: activates once this month sign is unlocked',
      toast_no_hints: 'No hints remaining!',
      toast_hint_used: '1 hint cell revealed',
      toast_undo_penalty: 'Undo will reset your current combo streak!',
      sound_mute: 'Mute sound',
      sound_unmute: 'Unmute sound',

      // Mobile Notice
      mobile_notice_badge: 'Optimized for Desktop PC',
      mobile_notice_title: 'Best Experienced on Desktop PC',
      mobile_notice_desc: 'Designed for desktop screens (PC / Laptop) with mouse and keyboard controls.',
      mobile_notice_note: 'Open on a computer for the most comfortable experience.',
      mobile_notice_spec: 'Recommended resolution: 1280 × 720 or higher',
      mobile_notice_dismiss: 'I understand, continue anyway'
    }
  };

  let currentLang = 'vi';

  function init() {
    if (typeof Storage !== 'undefined' && Storage.getLanguage) {
      currentLang = Storage.getLanguage() || 'vi';
    } else {
      currentLang = 'vi';
    }
    document.documentElement.setAttribute('lang', currentLang);
    apply();
  }

  function t(key, params = {}) {
    const dict = translations[currentLang] || translations.vi;
    let str = dict[key] !== undefined ? dict[key] : (translations.vi[key] !== undefined ? translations.vi[key] : key);
    for (const [k, v] of Object.entries(params)) {
      str = str.replace(new RegExp(`\\{${k}\\}`, 'g'), v);
    }
    return str;
  }

  function setLanguage(lang) {
    if (lang !== 'vi' && lang !== 'en') return;
    currentLang = lang;
    if (typeof Storage !== 'undefined' && Storage.setLanguage) {
      Storage.setLanguage(lang);
    }
    document.documentElement.setAttribute('lang', lang);
    apply();

    // Re-render components that have dynamic content
    if (typeof Profile !== 'undefined' && Profile.render) Profile.render();
    if (typeof Variants !== 'undefined') {
      if (typeof Variants.render === 'function') Variants.render();
      else if (typeof Variants.init === 'function') Variants.init();
    }
    if (typeof App !== 'undefined' && typeof App.onLanguageChange === 'function') App.onLanguageChange();
    if (typeof Tutorial !== 'undefined' && Tutorial.updateLanguage) Tutorial.updateLanguage();
    if (typeof UIControls !== 'undefined' && UIControls.updateLanguage) UIControls.updateLanguage();
    if (typeof Sound !== 'undefined' && Sound.updateUI) Sound.updateUI();

    // Update document title
    document.title = t('app_title');
  }

  function getLanguage() {
    return currentLang;
  }

  function apply() {
    // 1. Text / HTML elements with data-i18n
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      const val = t(key);
      if (val !== undefined) {
        if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
          el.value = val;
        } else {
          el.innerHTML = val;
        }
      }
    });

    // 2. Placeholder attributes
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
      const key = el.getAttribute('data-i18n-placeholder');
      const val = t(key);
      if (val !== undefined) el.placeholder = val;
    });

    // 3. Title / aria-label attributes
    document.querySelectorAll('[data-i18n-title]').forEach(el => {
      const key = el.getAttribute('data-i18n-title');
      const val = t(key);
      if (val !== undefined) {
        el.title = val;
        el.setAttribute('aria-label', val);
      }
    });
  }

  return {
    init,
    t,
    setLanguage,
    getLanguage,
    apply,
    translations
  };
})();

