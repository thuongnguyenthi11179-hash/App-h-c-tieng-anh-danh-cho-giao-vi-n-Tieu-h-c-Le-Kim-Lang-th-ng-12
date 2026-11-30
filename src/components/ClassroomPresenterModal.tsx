import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Volume2,
  X,
} from 'lucide-react';
import type { Phrase, SpeechRate } from '../types';
import { CATEGORY_META } from '../data/phrases';

interface ClassroomPresenterModalProps {
  phrases: readonly Phrase[];
  initialIndex: number | null;
  onClose: () => void;
  onSpeak: (text: string, overrideRate?: SpeechRate) => void;
}

export const ClassroomPresenterModal: React.FC<ClassroomPresenterModalProps> = ({
  phrases,
  initialIndex,
  onClose,
  onSpeak,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showMeaning, setShowMeaning] = useState(true);

  useEffect(() => {
    if (initialIndex !== null && phrases.length > 0) {
      setCurrentIndex(Math.max(0, Math.min(initialIndex, phrases.length - 1)));
    }
  }, [initialIndex, phrases.length]);

  useEffect(() => {
    if (initialIndex === null) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight') {
        setCurrentIndex((prev) => (prev + 1) % phrases.length);
      } else if (e.key === 'ArrowLeft') {
        setCurrentIndex((prev) => (prev - 1 + phrases.length) % phrases.length);
      } else if (e.key === ' ') {
        e.preventDefault();
        const phrase = phrases[currentIndex];
        if (phrase) onSpeak(phrase.english, 1.0);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [initialIndex, phrases, currentIndex, onClose, onSpeak]);

  if (initialIndex === null || phrases.length === 0) return null;

  const phrase = phrases[currentIndex] ?? phrases[0];
  const meta = CATEGORY_META[phrase.category] ?? CATEGORY_META['Khen ngợi'];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Chế độ chiếu câu lệnh toàn màn hình cho lớp học"
      className="fixed inset-0 z-50 flex flex-col justify-between bg-gradient-to-br from-[#2d1fb5] via-[#4f3cf5] to-indigo-900 p-4 sm:p-8 text-white"
    >
      {/* Thanh trên cùng */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="rounded-full bg-amber-300 px-3.5 py-1.5 text-xs sm:text-sm font-extrabold text-amber-950">
            📺 CHẾ ĐỘ CHIẾU LỚP HỌC
          </span>
          <span className="rounded-full bg-white/15 px-3.5 py-1.5 text-xs sm:text-sm font-bold text-white">
            {meta.emoji} {phrase.subjectTag || phrase.category}
          </span>
          <span className="rounded-full bg-white/15 px-3 py-1.5 text-xs sm:text-sm font-extrabold tabular-nums">
            {currentIndex + 1} / {phrases.length}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowMeaning((prev) => !prev)}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl bg-white/15 px-4 py-2 text-xs sm:text-sm font-extrabold text-white hover:bg-white/25 cursor-pointer"
          >
            {showMeaning ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            <span>{showMeaning ? 'Ẩn nghĩa (đố HS)' : 'Hiện nghĩa'}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Thoát chế độ chiếu lớp học"
            className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 text-white hover:bg-rose-500 transition-colors cursor-pointer"
          >
            <X className="h-6 w-6" />
          </button>
        </div>
      </div>

      {/* Nội dung trung tâm chữ siêu to */}
      <div className="mx-auto my-auto flex w-full max-w-5xl flex-col items-center text-center px-2 py-6">
        <div className="font-display text-4xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight text-white drop-shadow-md leading-tight [text-wrap:balance]">
          &ldquo;{phrase.english}&rdquo;
        </div>

        {phrase.ipa && (
          <div className="mt-5 rounded-2xl bg-white/15 px-5 py-2 font-mono text-lg sm:text-2xl font-bold text-amber-200 backdrop-blur-sm">
            {phrase.ipa}
          </div>
        )}

        {showMeaning && (
          <div className="mt-6 space-y-4">
            <p className="font-display text-2xl sm:text-4xl font-extrabold text-amber-300">
              👉 {phrase.vietnamese}
            </p>
            {phrase.tip && (
              <p className="mx-auto max-w-3xl rounded-2xl border border-white/25 bg-white/10 px-5 py-3 text-sm sm:text-lg font-semibold text-indigo-50">
                💡 {phrase.tip}
              </p>
            )}
          </div>
        )}

        {/* Nút phát loa cỡ đại */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => onSpeak(phrase.english, 1.0)}
            className="inline-flex min-h-[56px] items-center gap-3 rounded-2xl bg-amber-300 px-8 py-3.5 text-lg sm:text-xl font-extrabold text-amber-950 shadow-xl hover:bg-amber-200 active:scale-95 cursor-pointer"
          >
            <Volume2 className="h-7 w-7" />
            <span>Phát âm chuẩn (1.0x)</span>
          </button>
          <button
            type="button"
            onClick={() => onSpeak(phrase.english, 0.85)}
            className="inline-flex min-h-[56px] items-center gap-2 rounded-2xl border-2 border-white/40 bg-white/15 px-6 py-3.5 text-base sm:text-lg font-extrabold text-white hover:bg-white/25 active:scale-95 cursor-pointer"
          >
            <span>🐢 Đọc chậm (0.85x)</span>
          </button>
        </div>
      </div>

      {/* Điều hướng dưới cùng */}
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() =>
            setCurrentIndex((prev) => (prev - 1 + phrases.length) % phrases.length)
          }
          className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-white/15 px-5 py-2.5 text-sm sm:text-base font-extrabold text-white hover:bg-white/25 cursor-pointer"
        >
          <ChevronLeft className="h-5 w-5" />
          <span>Câu trước</span>
        </button>

        <span className="hidden md:inline text-xs font-semibold text-indigo-200">
          Phím tắt: ← / → chuyển câu • Space đọc mẫu • Esc thoát
        </span>

        <button
          type="button"
          onClick={() => setCurrentIndex((prev) => (prev + 1) % phrases.length)}
          className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-white/15 px-5 py-2.5 text-sm sm:text-base font-extrabold text-white hover:bg-white/25 cursor-pointer"
        >
          <span>Câu tiếp theo</span>
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
};
