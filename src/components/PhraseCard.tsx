import React from 'react';
import { Bookmark, Maximize2, Mic, Trash2, Volume2 } from 'lucide-react';
import type { Phrase } from '../types';
import { CATEGORY_META } from '../data/phrases';

interface PhraseCardProps {
  phrase: Phrase;
  isSaved: boolean;
  isCustom?: boolean;
  onToggleSave: (phrase: Phrase) => void;
  onSpeak: (text: string) => void;
  onPractice: (phrase: Phrase) => void;
  onPresent?: (phrase: Phrase) => void;
  onDeleteCustom?: (phrase: Phrase) => void;
}

export const PhraseCard: React.FC<PhraseCardProps> = ({
  phrase,
  isSaved,
  isCustom = false,
  onToggleSave,
  onSpeak,
  onPractice,
  onPresent,
  onDeleteCustom,
}) => {
  const meta = CATEGORY_META[phrase.category] ?? CATEGORY_META['Khen ngợi'];

  return (
    <article className="flex h-full flex-col justify-between rounded-3xl border border-slate-200/90 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-indigo-100/70">
      <div>
        {/* Hàng trên: Nhãn nhóm + nút Chiếu toàn màn hình + Xóa (nếu câu cá nhân) + Bookmark */}
        <div className="mb-3 flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-extrabold ${meta.badgeClass}`}
          >
            <span aria-hidden="true">{meta.emoji}</span>
            <span className="truncate max-w-[180px]">
              {phrase.subjectTag || phrase.category}
            </span>
          </span>

          <div className="flex items-center gap-1.5 shrink-0">
            {onPresent && (
              <button
                type="button"
                onClick={() => onPresent(phrase)}
                aria-label="Chiếu toàn màn hình lên lớp"
                title="Chiếu toàn màn hình lên TV/Bảng cho học sinh đọc theo"
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 transition-all hover:bg-indigo-100 active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 cursor-pointer"
              >
                <Maximize2 className="h-4 w-4" />
              </button>
            )}

            {isCustom && onDeleteCustom && (
              <button
                type="button"
                onClick={() => onDeleteCustom(phrase)}
                aria-label="Xóa câu lệnh cá nhân"
                title="Xóa câu lệnh này khỏi kho lưu trữ"
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-500 transition-all hover:bg-rose-100 hover:text-rose-700 active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => onToggleSave(phrase)}
              aria-label={isSaved ? 'Bỏ lưu khỏi mục đút túi' : 'Lưu vào mục đút túi'}
              title={isSaved ? 'Đã lưu đút túi (Bấm để bỏ lưu)' : 'Lưu vào mục đút túi'}
              className={`flex h-9 w-9 items-center justify-center rounded-xl transition-all active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 cursor-pointer ${
                isSaved
                  ? 'bg-amber-100 text-amber-500 hover:bg-amber-200/80'
                  : 'bg-slate-100 text-slate-400 hover:bg-amber-50 hover:text-amber-500'
              }`}
            >
              <Bookmark
                className="h-4 w-4"
                fill={isSaved ? 'currentColor' : 'none'}
              />
            </button>
          </div>
        </div>

        {/* Câu Tiếng Anh cỡ lớn, đậm, trong ngoặc kép */}
        <h3 className="font-display text-2xl sm:text-[26px] font-extrabold tracking-tight text-slate-900 leading-snug">
          &ldquo;{phrase.english}&rdquo;
        </h3>

        {/* Phiên âm IPA font monospace trong khung nền xám xanh */}
        {phrase.ipa && (
          <div className="mt-2.5 inline-block rounded-xl bg-slate-100 px-3 py-1.5 font-mono text-sm font-semibold text-slate-700">
            {phrase.ipa}
          </div>
        )}

        {/* Dòng nghĩa Tiếng Việt có icon 👉 */}
        <p className="mt-3.5 flex items-start gap-2 text-base sm:text-lg font-bold text-slate-800">
          <span aria-hidden="true" className="shrink-0">
            👉
          </span>
          <span>{phrase.vietnamese}</span>
        </p>

        {/* Khung vàng nhạt "Mẹo đứng lớp" */}
        {phrase.tip && (
          <div className="mt-3.5 rounded-2xl border border-amber-200/80 bg-amber-50/90 px-3.5 py-2.5 text-sm leading-relaxed text-amber-950">
            <span className="font-extrabold text-amber-900">Mẹo đứng lớp: </span>
            <span>{phrase.tip}</span>
          </div>
        )}
      </div>

      {/* 2 nút hành động: Nghe phát âm (tím) & Luyện đọc AI (hồng) */}
      <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => onSpeak(phrase.english)}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl bg-[#5a45f5] px-4 py-2.5 text-sm font-extrabold text-white shadow-sm transition-all hover:bg-[#4b36e4] active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-300 cursor-pointer"
        >
          <Volume2 className="h-4 w-4 shrink-0" />
          <span>Nghe phát âm</span>
        </button>

        <button
          type="button"
          onClick={() => onPractice(phrase)}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl bg-pink-500 px-4 py-2.5 text-sm font-extrabold text-white shadow-sm transition-all hover:bg-pink-600 active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pink-300 cursor-pointer"
        >
          <Mic className="h-4 w-4 shrink-0" />
          <span>Luyện đọc &amp; AI Sửa lỗi</span>
        </button>
      </div>
    </article>
  );
};
