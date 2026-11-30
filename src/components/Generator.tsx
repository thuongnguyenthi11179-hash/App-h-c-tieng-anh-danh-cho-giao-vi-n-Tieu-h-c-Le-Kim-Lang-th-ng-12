import React, { useState } from 'react';
import {
  AlertCircle,
  BookmarkCheck,
  FileText,
  KeyRound,
  MonitorPlay,
  Presentation,
  RefreshCw,
  Sparkles,
  Wand2,
} from 'lucide-react';
import type { GeminiModelId, Phrase, PipelineStepStatus } from '../types';
import { GRADE_OPTIONS, SUBJECT_OPTIONS } from '../data/phrases';
import {
  generateLessonPhrasesWithAI,
  MissingApiKeyError,
  type ModelAttemptLog,
} from '../services/gemini';
import { PhraseCard } from './PhraseCard';
import { PipelineProgress } from './PipelineProgress';
import { playRewardSound } from '../utils/audio';

interface GeneratorProps {
  savedIds: string[];
  soundEnabled: boolean;
  onToggleSave: (phrase: Phrase) => void;
  onSaveAllPhrases: (phrases: Phrase[]) => void;
  onSpeak: (text: string) => void;
  onPractice: (phrase: Phrase) => void;
  onOpenPresenter: (phrases: readonly Phrase[], startIndex: number) => void;
  onOpenApiSettings: () => void;
  onNotify: (message: string) => void;
}

export const Generator: React.FC<GeneratorProps> = ({
  savedIds,
  soundEnabled,
  onToggleSave,
  onSaveAllPhrases,
  onSpeak,
  onPractice,
  onOpenPresenter,
  onOpenApiSettings,
  onNotify,
}) => {
  const [selectedSubject, setSelectedSubject] = useState<string>(
    SUBJECT_OPTIONS[0].label
  );
  const [selectedGrade, setSelectedGrade] = useState<string>(GRADE_OPTIONS[0]);
  const [topic, setTopic] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isMissingKeyErr, setIsMissingKeyErr] = useState(false);
  const [generatedPhrases, setGeneratedPhrases] = useState<Phrase[]>([]);
  const [usedModel, setUsedModel] = useState<GeminiModelId | null>(null);
  const [exportingType, setExportingType] = useState<'docx' | 'pptx' | null>(null);

  // Quản lý trạng thái tiến trình 3 bước & Fallback theo AI_INSTRUCTIONS
  const [step1Status, setStep1Status] = useState<PipelineStepStatus>('idle');
  const [step2Status, setStep2Status] = useState<PipelineStepStatus>('idle');
  const [step3Status, setStep3Status] = useState<PipelineStepStatus>('idle');
  const [attemptLogs, setAttemptLogs] = useState<ModelAttemptLog[]>([]);

  const handleGenerate = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleanTopic = topic.trim();
    if (!cleanTopic) {
      setError(
        'Thầy/Cô hãy nhập tên bài học hoặc hoạt động cụ thể trước khi bấm tạo nhé!'
      );
      return;
    }

    setIsLoading(true);
    setError(null);
    setIsMissingKeyErr(false);
    setStep1Status('success');
    setStep2Status('running');
    setStep3Status('idle');
    setAttemptLogs([]);

    try {
      const { phrases: rawList, modelUsed } = await generateLessonPhrasesWithAI(
        {
          subject: selectedSubject,
          grade: selectedGrade,
          topic: cleanTopic,
        },
        (log) => {
          setAttemptLogs((prev) => {
            const idx = prev.findIndex((item) => item.model === log.model);
            if (idx >= 0) {
              const copy = [...prev];
              copy[idx] = log;
              return copy;
            }
            return [...prev, log];
          });
        }
      );

      const stamp = Date.now();
      const mapped: Phrase[] = rawList.map((item, index) => ({
        id: `ai_${stamp}_${index}`,
        category: 'AI tạo theo bài dạy',
        subjectTag: `${selectedSubject} · ${selectedGrade}`,
        english: String(item.english || '').trim(),
        ipa: String(item.ipa || '').trim(),
        vietnamese: String(item.vietnamese || '').trim(),
        tip: String(item.tip || '').trim(),
      }));

      setGeneratedPhrases(mapped);
      setUsedModel(modelUsed);
      setStep2Status('success');
      setStep3Status('success');
      playRewardSound(soundEnabled);
    } catch (err) {
      // Giữ nguyên Bước 1 đã xong, chuyển Bước 2 & Bước 3 đang chờ sang "Đã dừng do lỗi"
      setStep2Status('stopped_error');
      setStep3Status('stopped_error');
      if (err instanceof MissingApiKeyError) {
        setIsMissingKeyErr(true);
      }
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsLoading(false);
    }
  };

  const handleExportGeneratedDocx = async () => {
    if (!generatedPhrases.length) return;
    setExportingType('docx');
    try {
      const { exportPhrasesToDocx } = await import('../utils/exporters');
      await exportPhrasesToDocx(
        generatedPhrases,
        `CÂU LỆNH TIẾNG ANH — ${selectedSubject.toUpperCase()}`,
        `${selectedGrade} • Bài: ${topic.trim()}`
      );
      onNotify('📝 Đã xuất 5 câu lệnh bài dạy ra file Word (.docx)!');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không thể xuất file Word.');
    } finally {
      setExportingType(null);
    }
  };

  const handleExportGeneratedPptx = async () => {
    if (!generatedPhrases.length) return;
    setExportingType('pptx');
    try {
      const { exportPhrasesToPptx } = await import('../utils/exporters');
      await exportPhrasesToPptx(
        generatedPhrases,
        `${selectedSubject} (${selectedGrade})`,
        `Bài học: ${topic.trim()} — Trường Tiểu học Lê Kim Lăng`
      );
      onNotify('📊 Đã xuất 5 câu lệnh bài dạy ra Slide PowerPoint (.pptx)!');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không thể xuất PowerPoint.');
    } finally {
      setExportingType(null);
    }
  };

  return (
    <section aria-label="AI Tạo Câu Lệnh Theo Bài Dạy" className="space-y-6">
      {/* Banner xanh lá đậm */}
      <div className="rounded-3xl bg-emerald-700 p-5 sm:p-7 text-white shadow-lg shadow-emerald-900/15">
        <div className="flex items-start gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15 text-amber-300">
            <Wand2 className="h-7 w-7" />
          </div>
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold leading-tight">
              TẠO CÂU LỆNH TIẾNG ANH THEO BÀI DẠY CỤ THỂ (AI GENERATOR)
            </h2>
            <p className="mt-2 text-sm sm:text-base font-semibold text-emerald-50 leading-relaxed">
              Nhập tên bài học hoặc tình huống lớp học, Cô giáo AI sẽ tạo ngay 5 câu lệnh Tiếng Anh cực ngắn kèm IPA, nghĩa Tiếng Việt và cho phép xuất ngay ra Word/PowerPoint!
            </p>
          </div>
        </div>
      </div>

      {/* Chọn nhanh môn học / phân môn dạng pill */}
      <div className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm space-y-5">
        <div>
          <div className="mb-3 text-xs sm:text-sm font-extrabold uppercase tracking-wider text-emerald-800">
            CHỌN NHANH MÔN HỌC / PHÂN MÔN
          </div>
          <div className="flex flex-wrap gap-2">
            {SUBJECT_OPTIONS.map((subj) => {
              const active = selectedSubject === subj.label;
              return (
                <button
                  key={subj.id}
                  type="button"
                  onClick={() => setSelectedSubject(subj.label)}
                  className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-extrabold transition-all whitespace-nowrap cursor-pointer ${
                    active
                      ? 'border-emerald-700 bg-emerald-700 text-white shadow-sm'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-emerald-300 hover:bg-emerald-50'
                  }`}
                >
                  <span aria-hidden="true">{subj.icon}</span>
                  <span>{subj.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Form nhập thông tin bài dạy */}
        <form onSubmit={handleGenerate} className="space-y-4 border-t border-slate-100 pt-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="gen-subject-select"
                className="mb-1.5 block text-xs sm:text-sm font-extrabold uppercase tracking-wide text-slate-600"
              >
                MÔN HỌC ĐÃ CHỌN
              </label>
              <select
                id="gen-subject-select"
                value={selectedSubject}
                onChange={(e) => setSelectedSubject(e.target.value)}
                className="w-full rounded-2xl border-2 border-slate-200 bg-slate-50 px-4 py-3 text-base font-bold text-slate-800 focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-4 focus:ring-emerald-100 cursor-pointer"
              >
                {SUBJECT_OPTIONS.map((subj) => (
                  <option key={subj.id} value={subj.label}>
                    {subj.icon} {subj.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="gen-grade-select"
                className="mb-1.5 block text-xs sm:text-sm font-extrabold uppercase tracking-wide text-slate-600"
              >
                CẤP HỌC
              </label>
              <select
                id="gen-grade-select"
                value={selectedGrade}
                onChange={(e) => setSelectedGrade(e.target.value)}
                className="w-full rounded-2xl border-2 border-slate-200 bg-slate-50 px-4 py-3 text-base font-bold text-slate-800 focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-4 focus:ring-emerald-100 cursor-pointer"
              >
                {GRADE_OPTIONS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="gen-topic-input"
              className="mb-1.5 block text-xs sm:text-sm font-extrabold uppercase tracking-wide text-slate-600"
            >
              TÊN BÀI HỌC HOẶC CHỦ ĐỀ CỤ THỂ
            </label>
            <input
              id="gen-topic-input"
              type="text"
              value={topic}
              onChange={(e) => {
                setTopic(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Nhập tên bài học hoặc hoạt động (VD: Hướng dẫn thảo luận nhóm, bài tập đếm số...)"
              className="w-full rounded-2xl border-2 border-slate-200 bg-slate-50 px-4 py-3.5 text-base font-semibold text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-4 focus:ring-emerald-100"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={isLoading}
                className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-7 py-3 text-base font-extrabold text-white shadow-md shadow-emerald-200 transition-all hover:bg-emerald-700 active:scale-95 disabled:opacity-60 cursor-pointer"
              >
                <Sparkles className="h-5 w-5" />
                <span>
                  {isLoading ? 'Cô giáo AI đang soạn câu...' : '✨ Tạo câu lệnh bằng AI'}
                </span>
              </button>

              <span className="text-xs sm:text-sm font-semibold text-slate-500">
                Mỗi câu tối đa 6 từ, cực ngắn và dễ nói ngay trên lớp!
              </span>
            </div>
          </div>

          {/* Tiến trình 3 bước & Progress bar theo AI_INSTRUCTIONS */}
          <PipelineProgress
            steps={[
              {
                label: 'Bước 1: Ngữ cảnh bài dạy',
                detail: `${selectedSubject} · ${selectedGrade}`,
                status: step1Status,
              },
              {
                label: 'Bước 2: Gọi Gemini AI',
                detail:
                  attemptLogs.length > 0
                    ? `Model: ${attemptLogs[attemptLogs.length - 1].model}`
                    : 'Tự động Fallback khi lỗi/quá tải',
                status: step2Status,
              },
              {
                label: 'Bước 3: Hoàn thiện 5 câu',
                detail: usedModel
                  ? `Tạo thành công bằng ${usedModel}`
                  : 'Kèm IPA, nghĩa Việt & mẹo đứng lớp',
                status: step3Status,
              },
            ]}
          />
        </form>
      </div>

      {/* Trạng thái Loading hoạt hình + log Fallback Model */}
      {isLoading && (
        <div className="rounded-3xl border-2 border-emerald-200 bg-emerald-50/80 p-8 text-center space-y-3">
          <div className="mx-auto h-12 w-12 animate-spin rounded-full border-4 border-emerald-200 border-t-emerald-700" />
          <h3 className="font-display text-xl font-extrabold text-emerald-950">
            Cô giáo AI đang tạo 5 câu lệnh riêng cho bài dạy...
          </h3>
          <p className="text-sm font-semibold text-emerald-800">
            {selectedSubject} ({selectedGrade}) — &ldquo;{topic}&rdquo;
          </p>
          {attemptLogs.length > 0 && (
            <div className="flex flex-wrap items-center justify-center gap-2">
              {attemptLogs.map((log) => (
                <span
                  key={log.model}
                  className={`rounded-full px-3 py-1 font-mono text-xs font-bold ${
                    log.status === 'trying'
                      ? 'bg-emerald-200 text-emerald-950'
                      : log.status === 'failed'
                        ? 'bg-rose-100 text-rose-700 line-through'
                        : 'bg-emerald-600 text-white'
                  }`}
                >
                  {log.model} {log.status === 'trying' ? '⏳' : log.status === 'failed' ? '↻ Fallback' : '✓'}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Lỗi đỏ hiển thị nguyên văn API */}
      {error && !isLoading && (
        <div className="rounded-3xl border-2 border-rose-300 bg-rose-50 p-5 space-y-3">
          <div className="flex items-start gap-3">
            <AlertCircle className="h-6 w-6 shrink-0 text-rose-600 mt-0.5" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="font-display text-base font-extrabold text-rose-950">
                  Chưa thể tạo câu lệnh
                </h4>
                <span className="rounded-full bg-rose-600 px-2.5 py-0.5 text-[11px] font-extrabold text-white">
                  Đã dừng do lỗi
                </span>
              </div>
              <p className="mt-1.5 rounded-xl border border-rose-200 bg-white px-3.5 py-2 font-mono text-xs sm:text-sm font-bold text-rose-700 break-words">
                {error}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pl-9">
            {isMissingKeyErr ? (
              <button
                type="button"
                onClick={onOpenApiSettings}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl bg-[#4f3cf5] px-4 py-2 text-sm font-extrabold text-white hover:bg-indigo-700 cursor-pointer"
              >
                <KeyRound className="h-4 w-4" />
                Mở Settings để nhập Gemini API Key
              </button>
            ) : (
              <>
                {topic.trim() && (
                  <button
                    type="button"
                    onClick={() => handleGenerate()}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl bg-rose-600 px-4 py-2 text-sm font-extrabold text-white hover:bg-rose-700 cursor-pointer"
                  >
                    <RefreshCw className="h-4 w-4" />
                    Thử lại
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenApiSettings}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl border-2 border-rose-200 bg-white px-4 py-2 text-sm font-extrabold text-rose-800 hover:bg-rose-100 cursor-pointer"
                >
                  <KeyRound className="h-4 w-4" />
                  Đổi API Key / Model
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Kết quả 5 thẻ câu lệnh + Thanh xuất Word / PPTX / Chiếu / Lưu tất cả */}
      {generatedPhrases.length > 0 && !isLoading && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-3xl border border-emerald-200 bg-emerald-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="font-display text-xl sm:text-2xl font-extrabold text-slate-900">
                🎉 5 Câu Lệnh AI Gợi Ý Cho Tiết Dạy
              </h3>
              <p className="text-xs sm:text-sm font-bold text-emerald-800">
                Bấm 🔖 để lưu từng câu hoặc xuất ngay ra Word / Slide trình chiếu cho tiết học!
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onSaveAllPhrases(generatedPhrases)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs sm:text-sm font-extrabold text-amber-950 hover:bg-amber-300 cursor-pointer"
              >
                <BookmarkCheck className="h-4 w-4" />
                Lưu cả 5 câu
              </button>
              <button
                type="button"
                onClick={() => onOpenPresenter(generatedPhrases, 0)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#4f3cf5] px-3.5 py-2 text-xs sm:text-sm font-extrabold text-white hover:bg-indigo-700 cursor-pointer"
              >
                <MonitorPlay className="h-4 w-4" />
                Chiếu bảng
              </button>
              <button
                type="button"
                disabled={exportingType !== null}
                onClick={handleExportGeneratedDocx}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-sky-200 bg-white px-3.5 py-2 text-xs sm:text-sm font-extrabold text-sky-800 hover:bg-sky-50 cursor-pointer"
              >
                <FileText className="h-4 w-4 text-sky-600" />
                {exportingType === 'docx' ? 'Đang tạo...' : 'Word (.docx)'}
              </button>
              <button
                type="button"
                disabled={exportingType !== null}
                onClick={handleExportGeneratedPptx}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-amber-300 bg-white px-3.5 py-2 text-xs sm:text-sm font-extrabold text-amber-900 hover:bg-amber-50 cursor-pointer"
              >
                <Presentation className="h-4 w-4 text-amber-600" />
                {exportingType === 'pptx' ? 'Đang tạo...' : 'Slide (.pptx)'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {generatedPhrases.map((phrase, idx) => (
              <PhraseCard
                key={phrase.id}
                phrase={phrase}
                isSaved={savedIds.includes(phrase.id)}
                onToggleSave={onToggleSave}
                onSpeak={onSpeak}
                onPractice={onPractice}
                onPresent={() => onOpenPresenter(generatedPhrases, idx)}
              />
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
