import React, { useRef, useState } from 'react';
import { Camera, Flame, RotateCcw, Settings, Volume2, VolumeX } from 'lucide-react';
import type { GeminiModelId } from '../types';
import { getEmiRankTitle } from '../data/phrases';
import { compressImageFile } from '../utils/storage';

const DEFAULT_LOGO_SRC = '/assets/aistudio/logo_truong_49a4ced0.png';

interface HeaderProps {
  stars: number;
  streakDays: number;
  hasPersonalKey: boolean;
  serverAiReady: boolean;
  currentModel: GeminiModelId;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onPlayRewardPreview: () => void;
  onOpenApiSettings: () => void;
  logoSrc: string | null;
  onUpdateLogo: (dataUrl: string | null) => void;
  onNotify: (message: string) => void;
}

export const Header: React.FC<HeaderProps> = ({
  stars,
  streakDays,
  hasPersonalKey,
  serverAiReady,
  currentModel,
  soundEnabled,
  onToggleSound,
  onPlayRewardPreview,
  onOpenApiSettings,
  logoSrc,
  onUpdateLogo,
  onNotify,
}) => {
  const logoInputRef = useRef<HTMLInputElement>(null);
  const [logoImgError, setLogoImgError] = useState(false);

  const rankTitle = getEmiRankTitle(stars);

  const handleLogoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify('Vui lòng chọn tệp hình ảnh (PNG, JPG, WEBP).');
      return;
    }
    try {
      const compressed = await compressImageFile(file, 280);
      setLogoImgError(false);
      onUpdateLogo(compressed);
      onNotify('Đã cập nhật ảnh Logo trường thành công!');
    } catch {
      onNotify('Không thể tải ảnh lên. Thầy/Cô vui lòng thử chọn một ảnh khác nhé!');
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-[#4f3cf5] text-white shadow-lg shadow-indigo-950/20">
      <div className="mx-auto max-w-7xl px-3 py-3 sm:px-6 sm:py-3.5">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          {/* Bên trái: Logo trường, tiêu đề & dòng phụ */}
          <div className="flex items-center gap-3 sm:gap-3.5 min-w-0">
            <div className="relative shrink-0 group">
              <button
                type="button"
                onClick={() => logoInputRef.current?.click()}
                title="Bấm để tải lên Logo Trường Tiểu học Lê Kim Lăng"
                className="relative flex h-13 w-13 sm:h-15 sm:w-15 items-center justify-center overflow-hidden rounded-2xl bg-white p-1 shadow-md ring-2 ring-white/80 transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-300 cursor-pointer"
              >
                {!logoImgError ? (
                  <img
                    src={logoSrc || DEFAULT_LOGO_SRC}
                    alt="Logo Trường Tiểu học Lê Kim Lăng"
                    referrerPolicy="no-referrer"
                    onError={() => setLogoImgError(true)}
                    className="h-full w-full rounded-xl object-contain"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center rounded-xl bg-indigo-50 text-[#4f3cf5] font-display font-extrabold text-xs">
                    <span>LKL</span>
                  </div>
                )}
                <span className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900/60 opacity-0 transition-opacity group-hover:opacity-100 text-[10px] font-bold text-white">
                  <Camera className="h-3.5 w-3.5 mb-0.5" />
                  Đổi logo
                </span>
              </button>
              {logoSrc && (
                <button
                  type="button"
                  onClick={() => {
                    setLogoImgError(false);
                    onUpdateLogo(null);
                    onNotify('Đã khôi phục logo mặc định.');
                  }}
                  title="Khôi phục logo mặc định"
                  aria-label="Khôi phục logo mặc định"
                  className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-amber-300 text-amber-950 shadow hover:bg-amber-200 cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                </button>
              )}
              <input
                ref={logoInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleLogoUpload}
              />
            </div>

            <div className="min-w-0 flex-1">
              <h1 className="font-display text-base sm:text-lg lg:text-xl font-extrabold uppercase tracking-wide text-white leading-tight">
                CLASSROOM LANGUAGE FOR LE KIM LANG&apos;S PRIMARY TEACHERS
              </h1>
              <p className="mt-0.5 text-xs sm:text-sm font-bold text-amber-300 leading-snug">
                Bộ công cụ đút túi kỹ thuật số câu lệnh Tiếng Anh lớp học cho giáo viên Trường Tiểu học Lê Kim Lăng (Tháng 12)
              </p>
            </div>
          </div>

          {/* Bên phải: Huy hiệu, Nút Settings (API Key) + dòng chữ đỏ, Âm thanh */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Nút Settings (AI & API Key) — Tự động dùng API Trường, đổi key cá nhân khi cần */}
            <button
              type="button"
              onClick={onOpenApiSettings}
              title={`Thiết lập Model AI & API Key (Đang chọn: ${currentModel})`}
              className="group inline-flex items-center gap-2 rounded-2xl border-2 border-white/80 bg-white px-3 py-1.5 text-left shadow-md transition-all hover:bg-amber-50 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 cursor-pointer"
            >
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-xl ${
                  hasPersonalKey || serverAiReady
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-indigo-100 text-indigo-700'
                }`}
              >
                <Settings className="h-4 w-4" />
              </span>
              <span className="flex flex-col leading-tight">
                <span className="text-xs font-extrabold text-slate-900 whitespace-nowrap">
                  Settings (AI){' '}
                  {hasPersonalKey ? (
                    <span className="text-emerald-600">● Key cá nhân</span>
                  ) : serverAiReady ? (
                    <span className="text-emerald-600">● Tự động sẵn sàng</span>
                  ) : (
                    <span className="text-indigo-600">● Chế độ tự động</span>
                  )}
                </span>
                <span className="text-[11px] font-bold text-slate-500 whitespace-nowrap">
                  {hasPersonalKey || serverAiReady
                    ? `Model: ${currentModel}`
                    : 'Tự động AI (đổi key khi cần)'}
                </span>
              </span>
            </button>

            {/* Pill 1: Danh hiệu EMI */}
            <div
              title="Danh hiệu tăng theo số sao: 0-9 Tập sự, 10-29 Giao tiếp, 30+ Đạt chuẩn EMI"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/45 bg-white/15 px-3 py-1.5 text-xs sm:text-sm font-bold text-white backdrop-blur-sm whitespace-nowrap"
            >
              <span aria-hidden="true">🎖️</span>
              <span>{rankTitle}</span>
            </div>

            {/* Pill 2: Số sao tích lũy + Streak */}
            <div
              title="Tổng số sao tích lũy từ luyện đọc và trò chơi"
              className="inline-flex items-center gap-1.5 rounded-full bg-amber-300 px-3 py-1.5 text-xs sm:text-sm font-extrabold text-amber-950 shadow-sm tabular-nums whitespace-nowrap"
            >
              <span aria-hidden="true">⭐</span>
              <span>{stars} Stars</span>
              {streakDays > 0 && (
                <span
                  title={`Chuỗi ${streakDays} ngày luyện tập liên tiếp`}
                  className="ml-1 inline-flex items-center gap-0.5 rounded-full bg-orange-500 px-1.5 py-0.5 text-[11px] font-extrabold text-white"
                >
                  <Flame className="h-3 w-3" />
                  {streakDays}
                </span>
              )}
            </div>

            {/* Pill 3: Âm thanh khen thưởng */}
            <button
              type="button"
              onClick={onPlayRewardPreview}
              title="Bấm để nghe thử âm thanh khen thưởng vui tai"
              className="inline-flex items-center gap-1.5 rounded-full bg-pink-500 px-3 py-1.5 text-xs sm:text-sm font-bold text-white shadow-sm transition-all hover:bg-pink-400 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white whitespace-nowrap cursor-pointer"
            >
              <span aria-hidden="true">🏅</span>
              <span className="hidden sm:inline">Âm thanh khen thưởng</span>
            </button>

            {/* Nút bật/tắt âm thanh hiệu ứng */}
            <button
              type="button"
              onClick={onToggleSound}
              aria-label={soundEnabled ? 'Tắt âm thanh hiệu ứng' : 'Bật âm thanh hiệu ứng'}
              title={
                soundEnabled
                  ? 'Đang bật âm thanh hiệu ứng (Bấm để tắt)'
                  : 'Đang tắt âm thanh hiệu ứng (Bấm để bật)'
              }
              className={`inline-flex h-10 w-10 items-center justify-center rounded-full border transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 cursor-pointer ${
                soundEnabled
                  ? 'border-white/40 bg-white/20 text-white hover:bg-white/30'
                  : 'border-rose-300/60 bg-rose-500/80 text-white hover:bg-rose-500'
              }`}
            >
              {soundEnabled ? (
                <Volume2 className="h-5 w-5" />
              ) : (
                <VolumeX className="h-5 w-5" />
              )}
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
