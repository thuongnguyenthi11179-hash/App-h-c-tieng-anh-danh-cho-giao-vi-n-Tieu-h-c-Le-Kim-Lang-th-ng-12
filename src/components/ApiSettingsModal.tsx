import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { GeminiModelId } from '../types';
import { GEMINI_MODEL_CARDS } from '../services/gemini';

interface ApiSettingsModalProps {
  isOpen: boolean;
  serverAiReady: boolean;
  currentApiKey: string;
  currentModel: GeminiModelId;
  onSave: (apiKey: string, model: GeminiModelId) => void;
  onClearKey: () => void;
  onClose: () => void;
}

export const ApiSettingsModal: React.FC<ApiSettingsModalProps> = ({
  isOpen,
  serverAiReady,
  currentApiKey,
  currentModel,
  onSave,
  onClearKey,
  onClose,
}) => {
  const [apiKeyInput, setApiKeyInput] = useState(currentApiKey);
  const [selectedModel, setSelectedModel] = useState<GeminiModelId>(currentModel);
  const [showKey, setShowKey] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setApiKeyInput(currentApiKey);
      setSelectedModel(currentModel);
      setErrorMsg(null);
    }
  }, [isOpen, currentApiKey, currentModel]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = apiKeyInput.trim();
    if (cleaned && cleaned.length < 20) {
      setErrorMsg(
        'Khóa API có vẻ chưa đầy đủ (quá ngắn). Thầy/Cô có thể để trống để dùng API tự động của trường hoặc dán đầy đủ khóa API cá nhân nhé!'
      );
      return;
    }
    onSave(cleaned, selectedModel);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="api-settings-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-3 sm:p-5 backdrop-blur-sm overflow-y-auto"
    >
      <div className="my-auto w-full max-w-2xl rounded-3xl border-2 border-indigo-200 bg-white shadow-2xl overflow-hidden">
        {/* Header modal */}
        <div className="flex items-start justify-between gap-3 bg-gradient-to-r from-[#4f3cf5] via-indigo-600 to-violet-600 px-5 py-4 sm:px-6 sm:py-5 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/15">
              <KeyRound className="h-6 w-6 text-amber-300" />
            </div>
            <div>
              <h2
                id="api-settings-title"
                className="font-display text-xl sm:text-2xl font-extrabold leading-tight"
              >
                Thiết lập Model AI &amp; API Key
              </h2>
              <p className="mt-0.5 text-xs sm:text-sm font-semibold text-indigo-100">
                Giáo viên có thể dùng ngay API tự động của Trường — không cần nhập key!
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ thiết lập"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white hover:bg-white/25 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          {/* Trạng thái API tự động của Trường */}
          <div
            className={`rounded-2xl border-2 p-4 space-y-1.5 ${
              serverAiReady
                ? 'border-emerald-200 bg-emerald-50/90'
                : 'border-amber-200 bg-amber-50/90'
            }`}
          >
            <div className="flex items-center gap-2 text-sm font-extrabold">
              <span>{serverAiReady ? '✅' : '⚡'}</span>
              <span className={serverAiReady ? 'text-emerald-900' : 'text-amber-950'}>
                {serverAiReady
                  ? 'Hệ thống AI tự động của Trường đã sẵn sàng!'
                  : 'Chế độ AI tự động cho Giáo viên (không cần nhập API key)'}
              </span>
            </div>
            <p className="text-xs sm:text-sm font-semibold text-slate-700 leading-relaxed">
              {serverAiReady
                ? 'Thầy/Cô không cần nhập API Key — chỉ cần đóng cửa sổ này và vào học ngay. Chỉ nhập API Key cá nhân bên dưới khi muốn dùng hạn mức riêng.'
                : 'Quản trị viên chỉ cần dán 1 khóa GEMINI_API_KEY vào Vercel (Settings → Environment Variables) là toàn bộ giáo viên vào học tự động không cần nhập key. Hoặc Thầy/Cô có thể nhập khóa cá nhân dự phòng bên dưới.'}
            </p>
          </div>

          {/* Chọn Model AI dạng thẻ (Cards) */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-extrabold text-slate-800 flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-[#4f3cf5]" />
                Chọn Model AI ưu tiên (Tự động dự phòng khi quá tải)
              </span>
              <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-2.5 py-0.5">
                Auto-Fallback Bật
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {GEMINI_MODEL_CARDS.map((card) => {
                const isSelected = selectedModel === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => setSelectedModel(card.id)}
                    className={`relative flex flex-col justify-between rounded-2xl border-2 p-3.5 text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'border-[#4f3cf5] bg-indigo-50/80 ring-2 ring-indigo-200 shadow-sm'
                        : 'border-slate-200 bg-white hover:border-indigo-300 hover:bg-slate-50'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold ${
                            isSelected
                              ? 'bg-[#4f3cf5] text-white'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {card.badge}
                        </span>
                        {isSelected && (
                          <CheckCircle2 className="h-4 w-4 text-[#4f3cf5] shrink-0" />
                        )}
                      </div>
                      <div className="mt-2 font-mono text-xs font-extrabold text-slate-900 break-all">
                        {card.id}
                      </div>
                      <p className="mt-1.5 text-xs font-medium text-slate-600 leading-relaxed">
                        {card.description}
                      </p>
                    </div>
                    <div className="mt-2.5 pt-2 border-t border-slate-200/70 text-[11px] font-extrabold text-indigo-700">
                      {card.speedLabel}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Ô nhập API Key cá nhân (Tùy chọn dự phòng) */}
          <div className="space-y-2 border-t border-slate-100 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="gemini-api-key-input"
                className="block text-sm font-extrabold text-slate-800"
              >
                API Key cá nhân (Không bắt buộc — dùng dự phòng khi hết hạn mức chung)
              </label>
              <a
                href="https://aistudio.google.com/api-keys"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-extrabold text-rose-600 hover:text-rose-800 underline"
              >
                <span>Lấy key miễn phí tại AI Studio</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            <div className="relative">
              <input
                id="gemini-api-key-input"
                type={showKey ? 'text' : 'password'}
                value={apiKeyInput}
                onChange={(e) => {
                  setApiKeyInput(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="Để trống để dùng API tự động của trường (hoặc dán AIzaSy...)"
                autoComplete="off"
                spellCheck={false}
                className="w-full rounded-2xl border-2 border-slate-200 bg-slate-50 py-3.5 pl-4 pr-12 font-mono text-sm font-semibold text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-[#4f3cf5] focus:bg-white focus:outline-none focus:ring-4 focus:ring-indigo-100"
              />
              <button
                type="button"
                onClick={() => setShowKey((prev) => !prev)}
                aria-label={showKey ? 'Ẩn API key' : 'Hiện API key'}
                className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-200/70 hover:text-slate-800 cursor-pointer"
              >
                {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errorMsg && (
              <p className="text-xs sm:text-sm font-bold text-rose-600">{errorMsg}</p>
            )}
          </div>

          <div className="flex items-center gap-2 rounded-xl bg-slate-100/90 px-3.5 py-2.5 text-xs font-semibold text-slate-600">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>
              API Key chung được bảo vệ an toàn trên máy chủ Vercel. Nếu nhập key cá nhân, key chỉ lưu cục bộ trên máy Thầy/Cô.
            </span>
          </div>

          {/* Nút hành động */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div>
              {currentApiKey && (
                <button
                  type="button"
                  onClick={() => {
                    setApiKeyInput('');
                    onClearKey();
                  }}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs sm:text-sm font-extrabold text-rose-700 hover:bg-rose-100 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                  Chuyển về API tự động
                </button>
              )}
            </div>

            <div className="flex items-center gap-2.5 ml-auto">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] rounded-2xl border-2 border-slate-200 bg-white px-4 py-2 text-sm font-extrabold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Đóng
              </button>
              <button
                type="submit"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-[#4f3cf5] px-6 py-2.5 text-sm sm:text-base font-extrabold text-white shadow-md shadow-indigo-200 hover:bg-indigo-700 active:scale-95 cursor-pointer"
              >
                <CheckCircle2 className="h-5 w-5" />
                Lưu thiết lập
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
