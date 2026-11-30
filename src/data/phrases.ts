import type { Phrase, ScenarioQuestion, SubjectOption } from '../types';

/**
 * Mảng hằng số 10 câu lệnh Tiếng Anh lớp học gốc cho giáo viên Trường TH Lê Kim Lăng.
 * Có thể dễ dàng thêm câu lệnh mới vào mảng này sau này.
 */
export const CORE_PHRASES: readonly Phrase[] = [
  // Nhóm "Khen ngợi"
  {
    id: 'p1',
    category: 'Khen ngợi',
    english: 'Good performance!',
    ipa: '/ɡʊd pəˈfɔːməns/',
    vietnamese: 'Thể hiện tốt lắm!',
    tip: 'Dùng ngay khi học sinh hoàn thành tốt phần trình bày hoặc nhiệm vụ; giơ ngón cái kèm theo.',
  },
  {
    id: 'p2',
    category: 'Khen ngợi',
    english: 'Excellent work!',
    ipa: '/ˈeksələnt wɜːk/',
    vietnamese: 'Làm bài xuất sắc lắm!',
    tip: 'Khen cả lớp hoặc cá nhân sau khi trả lời đúng hoặc làm bài xuất sắc, vỗ tay cùng lúc.',
  },
  {
    id: 'p3',
    category: 'Khen ngợi',
    english: "I'm proud of you!",
    ipa: '/aɪm praʊd əv juː/',
    vietnamese: 'Cô tự hào về em!',
    tip: 'Dùng khi học sinh tiến bộ rõ rệt; nói chậm, nhìn vào mắt học sinh.',
  },
  {
    id: 'p4',
    category: 'Khen ngợi',
    english: 'Good voice and clear!',
    ipa: '/ɡʊd vɔɪs ənd klɪə/',
    vietnamese: 'Nói to và rõ lắm!',
    tip: 'Khen học sinh phát biểu mạnh dạn, rõ ràng.',
  },

  // Nhóm "Động viên"
  {
    id: 'p5',
    category: 'Động viên',
    english: 'Nice try!',
    ipa: '/naɪs traɪ/',
    vietnamese: 'Cố gắng tốt lắm!',
    tip: 'Dùng khi học sinh trả lời chưa đúng nhưng đã dám thử.',
  },
  {
    id: 'p6',
    category: 'Động viên',
    english: "Don't worry. You can do it!",
    ipa: '/dəʊnt ˈwʌri. juː kæn duː ɪt/',
    vietnamese: 'Đừng lo lắng. Em làm được mà!',
    tip: 'Dùng với học sinh rụt rè hoặc đang gặp bài khó; nói nhẹ nhàng, mỉm cười.',
  },

  // Nhóm "Tương tác lớp học"
  {
    id: 'p7',
    category: 'Tương tác lớp học',
    english: 'Are you ready?',
    ipa: '/ɑː juː ˈredi/',
    vietnamese: 'Các em sẵn sàng chưa?',
    tip: 'Dùng trước khi bắt đầu hoạt động hoặc bài mới; chờ học sinh đáp "Yes!".',
  },
  {
    id: 'p8',
    category: 'Tương tác lớp học',
    english: 'Any ideas?',
    ipa: '/ˈeni aɪˈdɪəz/',
    vietnamese: 'Có ý kiến nào không?',
    tip: 'Dùng khi mời học sinh phát biểu, thảo luận nhóm.',
  },
  {
    id: 'p9',
    category: 'Tương tác lớp học',
    english: 'How do you feel?',
    ipa: '/haʊ duː juː fiːl/',
    vietnamese: 'Em cảm thấy thế nào?',
    tip: 'Dùng cuối tiết hoặc khi hỏi thăm cảm xúc học sinh.',
  },
  {
    id: 'p10',
    category: 'Tương tác lớp học',
    english: 'Are you happy?',
    ipa: '/ɑː juː ˈhæpi/',
    vietnamese: 'Các em có vui không?',
    tip: 'Dùng để khuấy động không khí; học sinh trả lời "Yes, we are!".',
  },
] as const;

export const CATEGORY_META: Record<
  Phrase['category'],
  { emoji: string; upperLabel: string; badgeClass: string }
> = {
  'Khen ngợi': {
    emoji: '👏',
    upperLabel: 'KHEN NGỢI',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  'Động viên': {
    emoji: '💪',
    upperLabel: 'ĐỘNG VIÊN',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
  },
  'Tương tác lớp học': {
    emoji: '🙋',
    upperLabel: 'TƯƠNG TÁC LỚP HỌC',
    badgeClass: 'bg-violet-50 text-violet-800 border-violet-200',
  },
  'AI tạo theo bài dạy': {
    emoji: '✨',
    upperLabel: 'AI TẠO THEO BÀI DẠY',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  'Cá nhân tự thêm': {
    emoji: '📝',
    upperLabel: 'CÁ NHÂN TỰ THÊM',
    badgeClass: 'bg-pink-50 text-pink-800 border-pink-200',
  },
};

export const SCENARIO_QUESTIONS: readonly ScenarioQuestion[] = [
  {
    id: 'sc1',
    situation: 'Em Lan vừa trả lời đúng một câu hỏi khó trước cả lớp, cả lớp cùng vỗ tay.',
    correctPhraseId: 'p2',
    optionPhraseIds: ['p2', 'p5', 'p7', 'p9'],
    explanation:
      '"Excellent work!" (Làm bài xuất sắc lắm!) là câu khen tràn đầy năng lượng khi khen học sinh hoàn thành xuất sắc kèm tiếng vỗ tay.',
  },
  {
    id: 'sc2',
    situation: 'Một em học sinh khá rụt rè, đang lo lắng không dám bước lên bảng giải bài tập khó.',
    correctPhraseId: 'p6',
    optionPhraseIds: ['p6', 'p1', 'p8', 'p10'],
    explanation:
      '"Don\'t worry. You can do it!" giúp học sinh bớt hồi hộp và có thêm niềm tin vào bản thân.',
  },
  {
    id: 'sc3',
    situation: 'Cô giáo chuẩn bị bắt đầu trò chơi khởi động đầu giờ và muốn cả lớp tập trung sẵn sàng.',
    correctPhraseId: 'p7',
    optionPhraseIds: ['p7', 'p3', 'p5', 'p4'],
    explanation:
      '"Are you ready?" dùng ngay trước khi bắt đầu hoạt động mới để học sinh đồng thanh hô "Yes!".',
  },
  {
    id: 'sc4',
    situation: 'Cuối tiết học, cô muốn hỏi thăm cảm xúc của các em sau giờ học hôm nay.',
    correctPhraseId: 'p9',
    optionPhraseIds: ['p9', 'p2', 'p7', 'p8'],
    explanation:
      '"How do you feel?" (Em cảm thấy thế nào?) rất ấm áp khi dùng cuối tiết để lắng nghe cảm xúc học sinh.',
  },
  {
    id: 'sc5',
    situation: 'Em Minh vừa hoàn thành xuất sắc phần trình bày nhóm, cô giơ ngón cái khen ngợi.',
    correctPhraseId: 'p1',
    optionPhraseIds: ['p1', 'p6', 'p9', 'p8'],
    explanation:
      '"Good performance!" (Thể hiện tốt lắm!) kết hợp động tác giơ ngón cái tạo ấn tượng khen ngợi trực quan cho học sinh tiểu học.',
  },
  {
    id: 'sc6',
    situation: 'Một bạn trước đây viết chữ chưa đẹp, hôm nay tiến bộ vượt bậc khiến cô vô cùng xúc động.',
    correctPhraseId: 'p3',
    optionPhraseIds: ['p3', 'p7', 'p10', 'p5'],
    explanation:
      '"I\'m proud of you!" (Cô tự hào về em!) mang giá trị khích lệ sâu sắc khi học sinh có sự tiến bộ rõ rệt.',
  },
  {
    id: 'sc7',
    situation: 'Em Nam đứng dậy đọc bài rất dõng dạc, rõ từng chữ để cả lớp cùng nghe.',
    correctPhraseId: 'p4',
    optionPhraseIds: ['p4', 'p6', 'p8', 'p9'],
    explanation:
      '"Good voice and clear!" (Nói to và rõ lắm!) khen đúng vào điểm mạnh phát biểu tự tin của học sinh.',
  },
  {
    id: 'sc8',
    situation: 'Em Hoa xung phong trả lời nhưng kết quả chưa chính xác, cô muốn khen tinh thần dám thử.',
    correctPhraseId: 'p5',
    optionPhraseIds: ['p5', 'p2', 'p7', 'p10'],
    explanation:
      '"Nice try!" (Cố gắng tốt lắm!) giúp học sinh không bị ngại khi trả lời sai mà vẫn hăng hái phát biểu lần sau.',
  },
  {
    id: 'sc9',
    situation: 'Trong giờ thảo luận nhóm, cô muốn mời thêm nhiều cánh tay đóng góp sáng kiến mới.',
    correctPhraseId: 'p8',
    optionPhraseIds: ['p8', 'p1', 'p4', 'p3'],
    explanation:
      '"Any ideas?" (Có ý kiến nào không?) là câu mời gọi cực ngắn, giúp mở rộng thảo luận nhóm rất tự nhiên.',
  },
  {
    id: 'sc10',
    situation: 'Giữa giờ học không khí hơi trầm, cô muốn khuấy động tinh thần để các em hào hứng trở lại.',
    correctPhraseId: 'p10',
    optionPhraseIds: ['p10', 'p5', 'p6', 'p3'],
    explanation:
      '"Are you happy?" (Các em có vui không?) dễ dàng khuấy động lớp học khi cả lớp đồng thanh đáp "Yes, we are!".',
  },
] as const;

export const SUBJECT_OPTIONS: readonly SubjectOption[] = [
  { id: 'toan', icon: '📐', label: 'Môn Toán' },
  { id: 'the-duc', icon: '🏃', label: 'Môn Thể dục/GDTC' },
  { id: 'am-nhac', icon: '🎵', label: 'Môn Âm nhạc' },
  { id: 'mi-thuat', icon: '🎨', label: 'Môn Mĩ thuật' },
  { id: 'tnxh', icon: '🌿', label: 'Môn TN&XH/Khoa học' },
  { id: 'tin-hoc', icon: '💻', label: 'Môn Tin học & Công nghệ' },
  { id: 'tieng-viet', icon: '📖', label: 'Môn Tiếng Việt' },
  { id: 'dao-duc', icon: '🌟', label: 'Môn Đạo đức & HĐTN' },
  { id: 'quan-ly', icon: '🏫', label: 'Quản lý lớp học' },
  { id: 'khen-ngoi', icon: '👏', label: 'Khen ngợi & Động viên' },
] as const;

export const GRADE_OPTIONS: readonly string[] = [
  'Tiểu học Lớp 1-5',
  'Lớp 1',
  'Lớp 2',
  'Lớp 3',
  'Lớp 4',
  'Lớp 5',
] as const;

export const MASCOT_PRAISES: readonly string[] = [
  'Good performance! Thầy/Cô Trường TH Lê Kim Lăng hôm nay tuyệt vời lắm! 🌟',
  'Excellent work! Mỗi ngày một câu Tiếng Anh, học sinh mê tít luôn đó ạ! 👏',
  "Don't worry. You can do it! Cô trò mình cùng luyện chậm rãi nhé! 💪",
  'Good voice and clear! Thầy/Cô tự tin nói to, lớp học sẽ thật vui! 🎤',
  "I'm proud of you! Nỗ lực nhỏ hôm nay tạo niềm vui lớn cho các con! 💙",
  'Are you ready? Bấm loa nghe mẫu và cùng đọc với Robot EMI nhé! 🚀',
  'Nice try! Sai một chút không sao, quan trọng là Thầy/Cô dám thử! ✨',
  'Are you happy? Chúc Thầy/Cô có những tiết dạy thật nhiều tiếng cười! 😊',
] as const;

export function getEmiRankTitle(stars: number): string {
  if (stars >= 30) return 'Giáo viên Đạt chuẩn EMI';
  if (stars >= 10) return 'Giáo viên Giao tiếp EMI';
  return 'Giáo viên Tập sự EMI';
}
