import React, { useMemo, useState } from 'react';
import {
  FileText,
  MonitorPlay,
  PlusCircle,
  Presentation,
  Search,
  X,
} from 'lucide-react';
import type { Phrase, PhraseCategory, SpeechRate } from '../types';
import { normalizeSearchText } from '../utils/text';
import { PhraseCard } from './PhraseCard';

type FilterType = 'all' | PhraseCategory | 'saved';

interface ToolkitProps {
  corePhrases: readonly Phrase[];
  customPhrases: Phrase[];
  savedIds: string[];
  speechRate: SpeechRate;
  onChangeSpeechRate: (rate: SpeechRate) => void;
  onToggleSave: (phrase: Phrase) => void;
  onAddCustomPhrase: (phrase: Phrase) => void;
  onDeleteCustomPhrase: (phrase: Phrase) => void;
  onSpeak: (text: string) => void;
  onPractice: (phrase: Phrase) => void;
  onOpenPresenter: (phrases: readonly Phrase[], startIndex: number) => void;
  onNotify: (message: string) => void;
}

export const Toolkit: React.FC<ToolkitProps> = ({
  corePhrases,
  customPhrases,
  savedIds,
  speechRate,
  onChangeSpeechRate,
  onToggleSave,
  onAddCustomPhrase,
  onDeleteCustomPhrase,
  onSpeak,
  onPractice,
  onOpenPresenter,
  onNotify,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<FilterType>('all');
  const [showAddForm, setShowAddForm] = useState(false);
  const [exportingType, setExportingType] = useState<'docx' | 'pptx' | null>(null);

  // State form tự thêm câu lệnh cá nhân
  const [newEnglish, setNewEnglish] = useState('');
  const [newIpa, setNewIpa] = useState('');
  const [newVietnamese, setNewVietnamese] = useState('');
  const [newTip, setNewTip] = useState('');

  const coreIds = useMemo(
    () => new Set(corePhrases.map((p) => p.id)),
    [corePhrases]
  );

  // Gộp 10 câu gốc + các câu AI đã lưu / câu cá nhân tự thêm
  const allAvailablePhrases = useMemo(() => {
    const extras = customPhrases.filter(
      (p) =>
        !coreIds.has(p.id) &&
        (savedIds.includes(p.id) || p.category === 'Cá nhân tự thêm')
    );
    return [...corePhrases, ...extras];
  }, [corePhrases, coreIds, customPhrases, savedIds]);

  const savedCount = useMemo(
    () => allAvailablePhrases.filter((p) => savedIds.includes(p.id)).length,
    [allAvailablePhrases, savedIds]
  );

  const aiCreatedCount = useMemo(
    () =>
      allAvailablePhrases.filter((p) => p.category === 'AI tạo theo bài dạy')
        .length,
    [allAvailablePhrases]
  );

  const personalCount = useMemo(
    () =>
      allAvailablePhrases.filter((p) => p.category === 'Cá nhân tự thêm').length,
    [allAvailablePhrases]
  );

  const filteredPhrases = useMemo(() => {
    const normalizedQuery = normalizeSearchText(searchQuery);

    return allAvailablePhrases.filter((phrase) => {
      if (activeFilter === 'saved') {
        if (!savedIds.includes(phrase.id)) return false;
      } else if (activeFilter !== 'all') {
        if (phrase.category !== activeFilter) return false;
      }

      if (!normalizedQuery) return true;
      const haystack = normalizeSearchText(
        `${phrase.english} ${phrase.vietnamese} ${phrase.tip} ${phrase.category} ${phrase.subjectTag || ''}`
      );
      return haystack.includes(normalizedQuery);
    });
  }, [allAvailablePhrases, activeFilter, savedIds, searchQuery]);

  const filterButtons: ReadonlyArray<{
    id: FilterType;
    label: string;
    count?: number;
  }> = [
    { id: 'all', label: '⭐ Tất cả câu lệnh', count: allAvailablePhrases.length },
    { id: 'Khen ngợi', label: '👏 Khen ngợi' },
    { id: 'Động viên', label: '💪 Động viên' },
    { id: 'Tương tác lớp học', label: '🙋 Tương tác lớp học' },
    ...(aiCreatedCount > 0
      ? [
          {
            id: 'AI tạo theo bài dạy' as FilterType,
            label: '✨ AI tạo theo bài dạy',
            count: aiCreatedCount,
          },
        ]
      : []),
    ...(personalCount > 0
      ? [
          {
            id: 'Cá nhân tự thêm' as FilterType,
            label: '📝 Cá nhân tự thêm',
            count: personalCount,
          },
        ]
      : []),
    { id: 'saved', label: '🔖 Đã lưu đút túi', count: savedCount },
  ];

  const handleCreateCustomPhrase = (e: React.FormEvent) => {
    e.preventDefault();
    const eng = newEnglish.trim();
    const vie = newVietnamese.trim();
    if (!eng || !vie) {
      onNotify('Vui lòng nhập đầy đủ Câu Tiếng Anh và Nghĩa Tiếng Việt nhé!');
      return;
    }

    const created: Phrase = {
      id: `personal_${Date.now()}`,
      category: 'Cá nhân tự thêm',
      english: eng,
      ipa: newIpa.trim(),
      vietnamese: vie,
      tip:
        newTip.trim() ||
        'Đọc chậm rãi, rõ ràng và kết hợp cử chỉ thân thiện với học sinh.',
    };

    onAddCustomPhrase(created);
    setNewEnglish('');
    setNewIpa('');
    setNewVietnamese('');
    setNewTip('');
    setShowAddForm(false);
  };

  const handleExportDocx = async () => {
    if (!filteredPhrases.length) {
      onNotify('Không có câu lệnh nào trong danh sách hiện tại để xuất Word.');
      return;
    }
    setExportingType('docx');
    try {
      const { exportPhrasesToDocx } = await import('../utils/exporters');
      const label =
        activeFilter === 'saved'
          ? 'BỘ CÂU LỆNH ĐÃ LƯU ĐÚT TÚI'
          : 'BỘ CÂU LỆNH TIẾNG ANH LỚP HỌC (EMI)';
      await exportPhrasesToDocx(filteredPhrases, label);
      onNotify(`📝 Đã xuất thành công ${filteredPhrases.length} câu lệnh ra file Word (.docx)!`);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Không thể xuất file Word lúc này.'
      );
    } finally {
      setExportingType(null);
    }
  };

  const handleExportPptx = async () => {
    if (!filteredPhrases.length) {
      onNotify('Không có câu lệnh nào trong danh sách hiện tại để xuất PowerPoint.');
      return;
    }
    setExportingType('pptx');
    try {
      const { exportPhrasesToPptx } = await import('../utils/exporters');
      const label =
        activeFilter === 'saved'
          ? 'CLASSROOM LANGUAGE — ĐÃ LƯU ĐÚT TÚI'
          : 'CLASSROOM LANGUAGE — TRƯỜNG TH LÊ KIM LĂNG';
      await exportPhrasesToPptx(filteredPhrases, label);
      onNotify(`📊 Đã xuất thành công ${filteredPhrases.length} slide PowerPoint (.pptx)!`);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Không thể xuất PowerPoint lúc này.'
      );
    } finally {
      setExportingType(null);
    }
  };

  return (
    <section aria-label="Bộ Công Cụ Đút Túi" className="space-y-6">
      {/* Khối tiêu đề nền hồng nhạt + nhóm nút tốc độ nghe */}
      <div className="rounded-3xl border-2 border-pink-200 bg-pink-50/90 p-5 sm:p-7 shadow-sm">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-pink-200/80 px-3.5 py-1 text-xs sm:text-sm font-extrabold text-pink-900">
              <span aria-hidden="true">⚡</span>
              <span>Classroom Language Pocket Toolkit</span>
            </div>
            <h2 className="mt-3 font-display text-2xl sm:text-3xl font-extrabold text-slate-900 leading-tight [text-wrap:balance]">
              Bộ Câu Lệnh Tiếng Anh Lớp Học Cho Giáo Viên Trường TH Lê Kim Lăng
            </h2>
            <p className="mt-2 text-sm sm:text-base font-semibold text-slate-700 leading-relaxed">
              Các câu lệnh lớp học Tiếng Anh cực ngắn kèm âm thanh mẫu, phiên âm IPA, chiếu trực tiếp lên bảng và xuất phiếu Word/Slide bài giảng.
            </p>
          </div>

          {/* Nhóm nút Tốc độ nghe */}
          <div className="shrink-0 rounded-2xl border border-pink-200 bg-white p-3 shadow-sm">
            <div className="mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-500">
              Tốc độ nghe mẫu
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onChangeSpeechRate(0.85)}
                className={`min-h-[42px] rounded-xl px-3.5 py-2 text-sm font-extrabold transition-all whitespace-nowrap cursor-pointer ${
                  speechRate === 0.85
                    ? 'bg-[#4f3cf5] text-white shadow-sm'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                🐢 0.85x Chậm
              </button>
              <button
                type="button"
                onClick={() => onChangeSpeechRate(1.0)}
                className={`min-h-[42px] rounded-xl px-3.5 py-2 text-sm font-extrabold transition-all whitespace-nowrap cursor-pointer ${
                  speechRate === 1.0
                    ? 'bg-[#4f3cf5] text-white shadow-sm'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                ⚡ 1.0x Chuẩn
              </button>
            </div>
          </div>
        </div>

        {/* Thanh công cụ nhanh cho Giáo viên: Thêm câu, Chiếu TV, Xuất Word, Xuất PPTX */}
        <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-pink-200/80 pt-4">
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-2xl bg-pink-600 px-4 py-2 text-xs sm:text-sm font-extrabold text-white shadow-sm hover:bg-pink-700 active:scale-95 cursor-pointer"
          >
            <PlusCircle className="h-4 w-4" />
            <span>{showAddForm ? 'Đóng form thêm câu' : 'Tự thêm câu lệnh mới'}</span>
          </button>

          <button
            type="button"
            disabled={filteredPhrases.length === 0}
            onClick={() => onOpenPresenter(filteredPhrases, 0)}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-2xl bg-[#4f3cf5] px-4 py-2 text-xs sm:text-sm font-extrabold text-white shadow-sm hover:bg-indigo-700 active:scale-95 disabled:opacity-50 cursor-pointer"
          >
            <MonitorPlay className="h-4 w-4" />
            <span>Chiếu toàn màn hình ({filteredPhrases.length})</span>
          </button>

          <button
            type="button"
            disabled={filteredPhrases.length === 0 || exportingType !== null}
            onClick={handleExportDocx}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-2xl border-2 border-sky-200 bg-white px-4 py-2 text-xs sm:text-sm font-extrabold text-sky-800 shadow-sm hover:bg-sky-50 active:scale-95 disabled:opacity-50 cursor-pointer"
          >
            <FileText className="h-4 w-4 text-sky-600" />
            <span>
              {exportingType === 'docx' ? 'Đang tạo Word...' : 'Xuất phiếu Word (.docx)'}
            </span>
          </button>

          <button
            type="button"
            disabled={filteredPhrases.length === 0 || exportingType !== null}
            onClick={handleExportPptx}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-2xl border-2 border-amber-300 bg-white px-4 py-2 text-xs sm:text-sm font-extrabold text-amber-900 shadow-sm hover:bg-amber-50 active:scale-95 disabled:opacity-50 cursor-pointer"
          >
            <Presentation className="h-4 w-4 text-amber-600" />
            <span>
              {exportingType === 'pptx' ? 'Đang tạo Slide...' : 'Xuất Slide (.pptx)'}
            </span>
          </button>
        </div>
      </div>

      {/* Form tự thêm câu lệnh cá nhân */}
      {showAddForm && (
        <form
          onSubmit={handleCreateCustomPhrase}
          className="rounded-3xl border-2 border-pink-200 bg-white p-5 sm:p-6 shadow-md space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-lg sm:text-xl font-extrabold text-slate-900">
              📝 Tự thêm câu lệnh Tiếng Anh của riêng Thầy/Cô
            </h3>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              aria-label="Đóng"
              className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="add-phrase-eng"
                className="mb-1 block text-xs font-extrabold uppercase text-slate-600"
              >
                Câu Tiếng Anh <span className="text-rose-600">*</span>
              </label>
              <input
                id="add-phrase-eng"
                type="text"
                value={newEnglish}
                onChange={(e) => setNewEnglish(e.target.value)}
                placeholder="VD: Hands up, please!"
                className="w-full rounded-2xl border-2 border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-bold text-slate-900 focus:border-pink-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="add-phrase-vie"
                className="mb-1 block text-xs font-extrabold uppercase text-slate-600"
              >
                Nghĩa Tiếng Việt <span className="text-rose-600">*</span>
              </label>
              <input
                id="add-phrase-vie"
                type="text"
                value={newVietnamese}
                onChange={(e) => setNewVietnamese(e.target.value)}
                placeholder="VD: Các em giơ tay lên nào!"
                className="w-full rounded-2xl border-2 border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-bold text-slate-900 focus:border-pink-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="add-phrase-ipa"
                className="mb-1 block text-xs font-extrabold uppercase text-slate-600"
              >
                Phiên âm IPA (không bắt buộc)
              </label>
              <input
                id="add-phrase-ipa"
                type="text"
                value={newIpa}
                onChange={(e) => setNewIpa(e.target.value)}
                placeholder="VD: /hændz ʌp pliːz/"
                className="w-full rounded-2xl border-2 border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-sm font-semibold text-slate-800 focus:border-pink-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="add-phrase-tip"
                className="mb-1 block text-xs font-extrabold uppercase text-slate-600"
              >
                Mẹo đứng lớp (không bắt buộc)
              </label>
              <input
                id="add-phrase-tip"
                type="text"
                value={newTip}
                onChange={(e) => setNewTip(e.target.value)}
                placeholder="VD: Giơ cao tay mẫu cho cả lớp làm theo"
                className="w-full rounded-2xl border-2 border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-800 focus:border-pink-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="min-h-[42px] rounded-2xl border border-slate-200 bg-white px-4 py-2 text-sm font-extrabold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="min-h-[42px] rounded-2xl bg-pink-600 px-5 py-2 text-sm font-extrabold text-white shadow hover:bg-pink-700 cursor-pointer"
            >
              Lưu vào Bộ câu lệnh
            </button>
          </div>
        </form>
      )}

      {/* Thanh tìm kiếm + Bộ lọc dạng pill */}
      <div className="space-y-4">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm kiếm câu lệnh Tiếng Anh, dịch nghĩa Tiếng Việt (VD: good performance, xuất sắc...)"
            aria-label="Tìm kiếm câu lệnh Tiếng Anh hoặc nghĩa Tiếng Việt"
            className="w-full rounded-2xl border-2 border-slate-200 bg-white py-3.5 pl-12 pr-12 text-base font-semibold text-slate-800 placeholder:text-slate-400 shadow-sm transition-colors focus:border-[#4f3cf5] focus:outline-none focus:ring-4 focus:ring-indigo-100"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Xóa từ khóa tìm kiếm"
              className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        <div
          role="group"
          aria-label="Lọc câu lệnh theo nhóm"
          className="flex flex-wrap items-center gap-2"
        >
          {filterButtons.map((btn) => {
            const isSelected = activeFilter === btn.id;
            return (
              <button
                key={btn.id}
                type="button"
                onClick={() => setActiveFilter(btn.id)}
                className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-extrabold transition-all whitespace-nowrap cursor-pointer ${
                  isSelected
                    ? 'border-[#4f3cf5] bg-[#4f3cf5] text-white shadow-md shadow-indigo-200'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/70'
                }`}
              >
                <span>{btn.label}</span>
                {typeof btn.count === 'number' && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs tabular-nums ${
                      isSelected
                        ? 'bg-white/25 text-white'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {btn.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Lưới thẻ 3 cột (máy tính), 2 cột (máy tính bảng), 1 cột (điện thoại) */}
      {filteredPhrases.length > 0 ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filteredPhrases.map((phrase, idx) => (
            <PhraseCard
              key={phrase.id}
              phrase={phrase}
              isSaved={savedIds.includes(phrase.id)}
              isCustom={!coreIds.has(phrase.id)}
              onToggleSave={onToggleSave}
              onSpeak={onSpeak}
              onPractice={onPractice}
              onPresent={() => onOpenPresenter(filteredPhrases, idx)}
              onDeleteCustom={onDeleteCustomPhrase}
            />
          ))}
        </div>
      ) : (
        <div className="rounded-3xl border-2 border-dashed border-slate-200 bg-white p-10 text-center">
          <div className="text-4xl mb-3" aria-hidden="true">
            {activeFilter === 'saved' ? '🔖' : '🔎'}
          </div>
          <h3 className="font-display text-xl font-extrabold text-slate-800">
            {activeFilter === 'saved'
              ? 'Thầy/Cô chưa lưu câu lệnh nào vào mục Đút túi'
              : 'Không tìm thấy câu lệnh phù hợp'}
          </h3>
          <p className="mt-1.5 text-sm sm:text-base font-medium text-slate-500">
            {activeFilter === 'saved'
              ? 'Hãy bấm vào biểu tượng đánh dấu ở góc phải mỗi thẻ câu lệnh để lưu lại dùng nhanh trên lớp nhé!'
              : 'Thầy/Cô hãy thử gõ từ khóa khác hoặc bấm "Tất cả câu lệnh" để xem đầy đủ danh sách.'}
          </p>
          {(searchQuery || activeFilter !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setActiveFilter('all');
              }}
              className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-2xl bg-[#4f3cf5] px-5 py-2.5 text-sm font-extrabold text-white shadow hover:bg-indigo-700 cursor-pointer"
            >
              Xem tất cả câu lệnh
            </button>
          )}
        </div>
      )}
    </section>
  );
};
