import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Keyboard,
  Mic,
  Play,
  RefreshCw,
  Square,
  Volume2,
  XCircle,
} from 'lucide-react';
import type {
  Phrase,
  PipelineStepStatus,
  PronunciationEvaluation,
  SpeechRate,
} from '../types';
import { CATEGORY_META } from '../data/phrases';
import {
  evaluatePronunciationWithAI,
  MissingApiKeyError,
  type ModelAttemptLog,
} from '../services/gemini';
import {
  playFanfareSound,
  playRewardSound,
  speakVietnamese,
} from '../utils/audio';
import { launchConfetti } from '../utils/confetti';
import { PipelineProgress } from './PipelineProgress';

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [altIndex: number]: { transcript: string };
    };
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
}

interface AICoachProps {
  phrases: Phrase[];
  selectedPhraseId: string;
  selectionNonce: number;
  onSelectPhraseId: (id: string) => void;
  speechRate: SpeechRate;
  onChangeSpeechRate: (rate: SpeechRate) => void;
  soundEnabled: boolean;
  onSpeakEnglish: (text: string) => void;
  onEarnStars: (stars: number) => void;
  onRecordHistory: (entry: {
    phraseId: string;
    phraseEnglish: string;
    score: number;
    stars: number;
    modelUsed?: string;
  }) => void;
  onOpenApiSettings: () => void;
}

export const AICoach: React.FC<AICoachProps> = ({
  phrases,
  selectedPhraseId,
  selectionNonce,
  onSelectPhraseId,
  speechRate,
  onChangeSpeechRate,
  soundEnabled,
  onSpeakEnglish,
  onEarnStars,
  onRecordHistory,
  onOpenApiSettings,
}) => {
  const [inputMode, setInputMode] = useState<'library' | 'custom'>('library');
  const [customEnglish, setCustomEnglish] = useState('Open your book, please!');
  const [customVietnamese, setCustomVietnamese] = useState('Các em mở sách ra nhé!');
  const [recognitionLang, setRecognitionLang] = useState<'en-GB' | 'en-US'>('en-GB');

  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [manualSpokenInput, setManualSpokenInput] = useState('');
  const [showManualFallback, setShowManualFallback] = useState(false);

  const [micError, setMicError] = useState<string | null>(null);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isMissingKeyErr, setIsMissingKeyErr] = useState(false);
  const [evaluation, setEvaluation] = useState<PronunciationEvaluation | null>(null);

  // Quản lý trạng thái từng bước & nhật ký Fallback Model (theo AI_INSTRUCTIONS.md)
  const [step2Status, setStep2Status] = useState<PipelineStepStatus>('idle');
  const [step3Status, setStep3Status] = useState<PipelineStepStatus>('idle');
  const [attemptLogs, setAttemptLogs] = useState<ModelAttemptLog[]>([]);

  // Ghi âm tự nghe lại (Shadowing bằng MediaRecorder - chạy cả trên Safari/Firefox)
  const [isRecordingAudio, setIsRecordingAudio] = useState(false);
  const [recordedAudioUrl, setRecordedAudioUrl] = useState<string | null>(null);
  const [recorderError, setRecorderError] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const latestTranscriptRef = useRef('');
  const shouldEvaluateOnEndRef = useRef(false);

  const speechSupported = useMemo(() => {
    if (typeof window === 'undefined') return false;
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
  }, []);

  const mediaRecorderSupported = useMemo(() => {
    return (
      typeof window !== 'undefined' &&
      typeof navigator !== 'undefined' &&
      Boolean(navigator.mediaDevices?.getUserMedia) &&
      typeof MediaRecorder !== 'undefined'
    );
  }, []);

  const currentPhrase = useMemo(() => {
    return phrases.find((p) => p.id === selectedPhraseId) ?? phrases[0];
  }, [phrases, selectedPhraseId]);

  const targetEnglish =
    inputMode === 'library' ? currentPhrase?.english || '' : customEnglish.trim();
  const targetIpa = inputMode === 'library' ? currentPhrase?.ipa || '' : '';
  const targetVietnamese =
    inputMode === 'library'
      ? currentPhrase?.vietnamese || ''
      : customVietnamese.trim();

  // Dọn dẹp micro & audio URL khi rời tab
  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
      }
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (recordedAudioUrl) {
        URL.revokeObjectURL(recordedAudioUrl);
      }
    };
  }, [recordedAudioUrl]);

  // Sửa bug: dùng cả selectionNonce để kể cả bấm lại đúng câu đang chọn từ Tab 1/4 vẫn về 'library'
  useEffect(() => {
    setInputMode('library');
    setEvaluation(null);
    setTranscript('');
    setManualSpokenInput('');
    setMicError(null);
    setApiError(null);
    setIsMissingKeyErr(false);
    setStep2Status('idle');
    setStep3Status('idle');
    setAttemptLogs([]);
  }, [selectedPhraseId, selectionNonce]);

  const evaluateSpeech = async (spoken: string) => {
    const cleanSpoken = spoken.trim();
    const cleanTarget = targetEnglish.trim();
    if (!cleanTarget) {
      setApiError('Thầy/Cô vui lòng nhập câu Tiếng Anh mục tiêu trước khi luyện đọc nhé!');
      return;
    }
    if (!cleanSpoken) {
      setMicError(
        'Micro chưa thu được giọng đọc. Thầy/Cô hãy bấm nút Micro và đọc rõ câu Tiếng Anh nhé!'
      );
      return;
    }

    setIsEvaluating(true);
    setApiError(null);
    setIsMissingKeyErr(false);
    setStep2Status('running');
    setStep3Status('idle');
    setAttemptLogs([]);

    try {
      const result = await evaluatePronunciationWithAI(
        {
          targetPhrase: cleanTarget,
          spokenText: cleanSpoken,
          vietnameseMeaning: targetVietnamese,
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

      setEvaluation(result);
      setStep2Status('success');
      setStep3Status('success');

      onEarnStars(result.stars);
      onRecordHistory({
        phraseId: inputMode === 'library' ? currentPhrase?.id || 'custom' : 'custom',
        phraseEnglish: cleanTarget,
        score: result.score,
        stars: result.stars,
        modelUsed: result.modelUsed,
      });

      if (result.score >= 80) {
        launchConfetti();
        playFanfareSound(soundEnabled);
      } else {
        playRewardSound(soundEnabled);
      }

      if (soundEnabled && result.shortFeedback) {
        window.setTimeout(() => {
          speakVietnamese(`${result.shortFeedback} ${result.encouragement}`);
        }, 450);
      }
    } catch (err) {
      setStep2Status('stopped_error');
      setStep3Status('stopped_error');
      if (err instanceof MissingApiKeyError) {
        setIsMissingKeyErr(true);
      }
      setApiError(
        err instanceof Error
          ? err.message
          : String(err)
      );
    } finally {
      setIsEvaluating(false);
    }
  };

  const startListening = () => {
    if (!speechSupported) return;
    if (!targetEnglish.trim()) {
      setMicError('Vui lòng chọn hoặc nhập một câu Tiếng Anh trước khi bấm micro.');
      return;
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }

    setMicError(null);
    setApiError(null);
    setIsMissingKeyErr(false);
    setEvaluation(null);
    setTranscript('');
    setStep2Status('idle');
    setStep3Status('idle');
    setAttemptLogs([]);
    latestTranscriptRef.current = '';
    shouldEvaluateOnEndRef.current = true;

    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const RecognitionClass = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!RecognitionClass) return;

    const recognition = new RecognitionClass();
    recognition.lang = recognitionLang;
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setIsListening(true);
    };

    recognition.onresult = (event) => {
      const parts: string[] = [];
      for (let i = 0; i < event.results.length; i++) {
        const piece = event.results[i][0].transcript.trim();
        if (piece) parts.push(piece);
      }
      const cleaned = parts.join(' ').replace(/\s+/g, ' ').trim();
      latestTranscriptRef.current = cleaned;
      setTranscript(cleaned);
    };

    recognition.onerror = (event) => {
      shouldEvaluateOnEndRef.current = false;
      setIsListening(false);
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setMicError(
          'Trình duyệt đang chặn quyền Micro. Thầy/Cô hãy bấm biểu tượng ổ khóa trên thanh địa chỉ và chọn "Cho phép Micro" nhé!'
        );
      } else if (event.error === 'no-speech') {
        setMicError(
          'Chưa nghe thấy giọng đọc. Thầy/Cô hãy bấm micro lại và nói gần thiết bị hơn một chút nhé!'
        );
      } else if (event.error === 'network') {
        setMicError(
          'Mạng Internet tạm gián đoạn khi nhận diện giọng nói. Thầy/Cô vui lòng kiểm tra kết nối và thử lại.'
        );
      } else {
        setMicError('Không thể thu âm lúc này. Thầy/Cô vui lòng bấm thử lại!');
      }
    };

    recognition.onend = () => {
      setIsListening(false);
      if (shouldEvaluateOnEndRef.current) {
        shouldEvaluateOnEndRef.current = false;
        const spoken = latestTranscriptRef.current.trim();
        if (spoken) {
          evaluateSpeech(spoken);
        } else {
          setMicError(
            'Chưa nghe rõ câu đọc. Thầy/Cô hãy bấm Micro và đọc to, rõ hơn một chút nhé!'
          );
        }
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      setIsListening(false);
      setMicError('Micro đang bận. Thầy/Cô vui lòng chờ 1 giây rồi bấm lại.');
    }
  };

  const stopListening = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        setIsListening(false);
      }
    }
  };

  // Ghi âm giọng thật để tự nghe lại so sánh với giọng mẫu (Shadowing)
  const toggleShadowRecording = async () => {
    setRecorderError(null);
    if (isRecordingAudio) {
      mediaRecorderRef.current?.stop();
      setIsRecordingAudio(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      audioChunksRef.current = [];

      const recorder = new MediaRecorder(stream);
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };
      recorder.onstop = () => {
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        if (recordedAudioUrl) {
          URL.revokeObjectURL(recordedAudioUrl);
        }
        setRecordedAudioUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach((t) => t.stop());
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecordingAudio(true);
    } catch {
      setRecorderError(
        'Không thể truy cập Micro để ghi âm. Vui lòng cấp quyền Micro trong cài đặt trình duyệt.'
      );
    }
  };

  const handleRetry = () => {
    setEvaluation(null);
    setTranscript('');
    setMicError(null);
    setApiError(null);
    setIsMissingKeyErr(false);
    setStep2Status('idle');
    setStep3Status('idle');
    setAttemptLogs([]);
  };

  const handleNextPhrase = () => {
    if (inputMode === 'custom') {
      setInputMode('library');
    }
    const idx = phrases.findIndex((p) => p.id === selectedPhraseId);
    const nextPhrase = phrases[(idx + 1) % phrases.length];
    if (nextPhrase) {
      onSelectPhraseId(nextPhrase.id);
    }
    handleRetry();
  };

  return (
    <section aria-label="Cô Giáo AI Sửa Lỗi và Luyện Đọc" className="space-y-6">
      {/* Banner vàng nhạt */}
      <div className="rounded-3xl border-2 border-amber-200 bg-amber-50/95 p-5 sm:p-7 shadow-sm">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-2xl" aria-hidden="true">
            ✨
          </span>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
            CÔ GIÁO AI SỬA LỖI &amp; LUYỆN ĐỌC
          </h2>
          <span className="rounded-full bg-[#ff9f0a] px-3 py-1 text-xs font-extrabold tracking-wide text-white shadow-sm">
            AI COACH + AUTO-FALLBACK
          </span>
        </div>
        <p className="mt-2.5 text-sm sm:text-base font-semibold text-slate-700 leading-relaxed">
          Nghe âm mẫu, bấm micro đọc lại để Cô giáo AI chấm điểm, nhận xét bằng âm thanh và thưởng sao! Hỗ trợ ghi âm tự nghe lại trên mọi thiết bị.
        </p>
      </div>

      {/* Bước 1: Chọn câu lệnh muốn luyện đọc */}
      <div className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h3 className="font-display text-lg font-extrabold text-slate-900">
            Bước 1: CHỌN CÂU LỆNH MUỐN LUYỆN ĐỌC
          </h3>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setInputMode('library');
                handleRetry();
              }}
              className={`min-h-[42px] rounded-2xl px-4 py-2 text-sm font-extrabold transition-all whitespace-nowrap cursor-pointer ${
                inputMode === 'library'
                  ? 'bg-[#4f3cf5] text-white shadow-sm'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              📚 Chọn từ Bộ câu lệnh
            </button>
            <button
              type="button"
              onClick={() => {
                setInputMode('custom');
                handleRetry();
              }}
              className={`min-h-[42px] rounded-2xl px-4 py-2 text-sm font-extrabold transition-all whitespace-nowrap cursor-pointer ${
                inputMode === 'custom'
                  ? 'bg-[#4f3cf5] text-white shadow-sm'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              ✍️ Nhập câu tự do
            </button>
          </div>
        </div>

        {inputMode === 'library' ? (
          <div>
            <label
              htmlFor="coach-phrase-select"
              className="mb-1.5 block text-sm font-bold text-slate-600"
            >
              Danh sách câu lệnh lớp học ({phrases.length} câu)
            </label>
            <select
              id="coach-phrase-select"
              value={currentPhrase?.id || ''}
              onChange={(e) => {
                onSelectPhraseId(e.target.value);
                handleRetry();
              }}
              className="w-full rounded-2xl border-2 border-slate-200 bg-slate-50 px-4 py-3.5 text-base font-bold text-slate-800 focus:border-[#4f3cf5] focus:bg-white focus:outline-none focus:ring-4 focus:ring-indigo-100 cursor-pointer"
            >
              {phrases.map((phrase) => {
                const meta = CATEGORY_META[phrase.category] ?? CATEGORY_META['Khen ngợi'];
                return (
                  <option key={phrase.id} value={phrase.id}>
                    [{meta.emoji} {meta.upperLabel}] {phrase.english} - {phrase.vietnamese}
                  </option>
                );
              })}
            </select>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="custom-english-input"
                className="mb-1.5 block text-sm font-bold text-slate-600"
              >
                Câu Tiếng Anh muốn luyện đọc
              </label>
              <input
                id="custom-english-input"
                type="text"
                value={customEnglish}
                onChange={(e) => {
                  setCustomEnglish(e.target.value);
                  setEvaluation(null);
                }}
                placeholder="VD: Listen to me, please!"
                className="w-full rounded-2xl border-2 border-slate-200 bg-slate-50 px-4 py-3 text-base font-bold text-slate-900 focus:border-[#4f3cf5] focus:bg-white focus:outline-none focus:ring-4 focus:ring-indigo-100"
              />
            </div>
            <div>
              <label
                htmlFor="custom-vietnamese-input"
                className="mb-1.5 block text-sm font-bold text-slate-600"
              >
                Nghĩa Tiếng Việt (không bắt buộc)
              </label>
              <input
                id="custom-vietnamese-input"
                type="text"
                value={customVietnamese}
                onChange={(e) => setCustomVietnamese(e.target.value)}
                placeholder="VD: Các em hãy lắng nghe cô nhé!"
                className="w-full rounded-2xl border-2 border-slate-200 bg-slate-50 px-4 py-3 text-base font-semibold text-slate-800 focus:border-[#4f3cf5] focus:bg-white focus:outline-none focus:ring-4 focus:ring-indigo-100"
              />
            </div>
          </div>
        )}

        {/* Khung MỤC TIÊU LUYỆN PHÁT ÂM */}
        <div className="rounded-3xl border-2 border-indigo-100 bg-gradient-to-br from-indigo-50/80 via-white to-sky-50/70 p-5 sm:p-6 text-center">
          <div className="text-xs font-extrabold uppercase tracking-wider text-indigo-600">
            MỤC TIÊU LUYỆN PHÁT ÂM
          </div>
          <div className="mt-2 font-display text-3xl sm:text-4xl font-extrabold text-slate-900 leading-tight">
            &ldquo;{targetEnglish || '...'}&rdquo;
          </div>
          {targetIpa && (
            <div className="mt-2.5 inline-block rounded-xl bg-slate-100 px-3.5 py-1.5 font-mono text-base font-semibold text-slate-700">
              {targetIpa}
            </div>
          )}
          {targetVietnamese && (
            <p className="mt-2.5 text-base sm:text-lg font-bold text-slate-700">
              👉 {targetVietnamese}
            </p>
          )}

          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              disabled={!targetEnglish}
              onClick={() => onSpeakEnglish(targetEnglish)}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-2xl bg-[#5a45f5] px-6 py-2.5 text-base font-extrabold text-white shadow-md shadow-indigo-200 transition-all hover:bg-[#4b36e4] active:scale-95 disabled:opacity-50 cursor-pointer"
            >
              <Volume2 className="h-5 w-5" />
              <span>🔊 Nghe âm mẫu</span>
            </button>

            <div className="inline-flex items-center rounded-2xl border border-slate-200 bg-white p-1">
              <button
                type="button"
                onClick={() => onChangeSpeechRate(0.85)}
                className={`rounded-xl px-3 py-1.5 text-xs font-extrabold transition-colors cursor-pointer ${
                  speechRate === 0.85
                    ? 'bg-indigo-100 text-indigo-800'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                🐢 0.85x
              </button>
              <button
                type="button"
                onClick={() => onChangeSpeechRate(1.0)}
                className={`rounded-xl px-3 py-1.5 text-xs font-extrabold transition-colors cursor-pointer ${
                  speechRate === 1.0
                    ? 'bg-indigo-100 text-indigo-800'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                ⚡ 1.0x
              </button>
            </div>

            {/* Chọn giọng nhận diện Anh-Anh / Anh-Mỹ */}
            <div className="inline-flex items-center rounded-2xl border border-slate-200 bg-white p-1">
              <button
                type="button"
                onClick={() => setRecognitionLang('en-GB')}
                className={`rounded-xl px-2.5 py-1.5 text-xs font-extrabold transition-colors cursor-pointer ${
                  recognitionLang === 'en-GB'
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                🇬🇧 Anh-Anh
              </button>
              <button
                type="button"
                onClick={() => setRecognitionLang('en-US')}
                className={`rounded-xl px-2.5 py-1.5 text-xs font-extrabold transition-colors cursor-pointer ${
                  recognitionLang === 'en-US'
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                🇺🇸 Anh-Mỹ
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Bước 2: Micro thu giọng đọc + Ghi âm tự nghe lại */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm text-center space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-lg font-extrabold text-slate-900">
            Bước 2: BẤM MICRO VÀ ĐỌC TO CÂU TIẾNG ANH
          </h3>
          <button
            type="button"
            onClick={() => setShowManualFallback((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-extrabold text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            <Keyboard className="h-3.5 w-3.5" />
            <span>{showManualFallback ? 'Ẩn nhập tay' : 'Gõ câu dự phòng (không cần mic)'}</span>
          </button>
        </div>

        {/* Tiến trình 3 bước & Progress bar theo AI_INSTRUCTIONS */}
        <PipelineProgress
          steps={[
            {
              label: 'Bước 1: Thu giọng đọc',
              detail: transcript ? `"${transcript}"` : 'Ghi nhận câu đọc của Thầy/Cô',
              status: transcript ? 'success' : isListening ? 'running' : 'idle',
            },
            {
              label: 'Bước 2: Phân tích Gemini AI',
              detail:
                attemptLogs.length > 0
                  ? `Model: ${attemptLogs[attemptLogs.length - 1].model}`
                  : 'Tự động Fallback nếu quá tải',
              status: step2Status,
            },
            {
              label: 'Bước 3: Chấm điểm & Sửa âm',
              detail: evaluation
                ? `Đạt ${evaluation.score}/100 điểm`
                : 'Hiển thị chi tiết từng từ & thưởng sao',
              status: step3Status,
            },
          ]}
        />

        {!speechSupported ? (
          <div className="mx-auto max-w-xl rounded-2xl border-2 border-amber-200 bg-amber-50 p-5 text-left space-y-3">
            <div className="flex items-start gap-3">
              <AlertCircle className="h-6 w-6 shrink-0 text-amber-600 mt-0.5" />
              <div>
                <h4 className="font-display text-base font-extrabold text-amber-950">
                  Trình duyệt này chưa hỗ trợ nhận diện giọng nói tự động
                </h4>
                <p className="mt-1 text-sm font-semibold text-amber-900 leading-relaxed">
                  Thầy/Cô có thể mở bằng <strong>Google Chrome / Microsoft Edge</strong> để chấm trực tiếp bằng giọng nói, hoặc dùng <strong>Ghi âm tự nghe lại</strong> &amp; <strong>Gõ câu dự phòng</strong> ngay bên dưới!
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center">
            <div className="relative flex items-center justify-center">
              {isListening && (
                <>
                  <span
                    aria-hidden="true"
                    className="absolute h-36 w-36 rounded-full bg-rose-400/25 animate-ping"
                  />
                  <span
                    aria-hidden="true"
                    className="absolute h-32 w-32 rounded-full border-4 border-rose-300/70"
                  />
                </>
              )}
              <button
                type="button"
                disabled={isEvaluating}
                onClick={isListening ? stopListening : startListening}
                aria-label={isListening ? 'Dừng thu giọng đọc' : 'Bấm để đọc'}
                className={`relative z-10 flex h-28 w-28 flex-col items-center justify-center rounded-full text-white shadow-xl transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pink-300 disabled:opacity-60 cursor-pointer ${
                  isListening
                    ? 'bg-rose-600 hover:bg-rose-700 shadow-rose-300'
                    : 'bg-gradient-to-br from-pink-500 to-rose-500 hover:from-pink-600 hover:to-rose-600 shadow-pink-300/80'
                }`}
              >
                {isListening ? (
                  <>
                    <Square className="h-9 w-9 fill-current" />
                    <span className="mt-1 text-xs font-extrabold">Dừng đọc</span>
                  </>
                ) : (
                  <>
                    <Mic className="h-10 w-10" />
                    <span className="mt-1 text-xs font-extrabold">Bấm để đọc</span>
                  </>
                )}
              </button>
            </div>

            {isListening ? (
              <div className="mt-5 flex flex-col items-center gap-2">
                <div className="flex h-8 items-center gap-1.5" aria-hidden="true">
                  {[0, 1, 2, 3, 4, 5, 6].map((i) => (
                    <span
                      key={i}
                      style={{ animationDelay: `${i * 0.1}s` }}
                      className="h-7 w-1.5 rounded-full bg-rose-500 animate-sound-bar"
                    />
                  ))}
                </div>
                <p className="text-sm sm:text-base font-extrabold text-rose-600">
                  Cô giáo AI đang lắng nghe Thầy/Cô đọc ({recognitionLang})...
                </p>
                {transcript && (
                  <p className="rounded-xl bg-slate-100 px-4 py-1.5 text-sm font-bold text-slate-700">
                    Đang nghe: &ldquo;{transcript}&rdquo;
                  </p>
                )}
              </div>
            ) : (
              <p className="mt-4 text-sm font-semibold text-slate-500">
                Bấm nút Micro màu hồng, đọc rõ câu Tiếng Anh, hệ thống sẽ tự dừng và chấm điểm ngay!
              </p>
            )}

            {micError && (
              <div className="mt-4 flex max-w-xl items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-left text-sm font-bold text-rose-800">
                <AlertCircle className="h-5 w-5 shrink-0 text-rose-500 mt-0.5" />
                <span>{micError}</span>
              </div>
            )}
          </div>
        )}

        {/* Ghi âm tự nghe lại giọng thật (Shadowing Recorder) */}
        {mediaRecorderSupported && (
          <div className="mx-auto max-w-xl rounded-2xl border border-indigo-100 bg-indigo-50/50 p-4 text-left">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs sm:text-sm font-extrabold text-indigo-900">
                  🎧 Ghi âm tự nghe lại (Shadowing — so sánh với giọng mẫu)
                </div>
                <p className="text-xs font-medium text-slate-600">
                  Hoạt động trên mọi trình duyệt (Chrome, Edge, Safari iOS) mà không tốn hạn mức AI.
                </p>
              </div>
              <button
                type="button"
                onClick={toggleShadowRecording}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold text-white shadow-sm cursor-pointer ${
                  isRecordingAudio
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-indigo-600 hover:bg-indigo-700'
                }`}
              >
                {isRecordingAudio ? (
                  <>
                    <Square className="h-3.5 w-3.5 fill-current" />
                    Dừng ghi âm
                  </>
                ) : (
                  <>
                    <Mic className="h-3.5 w-3.5" />
                    Ghi âm giọng tôi
                  </>
                )}
              </button>
            </div>
            {recorderError && (
              <p className="mt-2 text-xs font-bold text-rose-600">{recorderError}</p>
            )}
            {recordedAudioUrl && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <audio controls src={recordedAudioUrl} className="h-9 flex-1 min-w-[200px]" />
                <button
                  type="button"
                  onClick={() => onSpeakEnglish(targetEnglish)}
                  className="inline-flex h-9 items-center gap-1 rounded-xl bg-white border border-indigo-200 px-3 text-xs font-extrabold text-indigo-700 hover:bg-indigo-50 cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5" />
                  Nghe mẫu đối chiếu
                </button>
              </div>
            )}
          </div>
        )}

        {/* Chế độ gõ câu dự phòng khi không có micro */}
        {(showManualFallback || !speechSupported) && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!manualSpokenInput.trim()) return;
              setTranscript(manualSpokenInput.trim());
              evaluateSpeech(manualSpokenInput.trim());
            }}
            className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-slate-50 p-4 text-left space-y-2.5"
          >
            <label
              htmlFor="manual-spoken-input"
              className="block text-xs sm:text-sm font-extrabold text-slate-700"
            >
              ⌨️ Nhập nội dung Thầy/Cô đọc để Cô giáo AI chấm &amp; hướng dẫn phát âm:
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                id="manual-spoken-input"
                type="text"
                value={manualSpokenInput}
                onChange={(e) => setManualSpokenInput(e.target.value)}
                placeholder={`VD: ${targetEnglish}`}
                className="flex-1 rounded-xl border-2 border-slate-200 bg-white px-3.5 py-2.5 text-sm font-bold text-slate-900 focus:border-[#4f3cf5] focus:outline-none"
              />
              <button
                type="submit"
                disabled={isEvaluating || !manualSpokenInput.trim()}
                className="min-h-[42px] rounded-xl bg-[#4f3cf5] px-4 py-2 text-sm font-extrabold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
              >
                Gửi Cô giáo AI chấm
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Bước 3: Trạng thái đang chấm điểm / Lỗi (nguyên văn API) / Kết quả */}
      {isEvaluating && (
        <div className="rounded-3xl border-2 border-indigo-200 bg-indigo-50/80 p-7 text-center space-y-3">
          <div className="mx-auto h-12 w-12 animate-spin rounded-full border-4 border-indigo-200 border-t-[#4f3cf5]" />
          <h4 className="font-display text-xl font-extrabold text-indigo-950">
            Cô giáo AI đang lắng nghe và chấm điểm...
          </h4>
          <p className="text-sm font-semibold text-indigo-700">
            Câu vừa thu được: &ldquo;{transcript}&rdquo;
          </p>
          {attemptLogs.length > 0 && (
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              {attemptLogs.map((log) => (
                <span
                  key={log.model}
                  className={`rounded-full px-3 py-1 font-mono text-xs font-bold ${
                    log.status === 'trying'
                      ? 'bg-indigo-200 text-indigo-900'
                      : log.status === 'failed'
                        ? 'bg-rose-100 text-rose-700 line-through'
                        : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  {log.model} {log.status === 'trying' ? '⏳' : log.status === 'failed' ? '↻ Fallback' : '✓'}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {apiError && !isEvaluating && (
        <div className="rounded-3xl border-2 border-rose-300 bg-rose-50 p-6 text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-100 text-rose-600">
            <AlertCircle className="h-6 w-6" />
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-3 py-1 text-xs font-extrabold text-white">
            Đã dừng do lỗi
          </div>
          <h4 className="font-display text-lg font-extrabold text-rose-950">
            Chưa thể chấm điểm — Chi tiết lỗi từ API:
          </h4>
          <p className="mx-auto max-w-2xl rounded-2xl border border-rose-200 bg-white px-4 py-3 font-mono text-xs sm:text-sm font-bold text-rose-700 break-words">
            {apiError}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            {isMissingKeyErr ? (
              <button
                type="button"
                onClick={onOpenApiSettings}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-[#4f3cf5] px-5 py-2.5 text-sm font-extrabold text-white hover:bg-indigo-700 cursor-pointer"
              >
                <KeyRound className="h-4 w-4" />
                Mở Settings để nhập Gemini API Key
              </button>
            ) : (
              <>
                {transcript && (
                  <button
                    type="button"
                    onClick={() => evaluateSpeech(transcript)}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-rose-600 px-5 py-2.5 text-sm font-extrabold text-white hover:bg-rose-700 cursor-pointer"
                  >
                    <RefreshCw className="h-4 w-4" />
                    Thử chấm lại câu vừa đọc
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenApiSettings}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl border-2 border-rose-200 bg-white px-4 py-2.5 text-sm font-extrabold text-rose-800 hover:bg-rose-100 cursor-pointer"
                >
                  <KeyRound className="h-4 w-4" />
                  Đổi API Key / Model
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {evaluation && !isEvaluating && (
        <div className="rounded-3xl border-2 border-emerald-200 bg-white p-5 sm:p-7 shadow-lg shadow-emerald-100/60 space-y-5">
          {/* Điểm số & Sao thưởng */}
          <div className="flex flex-col items-center justify-between gap-4 rounded-2xl bg-gradient-to-r from-indigo-50 via-amber-50 to-emerald-50 p-5 sm:flex-row">
            <div className="flex items-center gap-4">
              <div
                className={`flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-2xl font-display font-extrabold text-white shadow-md tabular-nums ${
                  evaluation.score >= 80
                    ? 'bg-emerald-500'
                    : evaluation.score >= 60
                      ? 'bg-amber-500'
                      : 'bg-rose-500'
                }`}
              >
                <span className="text-3xl leading-none">{evaluation.score}</span>
                <span className="text-[11px] opacity-90">/ 100 điểm</span>
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-1.5 text-2xl" aria-label={`Thưởng ${evaluation.stars} sao`}>
                  {Array.from({ length: 3 }).map((_, idx) => (
                    <span
                      key={idx}
                      className={idx < evaluation.stars ? 'opacity-100' : 'opacity-25 grayscale'}
                    >
                      ⭐
                    </span>
                  ))}
                  <span className="rounded-full bg-amber-300 px-2.5 py-0.5 text-xs font-extrabold text-amber-950">
                    +{evaluation.stars} Stars
                  </span>
                  {evaluation.modelUsed && (
                    <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 font-mono text-[11px] font-bold text-indigo-800">
                      {evaluation.modelUsed}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm font-bold text-slate-600">
                  Nội dung đã chấm:{' '}
                  <span className="text-slate-900">&ldquo;{transcript}&rdquo;</span>
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                speakVietnamese(`${evaluation.shortFeedback} ${evaluation.encouragement}`)
              }
              className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-2xl bg-[#4f3cf5] px-4 py-2.5 text-sm font-extrabold text-white shadow hover:bg-indigo-700 cursor-pointer"
            >
              <Volume2 className="h-4 w-4" />
              Nghe lại lời nhận xét
            </button>
          </div>

          {/* Phân tích từng từ */}
          {evaluation.wordAnalysis.length > 0 && (
            <div className="space-y-3">
              <h4 className="font-display text-base font-extrabold text-slate-800">
                Chi tiết từng từ trong câu:
              </h4>
              <div className="flex flex-wrap gap-2">
                {evaluation.wordAnalysis.map((item, idx) => (
                  <span
                    key={`${item.word}-${idx}`}
                    className={`inline-flex items-center gap-1.5 rounded-2xl border-2 px-3.5 py-2 text-base font-extrabold ${
                      item.correct
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                        : 'border-rose-300 bg-rose-50 text-rose-800'
                    }`}
                  >
                    {item.correct ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    ) : (
                      <XCircle className="h-4 w-4 text-rose-600 shrink-0" />
                    )}
                    <span>{item.word}</span>
                  </span>
                ))}
              </div>

              {evaluation.wordAnalysis.some((w) => !w.correct && w.tip) && (
                <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4 space-y-2">
                  <div className="text-sm font-extrabold text-rose-900">
                    🎯 Gợi ý chỉnh phát âm dễ hiểu từ Cô giáo AI:
                  </div>
                  <ul className="space-y-1.5 text-sm font-semibold text-rose-950">
                    {evaluation.wordAnalysis
                      .filter((w) => !w.correct && w.tip)
                      .map((w, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="font-extrabold text-rose-700">• {w.word}:</span>
                          <span>{w.tip}</span>
                        </li>
                      ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* Nhận xét & Lời động viên */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-indigo-100 bg-indigo-50/70 p-4">
              <div className="text-xs font-extrabold uppercase tracking-wider text-indigo-700">
                👩‍🏫 Nhận xét của Cô giáo AI
              </div>
              <p className="mt-1.5 text-base font-bold text-slate-800 leading-relaxed">
                {evaluation.shortFeedback}
              </p>
            </div>
            <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4">
              <div className="text-xs font-extrabold uppercase tracking-wider text-amber-800">
                💛 Lời động viên
              </div>
              <p className="mt-1.5 text-base font-bold text-amber-950 leading-relaxed">
                {evaluation.encouragement}
              </p>
            </div>
          </div>

          {/* Nút Luyện lại & Câu tiếp theo */}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={handleRetry}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-2xl border-2 border-slate-200 bg-white px-6 py-2.5 text-base font-extrabold text-slate-800 hover:bg-slate-50 active:scale-95 cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" />
              Luyện lại
            </button>
            <button
              type="button"
              onClick={handleNextPhrase}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-2xl bg-[#ff9f0a] px-6 py-2.5 text-base font-extrabold text-white shadow-md shadow-amber-200 hover:bg-amber-500 active:scale-95 cursor-pointer"
            >
              <span>Câu tiếp theo</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
