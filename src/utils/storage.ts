import type {
  AppBackupData,
  GeminiModelId,
  Phrase,
  PronunciationHistoryItem,
  SpeechRate,
} from '../types';

const KEYS = {
  SAVED_IDS: 'lkl_emi_saved_ids_v1',
  CUSTOM_PHRASES: 'lkl_emi_custom_phrases_v1',
  STARS: 'lkl_emi_total_stars_v1',
  GAME_SCORE: 'lkl_emi_game_score_v1',
  MASTERED_IDS: 'lkl_emi_mastered_ids_v1',
  REWARDED_MASTERED_IDS: 'lkl_emi_rewarded_mastered_ids_v1',
  SOUND_ENABLED: 'lkl_emi_sound_enabled_v1',
  SPEECH_RATE: 'lkl_emi_speech_rate_v1',
  SCHOOL_LOGO: 'lkl_emi_school_logo_v1',
  GEMINI_API_KEY: 'lkl_emi_gemini_api_key_v1',
  GEMINI_MODEL: 'lkl_emi_gemini_model_v1',
  PRONUNCIATION_HISTORY: 'lkl_emi_pronunciation_history_v1',
  PRACTICE_DATES: 'lkl_emi_practice_dates_v1',
  BEST_BLITZ_SCORE: 'lkl_emi_best_blitz_score_v1',
  BEST_BLITZ_STREAK: 'lkl_emi_best_blitz_streak_v1',
  TEACHER_NAME: 'lkl_emi_teacher_name_v1',
} as const;

const VALID_MODELS: readonly GeminiModelId[] = [
  'gemini-3-flash-preview',
  'gemini-3-pro-preview',
  'gemini-2.5-flash',
];

export function loadJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function saveJson<T>(key: string, value: T) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota issues safely
  }
}

export function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function calculateStreak(dates: string[]): number {
  if (!dates.length) return 0;
  const unique = Array.from(new Set(dates)).sort().reverse();
  const today = getTodayKey();
  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterday = `${yesterdayDate.getFullYear()}-${String(
    yesterdayDate.getMonth() + 1
  ).padStart(2, '0')}-${String(yesterdayDate.getDate()).padStart(2, '0')}`;

  if (unique[0] !== today && unique[0] !== yesterday) {
    return 0;
  }

  let streak = 1;
  let current = new Date(`${unique[0]}T00:00:00`);
  for (let i = 1; i < unique.length; i++) {
    current.setDate(current.getDate() - 1);
    const expected = `${current.getFullYear()}-${String(
      current.getMonth() + 1
    ).padStart(2, '0')}-${String(current.getDate()).padStart(2, '0')}`;
    if (unique[i] === expected) {
      streak++;
    } else {
      break;
    }
  }
  return streak;
}

export const storage = {
  getSavedIds: () => loadJson<string[]>(KEYS.SAVED_IDS, []),
  setSavedIds: (ids: string[]) => saveJson(KEYS.SAVED_IDS, ids),

  getCustomPhrases: () => loadJson<Phrase[]>(KEYS.CUSTOM_PHRASES, []),
  setCustomPhrases: (phrases: Phrase[]) => saveJson(KEYS.CUSTOM_PHRASES, phrases),

  getStars: () => loadJson<number>(KEYS.STARS, 0),
  setStars: (stars: number) => saveJson(KEYS.STARS, stars),

  getGameScore: () => loadJson<number>(KEYS.GAME_SCORE, 0),
  setGameScore: (score: number) => saveJson(KEYS.GAME_SCORE, score),

  getMasteredIds: () => loadJson<string[]>(KEYS.MASTERED_IDS, []),
  setMasteredIds: (ids: string[]) => saveJson(KEYS.MASTERED_IDS, ids),

  getRewardedMasteredIds: () => {
    const existing = loadJson<string[] | null>(KEYS.REWARDED_MASTERED_IDS, null);
    if (existing !== null) return existing;
    return loadJson<string[]>(KEYS.MASTERED_IDS, []);
  },
  setRewardedMasteredIds: (ids: string[]) =>
    saveJson(KEYS.REWARDED_MASTERED_IDS, ids),

  getSoundEnabled: () => loadJson<boolean>(KEYS.SOUND_ENABLED, true),
  setSoundEnabled: (enabled: boolean) => saveJson(KEYS.SOUND_ENABLED, enabled),

  getSpeechRate: (): SpeechRate => {
    const val = loadJson<number>(KEYS.SPEECH_RATE, 1.0);
    return val === 0.85 ? 0.85 : 1.0;
  },
  setSpeechRate: (rate: SpeechRate) => saveJson(KEYS.SPEECH_RATE, rate),

  getGeminiApiKey: (): string => {
    if (typeof window === 'undefined') return '';
    return (window.localStorage.getItem(KEYS.GEMINI_API_KEY) || '').trim();
  },
  setGeminiApiKey: (key: string) => {
    if (typeof window === 'undefined') return;
    const cleaned = key.trim();
    try {
      if (cleaned) {
        window.localStorage.setItem(KEYS.GEMINI_API_KEY, cleaned);
      } else {
        window.localStorage.removeItem(KEYS.GEMINI_API_KEY);
      }
    } catch {
      // Ignore storage error
    }
  },

  getGeminiModel: (): GeminiModelId => {
    if (typeof window === 'undefined') return 'gemini-3-flash-preview';
    const raw = window.localStorage.getItem(KEYS.GEMINI_MODEL) as GeminiModelId | null;
    if (raw && VALID_MODELS.includes(raw)) {
      return raw;
    }
    return 'gemini-3-flash-preview';
  },
  setGeminiModel: (model: GeminiModelId) => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(KEYS.GEMINI_MODEL, model);
    } catch {
      // Ignore storage error
    }
  },

  getPronunciationHistory: () =>
    loadJson<PronunciationHistoryItem[]>(KEYS.PRONUNCIATION_HISTORY, []),
  setPronunciationHistory: (items: PronunciationHistoryItem[]) =>
    saveJson(KEYS.PRONUNCIATION_HISTORY, items.slice(-60)),

  getPracticeDates: () => loadJson<string[]>(KEYS.PRACTICE_DATES, []),
  setPracticeDates: (dates: string[]) =>
    saveJson(KEYS.PRACTICE_DATES, Array.from(new Set(dates)).slice(-120)),

  getBestBlitzScore: () => loadJson<number>(KEYS.BEST_BLITZ_SCORE, 0),
  setBestBlitzScore: (score: number) => saveJson(KEYS.BEST_BLITZ_SCORE, score),

  getBestBlitzStreak: () => loadJson<number>(KEYS.BEST_BLITZ_STREAK, 0),
  setBestBlitzStreak: (streak: number) => saveJson(KEYS.BEST_BLITZ_STREAK, streak),

  getTeacherName: (): string => {
    if (typeof window === 'undefined') return '';
    return window.localStorage.getItem(KEYS.TEACHER_NAME) || '';
  },
  setTeacherName: (name: string) => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(KEYS.TEACHER_NAME, name);
    } catch {
      // Ignore storage error
    }
  },

  getSchoolLogo: () => {
    if (typeof window === 'undefined') return null;
    return window.localStorage.getItem(KEYS.SCHOOL_LOGO);
  },
  setSchoolLogo: (dataUrl: string | null) => {
    if (typeof window === 'undefined') return;
    try {
      if (dataUrl) {
        window.localStorage.setItem(KEYS.SCHOOL_LOGO, dataUrl);
      } else {
        window.localStorage.removeItem(KEYS.SCHOOL_LOGO);
      }
    } catch {
      // Ignore quota exceeded
    }
  },

  createBackupPayload: (): AppBackupData => ({
    version: 2,
    exportedAt: new Date().toISOString(),
    savedIds: storage.getSavedIds(),
    customPhrases: storage.getCustomPhrases(),
    stars: storage.getStars(),
    gameScore: storage.getGameScore(),
    masteredIds: storage.getMasteredIds(),
    rewardedMasteredIds: storage.getRewardedMasteredIds(),
    pronunciationHistory: storage.getPronunciationHistory(),
    practiceDates: storage.getPracticeDates(),
    bestBlitzScore: storage.getBestBlitzScore(),
    bestBlitzStreak: storage.getBestBlitzStreak(),
  }),
};

/**
 * Thu gọn ảnh tải lên trước khi lưu vào localStorage.
 * Giữ nền trắng/trong suốt (PNG/WebP) tránh biến nền PNG trong suốt thành màu đen.
 */
export function compressImageFile(file: File, maxDimension = 280): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Tệp không phải hình ảnh hợp lệ.'));
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        // Giữ nền trong suốt cho PNG/WebP, tránh bị nền đen khi nén JPEG
        if (file.type === 'image/png' || file.type === 'image/webp') {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/png'));
        } else {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', 0.88));
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
