import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Flame,
  Play,
  RotateCcw,
  Timer,
  Trophy,
  Volume2,
  XCircle,
  Zap,
} from 'lucide-react';
import type { Phrase } from '../types';
import { CATEGORY_META, SCENARIO_QUESTIONS } from '../data/phrases';
import {
  playCorrectSound,
  playFanfareSound,
  playPopSound,
  playTickSound,
  playWrongSound,
} from '../utils/audio';
import { launchConfetti } from '../utils/confetti';

type GameMode = 'flashcard' | 'audio-match' | 'scenario' | 'speed-blitz';

interface GamesProps {
  corePhrases: readonly Phrase[];
  customSavedPhrases: Phrase[];
  gameScore: number;
  masteredIds: string[];
  rewardedMasteredIds: string[];
  bestBlitzScore: number;
  bestBlitzStreak: number;
  soundEnabled: boolean;
  onAddScore: (points: number) => void;
  onEarnStars: (stars: number) => void;
  onToggleMastered: (id: string, mastered: boolean) => void;
  onUpdateBlitzRecords: (score: number, streak: number) => void;
  onSpeakEnglish: (text: string, overrideRate?: 0.85 | 1.0) => void;
}

function shuffleArray<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const BLITZ_TOTAL_QUESTIONS = 8;
const BLITZ_SECONDS_PER_Q = 5;

export const Games: React.FC<GamesProps> = ({
  corePhrases,
  customSavedPhrases,
  gameScore,
  masteredIds,
  rewardedMasteredIds,
  bestBlitzScore,
  bestBlitzStreak,
  soundEnabled,
  onAddScore,
  onEarnStars,
  onToggleMastered,
  onUpdateBlitzRecords,
  onSpeakEnglish,
}) => {
  const [mode, setMode] = useState<GameMode>('flashcard');
  const [includeCustom, setIncludeCustom] = useState(false);

  const playablePhrases = useMemo(() => {
    if (!includeCustom || customSavedPhrases.length === 0) {
      return [...corePhrases];
    }
    const coreIds = new Set(corePhrases.map((p) => p.id));
    const extras = customSavedPhrases.filter((p) => !coreIds.has(p.id));
    return [...corePhrases, ...extras];
  }, [corePhrases, customSavedPhrases, includeCustom]);

  // --- Mode 1: Flashcard state ---
  const [cardIndex, setCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);

  // Giữ cardIndex hợp lệ nếu danh sách playablePhrases thu gọn
  useEffect(() => {
    if (cardIndex >= playablePhrases.length) {
      setCardIndex(0);
      setIsFlipped(false);
    }
  }, [playablePhrases.length, cardIndex]);

  // --- Mode 2: Audio Match state ---
  const [audioTarget, setAudioTarget] = useState<Phrase>(() => playablePhrases[0]);
  const [audioOptions, setAudioOptions] = useState<Phrase[]>([]);
  const [audioSelectedId, setAudioSelectedId] = useState<string | null>(null);
  const [audioShakeId, setAudioShakeId] = useState<string | null>(null);
  const [audioRound, setAudioRound] = useState(1);
  const [audioStreak, setAudioStreak] = useState(0);

  // --- Mode 3: Classroom Scenario state ---
  const [scenarioIndex, setScenarioIndex] = useState(0);
  const [scenarioSelectedId, setScenarioSelectedId] = useState<string | null>(null);
  const [scenarioShakeId, setScenarioShakeId] = useState<string | null>(null);
  const [scenarioCorrectCount, setScenarioCorrectCount] = useState(0);
  const [scenarioFinished, setScenarioFinished] = useState(false);

  // --- Mode 4: Speed Blitz (Phản Xạ 3 Giây) ---
  const [blitzState, setBlitzState] = useState<'idle' | 'playing' | 'finished'>('idle');
  const [blitzQueue, setBlitzQueue] = useState<Phrase[]>([]);
  const [blitzIndex, setBlitzIndex] = useState(0);
  const [blitzOptions, setBlitzOptions] = useState<Phrase[]>([]);
  const [blitzTimeLeft, setBlitzTimeLeft] = useState(BLITZ_SECONDS_PER_Q);
  const [blitzScore, setBlitzScore] = useState(0);
  const [blitzCorrect, setBlitzCorrect] = useState(0);
  const [blitzStreak, setBlitzStreak] = useState(0);
  const [blitzMaxStreak, setBlitzMaxStreak] = useState(0);
  const [blitzFeedback, setBlitzFeedback] = useState<'correct' | 'wrong' | 'timeout' | null>(null);
  const blitzNextTimerRef = useRef<number | null>(null);

  const phraseMap = useMemo(() => {
    const map = new Map<string, Phrase>();
    corePhrases.forEach((p) => map.set(p.id, p));
    return map;
  }, [corePhrases]);

  const buildAudioRound = useCallback(
    (source: Phrase[], excludeId?: string) => {
      if (source.length === 0) return;
      const pool =
        source.length > 1 && excludeId
          ? source.filter((p) => p.id !== excludeId)
          : source;
      const target = pool[Math.floor(Math.random() * pool.length)] ?? source[0];
      const distractors = shuffleArray(
        source.filter((p) => p.id !== target.id)
      ).slice(0, 3);
      setAudioTarget(target);
      setAudioOptions(shuffleArray([target, ...distractors]));
      setAudioSelectedId(null);
      setAudioShakeId(null);
    },
    []
  );

  useEffect(() => {
    buildAudioRound(playablePhrases);
  }, [playablePhrases, buildAudioRound]);

  // Dọn timer khi unmount
  useEffect(() => {
    return () => {
      if (blitzNextTimerRef.current) {
        window.clearTimeout(blitzNextTimerRef.current);
      }
    };
  }, []);

  const currentFlashcard = playablePhrases[cardIndex] ?? playablePhrases[0];
  const isCurrentMastered = masteredIds.includes(currentFlashcard.id);
  const isAlreadyRewarded = rewardedMasteredIds.includes(currentFlashcard.id);
  const flashcardMeta =
    CATEGORY_META[currentFlashcard.category] ?? CATEGORY_META['Khen ngợi'];

  const handleFlipCard = () => {
    playPopSound(soundEnabled);
    setIsFlipped((prev) => !prev);
  };

  const handlePrevCard = () => {
    setIsFlipped(false);
    setCardIndex(
      (prev) => (prev - 1 + playablePhrases.length) % playablePhrases.length
    );
  };

  const handleNextCard = () => {
    setIsFlipped(false);
    setCardIndex((prev) => (prev + 1) % playablePhrases.length);
  };

  // Chống farm sao vô hạn: chỉ cộng +1 ⭐ lần đầu tiên đánh dấu thuộc 1 thẻ
  const handleMarkMastered = (mastered: boolean) => {
    if (mastered && !isCurrentMastered) {
      playCorrectSound(soundEnabled);
      if (!isAlreadyRewarded) {
        onEarnStars(1);
      }
    } else {
      playPopSound(soundEnabled);
    }
    onToggleMastered(currentFlashcard.id, mastered);
    handleNextCard();
  };

  // --- Audio Match handlers ---
  const handleChooseAudioOption = (option: Phrase) => {
    if (audioSelectedId) return;
    setAudioSelectedId(option.id);
    if (option.id === audioTarget.id) {
      playCorrectSound(soundEnabled);
      setAudioStreak((s) => s + 1);
      onAddScore(10);
      onEarnStars(1);
    } else {
      playWrongSound(soundEnabled);
      setAudioStreak(0);
      setAudioShakeId(option.id);
    }
  };

  const handleNextAudioQuestion = () => {
    const pool =
      playablePhrases.length > 1
        ? playablePhrases.filter((p) => p.id !== audioTarget.id)
        : playablePhrases;
    const nextTarget =
      pool[Math.floor(Math.random() * pool.length)] ?? playablePhrases[0];
    const distractors = shuffleArray(
      playablePhrases.filter((p) => p.id !== nextTarget.id)
    ).slice(0, 3);
    setAudioTarget(nextTarget);
    setAudioOptions(shuffleArray([nextTarget, ...distractors]));
    setAudioSelectedId(null);
    setAudioShakeId(null);
    setAudioRound((r) => r + 1);
    window.setTimeout(() => {
      onSpeakEnglish(nextTarget.english);
    }, 180);
  };

  // --- Scenario handlers ---
  const currentScenario = SCENARIO_QUESTIONS[scenarioIndex];
  const scenarioOptions = useMemo(() => {
    const raw = currentScenario.optionPhraseIds
      .map((id) => phraseMap.get(id))
      .filter((p): p is Phrase => Boolean(p));
    return shuffleArray(raw);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scenarioIndex, phraseMap]);

  const handleChooseScenarioOption = (option: Phrase) => {
    if (scenarioSelectedId) return;
    setScenarioSelectedId(option.id);
    if (option.id === currentScenario.correctPhraseId) {
      playCorrectSound(soundEnabled);
      setScenarioCorrectCount((c) => c + 1);
      onAddScore(10);
      onEarnStars(1);
    } else {
      playWrongSound(soundEnabled);
      setScenarioShakeId(option.id);
    }
  };

  const handleNextScenario = () => {
    setScenarioSelectedId(null);
    setScenarioShakeId(null);
    if (scenarioIndex + 1 >= SCENARIO_QUESTIONS.length) {
      setScenarioFinished(true);
      if (scenarioCorrectCount >= 8) {
        launchConfetti();
        playFanfareSound(soundEnabled);
      }
    } else {
      setScenarioIndex((prev) => prev + 1);
    }
  };

  const handleRestartScenario = () => {
    setScenarioIndex(0);
    setScenarioSelectedId(null);
    setScenarioShakeId(null);
    setScenarioCorrectCount(0);
    setScenarioFinished(false);
  };

  // --- Speed Blitz (Game 4) logic ---
  const buildBlitzOptions = useCallback(
    (target: Phrase) => {
      const distractors = shuffleArray(
        playablePhrases.filter((p) => p.id !== target.id)
      ).slice(0, 3);
      return shuffleArray([target, ...distractors]);
    },
    [playablePhrases]
  );

  const startBlitzGame = () => {
    const shuffled = shuffleArray(playablePhrases);
    const queue: Phrase[] = [];
    while (queue.length < BLITZ_TOTAL_QUESTIONS) {
      queue.push(...shuffled);
    }
    const finalQueue = queue.slice(0, BLITZ_TOTAL_QUESTIONS);
    setBlitzQueue(finalQueue);
    setBlitzIndex(0);
    setBlitzOptions(buildBlitzOptions(finalQueue[0]));
    setBlitzTimeLeft(BLITZ_SECONDS_PER_Q);
    setBlitzScore(0);
    setBlitzCorrect(0);
    setBlitzStreak(0);
    setBlitzMaxStreak(0);
    setBlitzFeedback(null);
    setBlitzState('playing');
    playPopSound(soundEnabled);
  };

  const advanceBlitzQuestion = useCallback(
    (nextScore: number, nextMaxStreak: number, nextCorrect: number) => {
      if (blitzNextTimerRef.current) {
        window.clearTimeout(blitzNextTimerRef.current);
      }
      blitzNextTimerRef.current = window.setTimeout(() => {
        if (blitzIndex + 1 >= blitzQueue.length) {
          setBlitzState('finished');
          onUpdateBlitzRecords(nextScore, nextMaxStreak);
          if (nextCorrect >= Math.ceil(BLITZ_TOTAL_QUESTIONS * 0.7)) {
            launchConfetti();
            playFanfareSound(soundEnabled);
            onEarnStars(2);
          } else if (nextCorrect >= 4) {
            onEarnStars(1);
          }
        } else {
          const nextIdx = blitzIndex + 1;
          setBlitzIndex(nextIdx);
          setBlitzOptions(buildBlitzOptions(blitzQueue[nextIdx]));
          setBlitzTimeLeft(BLITZ_SECONDS_PER_Q);
          setBlitzFeedback(null);
        }
      }, 850);
    },
    [
      blitzIndex,
      blitzQueue,
      buildBlitzOptions,
      onEarnStars,
      onUpdateBlitzRecords,
      soundEnabled,
    ]
  );

  // Đồng hồ đếm ngược Speed Blitz (tự tạm dừng nếu ẩn tab theo chuẩn web-games)
  useEffect(() => {
    if (mode !== 'speed-blitz' || blitzState !== 'playing' || blitzFeedback !== null) {
      return;
    }

    const interval = window.setInterval(() => {
      if (document.hidden) return;
      setBlitzTimeLeft((prev) => {
        const next = Number((prev - 0.1).toFixed(1));
        if (next === 2 || next === 1) {
          playTickSound(soundEnabled, true);
        }
        if (next <= 0) {
          window.clearInterval(interval);
          setBlitzFeedback('timeout');
          setBlitzStreak(0);
          playWrongSound(soundEnabled);
          advanceBlitzQuestion(blitzScore, blitzMaxStreak, blitzCorrect);
          return 0;
        }
        return next;
      });
    }, 100);

    return () => window.clearInterval(interval);
  }, [
    mode,
    blitzState,
    blitzFeedback,
    soundEnabled,
    blitzScore,
    blitzMaxStreak,
    blitzCorrect,
    advanceBlitzQuestion,
  ]);

  const handleChooseBlitzOption = (option: Phrase) => {
    if (blitzFeedback !== null || blitzState !== 'playing') return;
    const target = blitzQueue[blitzIndex];
    if (!target) return;

    if (option.id === target.id) {
      const nextStreak = blitzStreak + 1;
      const nextMaxStreak = Math.max(blitzMaxStreak, nextStreak);
      const multiplier = nextStreak >= 5 ? 3 : nextStreak >= 3 ? 2 : 1;
      const speedBonus = Math.ceil(blitzTimeLeft * 2);
      const gained = 10 * multiplier + speedBonus;
      const nextScore = blitzScore + gained;
      const nextCorrect = blitzCorrect + 1;

      setBlitzFeedback('correct');
      setBlitzStreak(nextStreak);
      setBlitzMaxStreak(nextMaxStreak);
      setBlitzScore(nextScore);
      setBlitzCorrect(nextCorrect);
      onAddScore(gained);
      playCorrectSound(soundEnabled);
      onSpeakEnglish(target.english, 1.0);
      advanceBlitzQuestion(nextScore, nextMaxStreak, nextCorrect);
    } else {
      setBlitzFeedback('wrong');
      setBlitzStreak(0);
      playWrongSound(soundEnabled);
      advanceBlitzQuestion(blitzScore, blitzMaxStreak, blitzCorrect);
    }
  };

  const modeTabs: ReadonlyArray<{ id: GameMode; label: string }> = [
    { id: 'flashcard', label: '🃏 Flashcard' },
    { id: 'audio-match', label: '🔊 Nối Âm Thanh' },
    { id: 'scenario', label: '🎭 Tình Huống' },
    { id: 'speed-blitz', label: '⚡ Phản Xạ 3 Giây' },
  ];

  const currentBlitzTarget = blitzQueue[blitzIndex];
  const blitzComboMultiplier = blitzStreak >= 5 ? 3 : blitzStreak >= 3 ? 2 : 1;

  return (
    <section aria-label="Trò Chơi Tương Tác Ghi Nhớ" className="space-y-6">
      {/* Banner hồng nhạt */}
      <div className="rounded-3xl border-2 border-rose-200 bg-rose-50/90 p-5 sm:p-7 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
              TRÒ CHƠI TƯƠNG TÁC GHI NHỚ TỪ VỰNG &amp; CÂU LỆNH
            </h2>
            <p className="mt-2 text-sm sm:text-base font-semibold text-slate-700 leading-relaxed">
              Luyện tập lặp lại qua 4 trò chơi vui vẻ giúp giáo viên phản xạ tự nhiên trong 3 giây đứng lớp!
            </p>
          </div>
          <div className="inline-flex shrink-0 items-center gap-2 self-start rounded-2xl border-2 border-amber-300 bg-amber-100 px-5 py-3 text-base sm:text-lg font-extrabold text-amber-950 shadow-sm tabular-nums lg:self-center">
            <span aria-hidden="true">🏆</span>
            <span>Điểm tích lũy: {gameScore} điểm</span>
          </div>
        </div>

        {/* Chuyển đổi nguồn câu chơi nếu giáo viên có câu AI/cá nhân đã lưu */}
        {customSavedPhrases.length > 0 && mode !== 'scenario' && (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-rose-200/80 pt-3.5">
            <span className="text-xs font-extrabold uppercase tracking-wider text-rose-800">
              Nguồn câu ôn tập:
            </span>
            <button
              type="button"
              onClick={() => setIncludeCustom(false)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold transition-colors cursor-pointer ${
                !includeCustom
                  ? 'bg-rose-600 text-white'
                  : 'bg-white text-slate-700 border border-rose-200 hover:bg-rose-100'
              }`}
            >
              10 câu cốt lõi
            </button>
            <button
              type="button"
              onClick={() => setIncludeCustom(true)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold transition-colors cursor-pointer ${
                includeCustom
                  ? 'bg-rose-600 text-white'
                  : 'bg-white text-slate-700 border border-rose-200 hover:bg-rose-100'
              }`}
            >
              Cả câu AI/Cá nhân đã lưu ({corePhrases.length + customSavedPhrases.length})
            </button>
          </div>
        )}
      </div>

      {/* 4 tab chế độ trò chơi nằm ngang */}
      <div
        role="tablist"
        aria-label="Chọn chế độ trò chơi"
        className="grid grid-cols-2 gap-2 sm:grid-cols-4 rounded-3xl border border-slate-200 bg-white p-2 shadow-sm"
      >
        {modeTabs.map((tab) => {
          const active = mode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setMode(tab.id);
                if (tab.id === 'audio-match' && audioSelectedId === null) {
                  window.setTimeout(() => onSpeakEnglish(audioTarget.english), 150);
                }
              }}
              className={`min-h-[48px] rounded-2xl px-3 py-3 text-sm sm:text-base font-extrabold transition-all cursor-pointer ${
                active
                  ? 'bg-[#4f3cf5] text-white shadow-md shadow-indigo-200'
                  : 'bg-slate-50 text-slate-700 hover:bg-indigo-50 hover:text-indigo-900'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* CHẾ ĐỘ 1: THẺ NHỚ FLASHCARD (Sửa lỗi tràn chiều cao 3D & chống farm sao) */}
      {mode === 'flashcard' && currentFlashcard && (
        <div className="mx-auto max-w-2xl space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-sm">
            <div className="text-base font-extrabold text-slate-800 tabular-nums">
              Thẻ {cardIndex + 1} / {playablePhrases.length}
            </div>
            <div className="flex items-center gap-3">
              <span className="rounded-full bg-emerald-100 px-3.5 py-1 text-sm font-extrabold text-emerald-800 tabular-nums">
                Đã thuộc: {masteredIds.length} câu
              </span>
            </div>
          </div>

          {/* Thẻ lật 3D tự giãn chiều cao bằng CSS Grid stack — không bao giờ cắt chữ trên mobile */}
          <div className="perspective-1000">
            <div
              role="button"
              tabIndex={0}
              onClick={handleFlipCard}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleFlipCard();
                }
              }}
              aria-label="Bấm vào thẻ để lật xem nghĩa Tiếng Việt và mẹo đứng lớp"
              className={`grid w-full cursor-pointer transition-transform duration-500 transform-style-3d focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-300 rounded-3xl ${
                isFlipped ? 'rotate-y-180' : ''
              }`}
            >
              {/* Mặt trước */}
              <div className="[grid-area:1/1] backface-hidden flex min-h-[330px] flex-col items-center justify-between rounded-3xl border-2 border-indigo-200 bg-white p-6 sm:p-8 text-center shadow-lg shadow-indigo-100/70">
                <div className="flex w-full items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-extrabold ${flashcardMeta.badgeClass}`}
                  >
                    {flashcardMeta.emoji} {currentFlashcard.subjectTag || currentFlashcard.category}
                  </span>
                  {isCurrentMastered && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-extrabold text-emerald-800">
                      ✅ Đã thuộc
                    </span>
                  )}
                </div>

                <div className="my-5">
                  <div className="font-display text-3xl sm:text-5xl font-extrabold text-slate-900 leading-tight [text-wrap:balance]">
                    &ldquo;{currentFlashcard.english}&rdquo;
                  </div>
                  {currentFlashcard.ipa && (
                    <div className="mt-3 inline-block rounded-xl bg-slate-100 px-4 py-1.5 font-mono text-base sm:text-lg font-semibold text-slate-700">
                      {currentFlashcard.ipa}
                    </div>
                  )}
                </div>

                <div className="flex flex-col items-center gap-3">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSpeakEnglish(currentFlashcard.english);
                    }}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-[#5a45f5] px-5 py-2.5 text-sm sm:text-base font-extrabold text-white shadow hover:bg-indigo-700 active:scale-95 cursor-pointer"
                  >
                    <Volume2 className="h-5 w-5" />
                    Nghe âm phát chuẩn
                  </button>
                  <span className="text-xs sm:text-sm font-bold text-slate-400">
                    👆 Bấm vào thẻ để lật xem nghĩa Tiếng Việt &amp; Mẹo đứng lớp
                  </span>
                </div>
              </div>

              {/* Mặt sau */}
              <div className="[grid-area:1/1] backface-hidden rotate-y-180 flex min-h-[330px] flex-col items-center justify-between rounded-3xl border-2 border-amber-300 bg-gradient-to-br from-amber-50 via-white to-pink-50 p-6 sm:p-8 text-center shadow-lg">
                <span className="rounded-full bg-amber-200/80 px-3.5 py-1 text-xs font-extrabold text-amber-950">
                  Nghĩa Tiếng Việt &amp; Mẹo Đứng Lớp
                </span>

                <div className="my-5 space-y-4">
                  <div className="font-display text-2xl sm:text-4xl font-extrabold text-indigo-950">
                    👉 {currentFlashcard.vietnamese}
                  </div>
                  <div className="mx-auto max-w-lg rounded-2xl border border-amber-200 bg-amber-100/70 p-4 text-sm sm:text-base font-bold text-amber-950 leading-relaxed">
                    <span className="font-extrabold">💡 Mẹo đứng lớp: </span>
                    {currentFlashcard.tip}
                  </div>
                </div>

                <span className="text-xs sm:text-sm font-bold text-slate-400">
                  👆 Bấm lại vào thẻ để quay về mặt Tiếng Anh
                </span>
              </div>
            </div>
          </div>

          {/* Các nút điều khiển Flashcard */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <button
              type="button"
              onClick={handlePrevCard}
              className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl border-2 border-slate-200 bg-white px-4 py-2.5 text-sm font-extrabold text-slate-700 hover:bg-slate-50 active:scale-95 cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              Thẻ trước
            </button>

            <button
              type="button"
              onClick={() => handleMarkMastered(false)}
              className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl bg-amber-100 px-4 py-2.5 text-sm font-extrabold text-amber-950 hover:bg-amber-200 active:scale-95 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              Chưa thuộc 🔁
            </button>

            <button
              type="button"
              onClick={() => handleMarkMastered(true)}
              className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 px-4 py-2.5 text-sm font-extrabold text-white shadow hover:bg-emerald-700 active:scale-95 cursor-pointer"
            >
              Đã thuộc ✅
            </button>

            <button
              type="button"
              onClick={handleNextCard}
              className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl border-2 border-slate-200 bg-white px-4 py-2.5 text-sm font-extrabold text-slate-700 hover:bg-slate-50 active:scale-95 cursor-pointer"
            >
              Thẻ sau
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* CHẾ ĐỘ 2: NỐI ÂM THANH */}
      {mode === 'audio-match' && audioTarget && (
        <div className="mx-auto max-w-2xl rounded-3xl border border-slate-200 bg-white p-5 sm:p-7 shadow-sm space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-indigo-100 px-3.5 py-1 text-xs font-extrabold text-indigo-800 tabular-nums">
                Lượt nghe #{audioRound}
              </span>
              {audioStreak >= 2 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 px-3 py-1 text-xs font-extrabold text-orange-700">
                  <Flame className="h-3.5 w-3.5" />
                  Chuỗi đúng: {audioStreak}
                </span>
              )}
            </div>
            <span className="text-xs sm:text-sm font-bold text-slate-500">
              Chọn đúng nghĩa Tiếng Việt (+10 điểm &amp; +1 ⭐)
            </span>
          </div>

          <div className="rounded-3xl border-2 border-indigo-100 bg-indigo-50/70 p-6 text-center">
            <p className="text-sm sm:text-base font-bold text-indigo-900">
              Bấm nút bên dưới để nghe câu lệnh Tiếng Anh và chọn nghĩa đúng:
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => onSpeakEnglish(audioTarget.english, 1.0)}
                className="inline-flex min-h-[52px] items-center gap-2.5 rounded-2xl bg-[#4f3cf5] px-7 py-3 text-base sm:text-lg font-extrabold text-white shadow-md shadow-indigo-200 hover:bg-indigo-700 active:scale-95 cursor-pointer"
              >
                <Volume2 className="h-6 w-6" />
                🔊 Phát âm thanh câu lệnh
              </button>
              <button
                type="button"
                onClick={() => onSpeakEnglish(audioTarget.english, 0.85)}
                className="inline-flex min-h-[52px] items-center gap-2 rounded-2xl border-2 border-indigo-200 bg-white px-4 py-3 text-sm font-extrabold text-indigo-800 hover:bg-indigo-50 active:scale-95 cursor-pointer"
              >
                🐢 Nghe chậm 0.85x
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {audioOptions.map((opt) => {
              const isPicked = audioSelectedId === opt.id;
              const isCorrectOption = opt.id === audioTarget.id;
              const revealed = audioSelectedId !== null;

              let btnStyle =
                'border-slate-200 bg-white text-slate-800 hover:border-indigo-400 hover:bg-indigo-50/60';
              if (revealed) {
                if (isCorrectOption) {
                  btnStyle =
                    'border-emerald-500 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-200';
                } else if (isPicked && !isCorrectOption) {
                  btnStyle = 'border-rose-400 bg-rose-50 text-rose-900';
                } else {
                  btnStyle = 'border-slate-100 bg-slate-50 text-slate-400';
                }
              }

              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={revealed}
                  onClick={() => handleChooseAudioOption(opt)}
                  className={`flex min-h-[64px] items-center justify-between gap-2 rounded-2xl border-2 px-5 py-4 text-left text-base sm:text-lg font-extrabold transition-all cursor-pointer disabled:cursor-default ${btnStyle} ${
                    audioShakeId === opt.id ? 'animate-shake-gentle' : ''
                  }`}
                >
                  <span>{opt.vietnamese}</span>
                  {revealed && isCorrectOption && (
                    <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-600" />
                  )}
                  {revealed && isPicked && !isCorrectOption && (
                    <XCircle className="h-6 w-6 shrink-0 text-rose-500" />
                  )}
                </button>
              );
            })}
          </div>

          {audioSelectedId && (
            <div
              className={`rounded-2xl border-2 p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between ${
                audioSelectedId === audioTarget.id
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                  : 'border-amber-200 bg-amber-50 text-amber-950'
              }`}
            >
              <div>
                <div className="font-display text-lg font-extrabold">
                  {audioSelectedId === audioTarget.id
                    ? '🎉 Chính xác! +10 điểm & +1 ⭐'
                    : '💡 Chưa chính xác, Thầy/Cô xem đáp án đúng nhé:'}
                </div>
                <p className="mt-1 text-sm sm:text-base font-bold">
                  &ldquo;{audioTarget.english}&rdquo;{' '}
                  <span className="font-mono text-sm text-slate-600">
                    {audioTarget.ipa}
                  </span>{' '}
                  👉 {audioTarget.vietnamese}
                </p>
              </div>
              <button
                type="button"
                onClick={handleNextAudioQuestion}
                className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-2xl bg-[#ff9f0a] px-5 py-2.5 text-sm sm:text-base font-extrabold text-white shadow hover:bg-amber-500 active:scale-95 cursor-pointer"
              >
                Câu tiếp theo
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* CHẾ ĐỘ 3: TÌNH HUỐNG LỚP HỌC (Có màn hình tổng kết phiên chơi) */}
      {mode === 'scenario' && (
        <div className="mx-auto max-w-2xl rounded-3xl border border-slate-200 bg-white p-5 sm:p-7 shadow-sm space-y-6">
          {scenarioFinished ? (
            <div className="py-6 text-center space-y-4">
              <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-amber-100 text-amber-500 shadow-inner">
                <Trophy className="h-11 w-11" />
              </div>
              <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
                Hoàn Thành 10 Tình Huống Đứng Lớp!
              </h3>
              <p className="text-base sm:text-lg font-bold text-slate-700">
                Thầy/Cô trả lời đúng{' '}
                <span className="text-emerald-600 text-2xl font-extrabold">
                  {scenarioCorrectCount} / {SCENARIO_QUESTIONS.length}
                </span>{' '}
                tình huống ({Math.round((scenarioCorrectCount / SCENARIO_QUESTIONS.length) * 100)}%)
              </p>
              <button
                type="button"
                onClick={handleRestartScenario}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-[#4f3cf5] px-7 py-3 text-base font-extrabold text-white shadow-md hover:bg-indigo-700 active:scale-95 cursor-pointer"
              >
                <RotateCcw className="h-5 w-5" />
                Chơi lại từ đầu
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-violet-100 px-3.5 py-1 text-xs font-extrabold text-violet-900 tabular-nums">
                  Tình huống {scenarioIndex + 1} / {SCENARIO_QUESTIONS.length}
                </span>
                <span className="text-xs sm:text-sm font-bold text-slate-500">
                  Đúng: {scenarioCorrectCount} câu
                </span>
              </div>

              <div className="rounded-3xl border-2 border-violet-100 bg-gradient-to-br from-violet-50 to-sky-50 p-6">
                <div className="text-xs font-extrabold uppercase tracking-wider text-violet-700">
                  🎭 Tình huống trên lớp
                </div>
                <p className="mt-2 font-display text-xl sm:text-2xl font-extrabold text-slate-900 leading-snug">
                  &ldquo;{currentScenario.situation}&rdquo;
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {scenarioOptions.map((opt) => {
                  const isPicked = scenarioSelectedId === opt.id;
                  const isCorrectOption = opt.id === currentScenario.correctPhraseId;
                  const revealed = scenarioSelectedId !== null;

                  let btnStyle =
                    'border-slate-200 bg-white text-slate-900 hover:border-violet-400 hover:bg-violet-50/50';
                  if (revealed) {
                    if (isCorrectOption) {
                      btnStyle =
                        'border-emerald-500 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-200';
                    } else if (isPicked && !isCorrectOption) {
                      btnStyle = 'border-rose-400 bg-rose-50 text-rose-900';
                    } else {
                      btnStyle = 'border-slate-100 bg-slate-50 text-slate-400';
                    }
                  }

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={revealed}
                      onClick={() => handleChooseScenarioOption(opt)}
                      className={`flex min-h-[72px] flex-col items-start justify-center rounded-2xl border-2 px-5 py-3.5 text-left transition-all cursor-pointer disabled:cursor-default ${btnStyle} ${
                        scenarioShakeId === opt.id ? 'animate-shake-gentle' : ''
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="font-display text-lg sm:text-xl font-extrabold">
                          &ldquo;{opt.english}&rdquo;
                        </span>
                        {revealed && isCorrectOption && (
                          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                        )}
                        {revealed && isPicked && !isCorrectOption && (
                          <XCircle className="h-5 w-5 shrink-0 text-rose-500" />
                        )}
                      </div>
                      <span className="mt-0.5 font-mono text-xs font-semibold opacity-75">
                        {opt.ipa}
                      </span>
                    </button>
                  );
                })}
              </div>

              {scenarioSelectedId && (
                <div
                  className={`rounded-2xl border-2 p-5 space-y-3 ${
                    scenarioSelectedId === currentScenario.correctPhraseId
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                      : 'border-amber-200 bg-amber-50 text-amber-950'
                  }`}
                >
                  <div className="font-display text-lg font-extrabold">
                    {scenarioSelectedId === currentScenario.correctPhraseId
                      ? '🌟 Tuyệt vời! Phản xạ đứng lớp cực chuẩn (+10 điểm & +1 ⭐)'
                      : '💡 Gợi ý tình huống dành cho Thầy/Cô:'}
                  </div>
                  <p className="text-sm sm:text-base font-bold leading-relaxed">
                    {currentScenario.explanation}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    {phraseMap.get(currentScenario.correctPhraseId) && (
                      <button
                        type="button"
                        onClick={() =>
                          onSpeakEnglish(
                            phraseMap.get(currentScenario.correctPhraseId)!.english
                          )
                        }
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-[#5a45f5] px-4 py-2 text-sm font-extrabold text-white hover:bg-indigo-700 cursor-pointer"
                      >
                        <Volume2 className="h-4 w-4" />
                        Nghe câu đáp án chuẩn
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleNextScenario}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-[#ff9f0a] px-5 py-2 text-sm sm:text-base font-extrabold text-white shadow hover:bg-amber-500 active:scale-95 cursor-pointer"
                    >
                      {scenarioIndex + 1 >= SCENARIO_QUESTIONS.length
                        ? 'Xem tổng kết'
                        : 'Tình huống tiếp theo'}
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* CHẾ ĐỘ 4: PHẢN XẠ 3 GIÂY (SPEED BLITZ) */}
      {mode === 'speed-blitz' && (
        <div className="mx-auto max-w-2xl rounded-3xl border-2 border-amber-200 bg-white p-5 sm:p-7 shadow-sm space-y-5">
          {blitzState === 'idle' && (
            <div className="py-5 text-center space-y-5">
              <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-lg shadow-amber-200">
                <Zap className="h-11 w-11" />
              </div>
              <div>
                <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
                  THỬ THÁCH PHẢN XẠ NHANH (SPEED BLITZ)
                </h3>
                <p className="mt-2 text-sm sm:text-base font-semibold text-slate-600 max-w-lg mx-auto">
                  {BLITZ_TOTAL_QUESTIONS} câu hỏi liên tiếp, mỗi câu có{' '}
                  <strong>{BLITZ_SECONDS_PER_Q} giây</strong> để chọn đúng câu Tiếng Anh tương ứng với nghĩa Tiếng Việt. Trả lời đúng liên tiếp để nhân điểm <strong>Combo x2, x3</strong>!
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3">
                <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-2.5 text-sm font-extrabold text-amber-900">
                  🏅 Kỷ lục điểm: {bestBlitzScore} điểm
                </div>
                <div className="rounded-2xl bg-orange-50 border border-orange-200 px-4 py-2.5 text-sm font-extrabold text-orange-800">
                  🔥 Chuỗi Combo cao nhất: {bestBlitzStreak}
                </div>
              </div>

              <button
                type="button"
                onClick={startBlitzGame}
                className="inline-flex min-h-[54px] items-center gap-2.5 rounded-2xl bg-gradient-to-r from-[#ff9f0a] to-orange-500 px-8 py-3.5 text-lg font-extrabold text-white shadow-lg shadow-orange-200 hover:brightness-105 active:scale-95 cursor-pointer"
              >
                <Play className="h-6 w-6 fill-current" />
                Bắt đầu thử thách!
              </button>
            </div>
          )}

          {blitzState === 'playing' && currentBlitzTarget && (
            <div className="space-y-5">
              {/* HUD trên cùng: Câu hỏi, Combo, Điểm & Thời gian */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-full bg-indigo-100 px-3.5 py-1 text-xs font-extrabold text-indigo-800 tabular-nums">
                  Câu {blitzIndex + 1} / {BLITZ_TOTAL_QUESTIONS}
                </span>

                <div className="flex items-center gap-2">
                  {blitzStreak > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 px-3 py-1 text-xs font-extrabold text-orange-700">
                      <Flame className="h-3.5 w-3.5" />
                      Combo {blitzStreak} (x{blitzComboMultiplier})
                    </span>
                  )}
                  <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-extrabold text-amber-950 tabular-nums">
                    +{blitzScore} điểm
                  </span>
                </div>
              </div>

              {/* Thanh thời gian đếm ngược mượt */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-extrabold">
                  <span className="inline-flex items-center gap-1 text-slate-600">
                    <Timer className="h-4 w-4 text-rose-500" />
                    Thời gian phản xạ
                  </span>
                  <span
                    className={`tabular-nums ${
                      blitzTimeLeft <= 2 ? 'text-rose-600 text-sm' : 'text-indigo-700'
                    }`}
                  >
                    {blitzTimeLeft.toFixed(1)}s
                  </span>
                </div>
                <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full transition-all duration-100 ${
                      blitzTimeLeft <= 2
                        ? 'bg-rose-500'
                        : blitzTimeLeft <= 3.5
                          ? 'bg-amber-500'
                          : 'bg-emerald-500'
                    }`}
                    style={{
                      width: `${Math.max(0, (blitzTimeLeft / BLITZ_SECONDS_PER_Q) * 100)}%`,
                    }}
                  />
                </div>
              </div>

              {/* Đề bài Tiếng Việt */}
              <div className="rounded-3xl border-2 border-amber-200 bg-gradient-to-br from-amber-50 to-orange-50/70 p-6 text-center">
                <div className="text-xs font-extrabold uppercase tracking-wider text-amber-800">
                  ⚡ Khi muốn nói với học sinh:
                </div>
                <div className="mt-2 font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
                  &ldquo;{currentBlitzTarget.vietnamese}&rdquo;
                </div>
              </div>

              {/* 4 phương án Tiếng Anh */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {blitzOptions.map((opt) => {
                  const isCorrect = opt.id === currentBlitzTarget.id;
                  const revealed = blitzFeedback !== null;
                  let style =
                    'border-slate-200 bg-white text-slate-900 hover:border-amber-400 hover:bg-amber-50/60';
                  if (revealed) {
                    if (isCorrect) {
                      style =
                        'border-emerald-500 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-200';
                    } else {
                      style = 'border-slate-100 bg-slate-50 text-slate-400';
                    }
                  }

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={revealed}
                      onClick={() => handleChooseBlitzOption(opt)}
                      className={`min-h-[68px] rounded-2xl border-2 px-5 py-3.5 text-left font-display text-lg sm:text-xl font-extrabold transition-all cursor-pointer disabled:cursor-default ${style}`}
                    >
                      &ldquo;{opt.english}&rdquo;
                    </button>
                  );
                })}
              </div>

              {blitzFeedback && (
                <div
                  className={`rounded-2xl px-4 py-2.5 text-center text-sm font-extrabold ${
                    blitzFeedback === 'correct'
                      ? 'bg-emerald-100 text-emerald-900'
                      : blitzFeedback === 'timeout'
                        ? 'bg-amber-100 text-amber-900'
                        : 'bg-rose-100 text-rose-900'
                  }`}
                >
                  {blitzFeedback === 'correct'
                    ? `🎯 Phản xạ siêu nhanh! Combo ${blitzStreak}`
                    : blitzFeedback === 'timeout'
                      ? `⏰ Hết giờ! Đáp án đúng là: "${currentBlitzTarget.english}"`
                      : `💡 Đáp án chuẩn là: "${currentBlitzTarget.english}"`}
                </div>
              )}
            </div>
          )}

          {blitzState === 'finished' && (
            <div className="py-5 text-center space-y-5">
              <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-emerald-100 text-emerald-600">
                <Trophy className="h-11 w-11" />
              </div>
              <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
                Kết Quả Phản Xạ 3 Giây!
              </h3>

              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-2xl bg-indigo-50 p-3.5">
                  <div className="text-xs font-bold text-indigo-700">Tổng điểm</div>
                  <div className="mt-1 font-display text-2xl font-extrabold text-indigo-950 tabular-nums">
                    {blitzScore}
                  </div>
                </div>
                <div className="rounded-2xl bg-emerald-50 p-3.5">
                  <div className="text-xs font-bold text-emerald-700">Chính xác</div>
                  <div className="mt-1 font-display text-2xl font-extrabold text-emerald-950 tabular-nums">
                    {blitzCorrect}/{BLITZ_TOTAL_QUESTIONS}
                  </div>
                </div>
                <div className="rounded-2xl bg-orange-50 p-3.5">
                  <div className="text-xs font-bold text-orange-700">Combo max</div>
                  <div className="mt-1 font-display text-2xl font-extrabold text-orange-950 tabular-nums">
                    {blitzMaxStreak} 🔥
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={startBlitzGame}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-[#4f3cf5] px-7 py-3 text-base font-extrabold text-white shadow-md hover:bg-indigo-700 active:scale-95 cursor-pointer"
              >
                <RotateCcw className="h-5 w-5" />
                Chơi lượt mới phá kỷ lục
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
