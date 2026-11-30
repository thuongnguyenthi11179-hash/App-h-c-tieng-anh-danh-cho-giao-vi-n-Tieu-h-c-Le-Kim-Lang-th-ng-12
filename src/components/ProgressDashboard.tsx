import React, { useMemo, useRef, useState } from 'react';
import {
  Award,
  Download,
  Flame,
  GraduationCap,
  Upload,
  Zap,
} from 'lucide-react';
import type {
  AppBackupData,
  Phrase,
  PronunciationHistoryItem,
} from '../types';
import { getEmiRankTitle } from '../data/phrases';

interface ProgressDashboardProps {
  corePhrases: readonly Phrase[];
  customPhrases: Phrase[];
  savedIds: string[];
  masteredIds: string[];
  stars: number;
  gameScore: number;
  streakDays: number;
  bestBlitzScore: number;
  bestBlitzStreak: number;
  pronunciationHistory: PronunciationHistoryItem[];
  teacherName: string;
  onChangeTeacherName: (name: string) => void;
  onExportBackup: () => void;
  onImportBackup: (data: AppBackupData) => void;
  onNotify: (msg: string) => void;
}

export const ProgressDashboard: React.FC<ProgressDashboardProps> = ({
  corePhrases,
  customPhrases,
  savedIds,
  masteredIds,
  stars,
  gameScore,
  streakDays,
  bestBlitzScore,
  bestBlitzStreak,
  pronunciationHistory,
  teacherName,
  onChangeTeacherName,
  onExportBackup,
  onImportBackup,
  onNotify,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [downloadingCert, setDownloadingCert] = useState(false);

  const rankTitle = getEmiRankTitle(stars);
  const nextMilestone = stars < 10 ? 10 : stars < 30 ? 30 : 50;
  const milestonePct = Math.min(100, Math.round((stars / nextMilestone) * 100));

  // Thống kê theo nhóm câu lệnh (dùng cho biểu đồ cột ngang SVG/data-driven)
  const categoryStats = useMemo(() => {
    const groups: Array<{
      label: string;
      emoji: string;
      color: string;
      items: Phrase[];
    }> = [
      {
        label: 'Khen ngợi',
        emoji: '👏',
        color: '#10b981',
        items: corePhrases.filter((p) => p.category === 'Khen ngợi'),
      },
      {
        label: 'Động viên',
        emoji: '💪',
        color: '#0ea5e9',
        items: corePhrases.filter((p) => p.category === 'Động viên'),
      },
      {
        label: 'Tương tác lớp học',
        emoji: '🙋',
        color: '#8b5cf6',
        items: corePhrases.filter((p) => p.category === 'Tương tác lớp học'),
      },
      {
        label: 'AI / Tự thêm',
        emoji: '✨',
        color: '#f59e0b',
        items: customPhrases.filter(
          (p) => savedIds.includes(p.id) || p.category === 'Cá nhân tự thêm'
        ),
      },
    ];

    return groups.map((g) => {
      const total = g.items.length;
      const mastered = g.items.filter((p) => masteredIds.includes(p.id)).length;
      const pct = total > 0 ? Math.round((mastered / total) * 100) : 0;
      return { ...g, total, mastered, pct };
    });
  }, [corePhrases, customPhrases, savedIds, masteredIds]);

  const recentScores = useMemo(
    () => pronunciationHistory.slice(-10),
    [pronunciationHistory]
  );

  const avgPronunciationScore = useMemo(() => {
    if (!pronunciationHistory.length) return 0;
    const sum = pronunciationHistory.reduce((acc, item) => acc + item.score, 0);
    return Math.round(sum / pronunciationHistory.length);
  }, [pronunciationHistory]);

  // Tính tọa độ biểu đồ đường tiến bộ phát âm (SVG Chart theo d3-visualization pattern B)
  const chartPoints = useMemo(() => {
    if (!recentScores.length) return [];
    const width = 520;
    const height = 160;
    const padX = 36;
    const padY = 20;
    const innerW = width - padX * 2;
    const innerH = height - padY * 2;

    return recentScores.map((item, idx) => {
      const x =
        recentScores.length === 1
          ? width / 2
          : padX + (idx / (recentScores.length - 1)) * innerW;
      const y = padY + innerH - (item.score / 100) * innerH;
      return { x, y, item };
    });
  }, [recentScores]);

  const polylineStr = chartPoints.map((p) => `${p.x},${p.y}`).join(' ');
  const areaPathStr = useMemo(() => {
    if (chartPoints.length < 2) return '';
    const first = chartPoints[0];
    const last = chartPoints[chartPoints.length - 1];
    return `M ${first.x},140 L ${polylineStr} L ${last.x},140 Z`;
  }, [chartPoints, polylineStr]);

  // Vẽ & tải Chứng nhận EMI chất lượng cao bằng HTML5 Canvas
  const handleDownloadCertificate = () => {
    setDownloadingCert(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1400;
      canvas.height = 960;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Nền kem trang nhã
      ctx.fillStyle = '#fffdf7';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Viền kép Indigo & Vàng kim
      ctx.strokeStyle = '#4f3cf5';
      ctx.lineWidth = 18;
      ctx.strokeRect(36, 36, canvas.width - 72, canvas.height - 72);

      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 5;
      ctx.strokeRect(64, 64, canvas.width - 128, canvas.height - 128);

      // Tiêu đề trường
      ctx.fillStyle = '#4f3cf5';
      ctx.font = 'bold 34px Nunito, Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('TRƯỜNG TIỂU HỌC LÊ KIM LĂNG', canvas.width / 2, 155);

      ctx.fillStyle = '#b45309';
      ctx.font = 'bold 58px Nunito, Arial, sans-serif';
      ctx.fillText('GIẤY CHỨNG NHẬN LUYỆN TẬP EMI', canvas.width / 2, 245);

      ctx.fillStyle = '#475569';
      ctx.font = '600 28px Nunito, Arial, sans-serif';
      ctx.fillText(
        'Trân trọng ghi nhận sự nỗ lực rèn luyện Tiếng Anh lớp học của:',
        canvas.width / 2,
        325
      );

      // Tên giáo viên
      const displayName = teacherName.trim() || 'Thầy/Cô Trường Tiểu học Lê Kim Lăng';
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 62px Nunito, Arial, sans-serif';
      ctx.fillText(displayName, canvas.width / 2, 425);

      // Đường gạch vàng dưới tên
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(350, 455);
      ctx.lineTo(1050, 455);
      ctx.stroke();

      // Danh hiệu & số liệu
      ctx.fillStyle = '#4f3cf5';
      ctx.font = 'bold 38px Nunito, Arial, sans-serif';
      ctx.fillText(`Danh hiệu đạt được: ${rankTitle}`, canvas.width / 2, 535);

      ctx.fillStyle = '#1e293b';
      ctx.font = 'bold 30px Nunito, Arial, sans-serif';
      ctx.fillText(
        `⭐ ${stars} Sao tích lũy   •   ✅ ${masteredIds.length} Câu đã thuộc   •   🏆 ${gameScore} Điểm trò chơi`,
        canvas.width / 2,
        625
      );

      if (avgPronunciationScore > 0) {
        ctx.fillStyle = '#047857';
        ctx.font = 'bold 28px Nunito, Arial, sans-serif';
        ctx.fillText(
          `🎤 Điểm phát âm trung bình với Cô giáo AI: ${avgPronunciationScore}/100`,
          canvas.width / 2,
          685
        );
      }

      ctx.fillStyle = '#64748b';
      ctx.font = 'italic 24px Nunito, Arial, sans-serif';
      const today = new Date().toLocaleDateString('vi-VN');
      ctx.fillText(
        `Chương trình Classroom Language Pocket Toolkit (Tháng 12) — Ngày cấp: ${today}`,
        canvas.width / 2,
        820
      );

      const url = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = `chung-nhan-emi-le-kim-lang.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      onNotify('🏅 Đã tải ảnh Chứng nhận luyện tập EMI về máy!');
    } finally {
      setDownloadingCert(false);
    }
  };

  const handleImportFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as AppBackupData;
        if (!parsed || typeof parsed.stars !== 'number' || !Array.isArray(parsed.savedIds)) {
          throw new Error('File sao lưu không đúng định dạng.');
        }
        onImportBackup(parsed);
      } catch {
        onNotify('File sao lưu không hợp lệ. Vui lòng chọn file .json xuất từ ứng dụng này!');
      }
    };
    reader.readAsText(file);
  };

  return (
    <section aria-label="Tiến Độ và Thống Kê EMI" className="space-y-6">
      {/* Banner tím than sang trọng */}
      <div className="rounded-3xl bg-gradient-to-r from-[#4f3cf5] via-indigo-600 to-violet-600 p-5 sm:p-7 text-white shadow-lg">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-extrabold text-amber-300">
              <GraduationCap className="h-4 w-4" />
              <span>EMI TEACHER ANALYTICS</span>
            </div>
            <h2 className="mt-2 font-display text-2xl sm:text-3xl font-extrabold">
              TIẾN ĐỘ &amp; THỐNG KÊ RÈN LUYỆN EMI
            </h2>
            <p className="mt-1.5 text-sm sm:text-base font-semibold text-indigo-100">
              Theo dõi hành trình chinh phục Tiếng Anh lớp học, biểu đồ phát âm và tải Chứng nhận EMI của Thầy/Cô.
            </p>
          </div>

          {/* Tiến độ thăng hạng */}
          <div className="min-w-[260px] rounded-2xl bg-white/15 p-4 backdrop-blur-sm">
            <div className="flex items-center justify-between text-xs font-extrabold text-amber-200">
              <span>{rankTitle}</span>
              <span>
                {stars} / {nextMilestone} ⭐
              </span>
            </div>
            <div className="mt-2 h-3 w-full overflow-hidden rounded-full bg-white/25">
              <div
                className="h-full rounded-full bg-amber-300 transition-all duration-500"
                style={{ width: `${milestonePct}%` }}
              />
            </div>
            <p className="mt-1.5 text-[11px] font-semibold text-indigo-100">
              {stars >= 30
                ? '🎉 Chúc mừng Thầy/Cô đã đạt danh hiệu cao nhất!'
                : `Còn ${nextMilestone - stars} sao nữa để thăng hạng tiếp theo!`}
            </p>
          </div>
        </div>
      </div>

      {/* 4 Thẻ chỉ số KPI */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <div className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-extrabold uppercase text-slate-500">
            <span>Chuỗi ngày học</span>
            <Flame className="h-5 w-5 text-orange-500" />
          </div>
          <div className="mt-2 font-display text-3xl font-extrabold text-slate-900 tabular-nums">
            {streakDays} ngày
          </div>
          <p className="mt-1 text-xs font-semibold text-slate-500">
            Duy trì mỗi ngày 5 phút đứng lớp
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-extrabold uppercase text-slate-500">
            <span>Câu đã thuộc</span>
            <span className="text-lg">✅</span>
          </div>
          <div className="mt-2 font-display text-3xl font-extrabold text-emerald-700 tabular-nums">
            {masteredIds.length} câu
          </div>
          <p className="mt-1 text-xs font-semibold text-slate-500">
            Cốt lõi: {corePhrases.filter((p) => masteredIds.includes(p.id)).length}/{corePhrases.length}
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-extrabold uppercase text-slate-500">
            <span>Điểm AI trung bình</span>
            <span className="text-lg">🎤</span>
          </div>
          <div className="mt-2 font-display text-3xl font-extrabold text-indigo-700 tabular-nums">
            {avgPronunciationScore > 0 ? `${avgPronunciationScore}/100` : '—'}
          </div>
          <p className="mt-1 text-xs font-semibold text-slate-500">
            Tổng {pronunciationHistory.length} lượt chấm phát âm
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-extrabold uppercase text-slate-500">
            <span>Kỷ lục Phản Xạ 3s</span>
            <Zap className="h-5 w-5 text-amber-500" />
          </div>
          <div className="mt-2 font-display text-3xl font-extrabold text-amber-600 tabular-nums">
            {bestBlitzScore} đ
          </div>
          <p className="mt-1 text-xs font-semibold text-slate-500">
            Combo tối đa: {bestBlitzStreak} 🔥
          </p>
        </div>
      </div>

      {/* Hàng 2 biểu đồ trực quan */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Biểu đồ 1: Mức độ thành thạo theo nhóm câu lệnh */}
        <div className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm space-y-4">
          <h3 className="font-display text-lg font-extrabold text-slate-900">
            📊 Mức Độ Thuộc Theo Nhóm Câu Lệnh
          </h3>

          <div className="space-y-4">
            {categoryStats.map((cat) => (
              <div key={cat.label} className="space-y-1.5">
                <div className="flex items-center justify-between text-sm font-extrabold text-slate-800">
                  <span>
                    {cat.emoji} {cat.label}
                  </span>
                  <span className="tabular-nums text-slate-600">
                    {cat.mastered}/{cat.total} ({cat.pct}%)
                  </span>
                </div>
                <div className="h-3.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${cat.pct}%`,
                      backgroundColor: cat.color,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Biểu đồ 2: Đường tiến bộ điểm phát âm (SVG Chart) */}
        <div className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-lg font-extrabold text-slate-900">
              📈 Tiến Bộ Phát Âm Với Cô Giáo AI
            </h3>
            <span className="text-xs font-bold text-slate-400">
              {recentScores.length} lượt gần nhất
            </span>
          </div>

          {recentScores.length === 0 ? (
            <div className="flex min-h-[180px] flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 p-6 text-center">
              <span className="text-3xl mb-2">🎙️</span>
              <p className="text-sm font-bold text-slate-600">
                Chưa có dữ liệu luyện phát âm.
              </p>
              <p className="mt-1 text-xs font-medium text-slate-500">
                Hãy sang tab <strong>Cô Giáo AI Sửa Lỗi</strong> luyện đọc 1 câu để biểu đồ tiến bộ bắt đầu hiển thị nhé!
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <svg
                viewBox="0 0 520 175"
                className="w-full h-auto"
                role="img"
                aria-label="Biểu đồ đường điểm phát âm qua các lần luyện tập"
              >
                {/* Lưới ngang 0, 50, 100 */}
                {[0, 50, 100].map((val) => {
                  const y = 20 + 120 - (val / 100) * 120;
                  return (
                    <g key={val}>
                      <line
                        x1="36"
                        y1={y}
                        x2="484"
                        y2={y}
                        stroke="#e2e8f0"
                        strokeDasharray="4 4"
                      />
                      <text
                        x="28"
                        y={y + 4}
                        textAnchor="end"
                        fontSize="11"
                        fontWeight="700"
                        fill="#94a3b8"
                      >
                        {val}
                      </text>
                    </g>
                  );
                })}

                {areaPathStr && (
                  <path d={areaPathStr} fill="rgba(79, 60, 245, 0.12)" />
                )}

                {chartPoints.length >= 2 && (
                  <polyline
                    fill="none"
                    stroke="#4f3cf5"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={polylineStr}
                  />
                )}

                {chartPoints.map(({ x, y, item }, i) => (
                  <g key={item.id}>
                    <circle
                      cx={x}
                      cy={y}
                      r="6"
                      fill="#ffffff"
                      stroke="#4f3cf5"
                      strokeWidth="3"
                    />
                    <text
                      x={x}
                      y={y - 11}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="800"
                      fill="#1e1b4b"
                    >
                      {item.score}
                    </text>
                    <text
                      x={x}
                      y="162"
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="700"
                      fill="#64748b"
                    >
                      #{i + 1}
                    </text>
                  </g>
                ))}
              </svg>
            </div>
          )}
        </div>
      </div>

      {/* Chứng nhận luyện tập EMI & Sao lưu dữ liệu JSON */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Chứng nhận EMI */}
        <div className="rounded-3xl border-2 border-amber-200 bg-gradient-to-br from-amber-50 via-white to-indigo-50/60 p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-300 text-amber-950">
              <Award className="h-6 w-6" />
            </div>
            <div>
              <h3 className="font-display text-lg font-extrabold text-slate-900">
                🏅 Tải Chứng Nhận Luyện Tập EMI
              </h3>
              <p className="text-xs font-semibold text-slate-600">
                Lưu kỷ niệm hoặc báo cáo tổ chuyên môn Trường TH Lê Kim Lăng
              </p>
            </div>
          </div>

          <div>
            <label
              htmlFor="teacher-name-cert"
              className="mb-1 block text-xs font-extrabold uppercase text-slate-600"
            >
              Họ và tên Thầy/Cô in trên Chứng nhận
            </label>
            <input
              id="teacher-name-cert"
              type="text"
              value={teacherName}
              onChange={(e) => onChangeTeacherName(e.target.value)}
              placeholder="VD: Cô Nguyễn Thị Lan - GV Lớp 3A"
              className="w-full rounded-2xl border-2 border-amber-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-900 focus:border-[#4f3cf5] focus:outline-none"
            />
          </div>

          <button
            type="button"
            disabled={downloadingCert}
            onClick={handleDownloadCertificate}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-2xl bg-[#4f3cf5] px-5 py-2.5 text-sm font-extrabold text-white shadow hover:bg-indigo-700 active:scale-95 cursor-pointer"
          >
            <Download className="h-4 w-4" />
            <span>
              {downloadingCert ? 'Đang tạo ảnh...' : 'Tải ảnh Chứng nhận EMI (.png)'}
            </span>
          </button>
        </div>

        {/* Sao lưu & Khôi phục dữ liệu */}
        <div className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm space-y-4">
          <div>
            <h3 className="font-display text-lg font-extrabold text-slate-900">
              💾 Sao Lưu &amp; Khôi Phục Dữ Liệu Học Tập
            </h3>
            <p className="mt-1 text-sm font-semibold text-slate-600 leading-relaxed">
              Tải về toàn bộ số sao, câu lệnh đút túi, câu tự thêm và lịch sử luyện tập dưới dạng tệp <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">.json</code> để chuyển sang điện thoại hoặc máy tính khác mà không mất dữ liệu.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onExportBackup}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-emerald-600 px-5 py-2.5 text-sm font-extrabold text-white shadow-sm hover:bg-emerald-700 active:scale-95 cursor-pointer"
            >
              <Download className="h-4 w-4" />
              Xuất file sao lưu (.json)
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl border-2 border-slate-200 bg-slate-50 px-5 py-2.5 text-sm font-extrabold text-slate-800 hover:bg-slate-100 active:scale-95 cursor-pointer"
            >
              <Upload className="h-4 w-4" />
              Khôi phục từ file (.json)
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={handleImportFileChange}
            />
          </div>
        </div>
      </div>
    </section>
  );
};
