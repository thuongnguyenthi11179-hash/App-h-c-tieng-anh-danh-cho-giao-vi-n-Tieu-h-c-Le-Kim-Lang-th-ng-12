import React from 'react';
import { CheckCircle2, Clock, RefreshCw, XCircle } from 'lucide-react';
import type { PipelineStepStatus } from '../types';

export interface PipelineStepItem {
  label: string;
  detail: string;
  status: PipelineStepStatus;
}

interface PipelineProgressProps {
  steps: readonly PipelineStepItem[];
}

/**
 * Thanh tiến trình & trạng thái 3 bước theo AI_INSTRUCTIONS.md:
 * - Progress bar CHỈ hiện màu xanh cho các bước thực sự thành công.
 * - Khi lỗi xảy ra, các cột bị ảnh hưởng & đang chờ chuyển sang "Đã dừng do lỗi" (đỏ),
 *   tuyệt đối không hiện "Hoàn tất" hay dấu tích xanh.
 */
export const PipelineProgress: React.FC<PipelineProgressProps> = ({ steps }) => {
  const hasAnyActive = steps.some((s) => s.status !== 'idle');
  if (!hasAnyActive) return null;

  const successCount = steps.filter((s) => s.status === 'success').length;
  const hasError = steps.some((s) => s.status === 'stopped_error');
  const isRunning = steps.some((s) => s.status === 'running');

  const greenPercent = Math.round((successCount / steps.length) * 100);
  const runningPercent = isRunning ? Math.round((1 / steps.length) * 100) : 0;

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/90 p-4 space-y-3 text-left">
      <div className="flex items-center justify-between gap-2 text-xs font-extrabold">
        <span className="uppercase tracking-wider text-slate-600">
          Tiến trình xử lý AI ({successCount}/{steps.length} bước hoàn thành)
        </span>
        {hasError ? (
          <span className="text-rose-600">⛔ Đã dừng do lỗi</span>
        ) : successCount === steps.length ? (
          <span className="text-emerald-700">✅ Hoàn tất</span>
        ) : (
          <span className="text-indigo-700">⏳ Đang thực hiện...</span>
        )}
      </div>

      {/* Progress bar: chỉ tô xanh phần thực sự thành công */}
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200 flex">
        {greenPercent > 0 && (
          <div
            className="h-full bg-emerald-500 transition-all duration-300"
            style={{ width: `${greenPercent}%` }}
          />
        )}
        {!hasError && runningPercent > 0 && (
          <div
            className="h-full bg-indigo-500 animate-pulse transition-all duration-300"
            style={{ width: `${Math.min(100 - greenPercent, runningPercent)}%` }}
          />
        )}
        {hasError && greenPercent < 100 && (
          <div
            className="h-full bg-rose-500 transition-all duration-300"
            style={{ width: `${100 - greenPercent}%` }}
          />
        )}
      </div>

      {/* 3 cột trạng thái chi tiết */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {steps.map((step, idx) => {
          const isSuccess = step.status === 'success';
          const isStepRunning = step.status === 'running';
          const isStopped = step.status === 'stopped_error';

          return (
            <div
              key={idx}
              className={`rounded-xl border px-3 py-2.5 transition-colors ${
                isSuccess
                  ? 'border-emerald-200 bg-emerald-50/90 text-emerald-900'
                  : isStepRunning
                    ? 'border-indigo-200 bg-indigo-50/90 text-indigo-900'
                    : isStopped
                      ? 'border-rose-300 bg-rose-50 text-rose-900'
                      : 'border-slate-200 bg-white text-slate-500'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-xs font-extrabold">{step.label}</span>
                {isSuccess && (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                )}
                {isStepRunning && (
                  <RefreshCw className="h-4 w-4 shrink-0 text-indigo-600 animate-spin" />
                )}
                {isStopped && (
                  <XCircle className="h-4 w-4 shrink-0 text-rose-600" />
                )}
                {step.status === 'idle' && (
                  <Clock className="h-4 w-4 shrink-0 text-slate-400" />
                )}
              </div>
              <div className="mt-1 text-[11px] font-semibold opacity-90">
                {step.detail}
              </div>
              <div className="mt-1.5 text-[11px] font-extrabold">
                {isSuccess
                  ? 'Hoàn tất'
                  : isStepRunning
                    ? 'Đang xử lý...'
                    : isStopped
                      ? 'Đã dừng do lỗi'
                      : 'Đang chờ'}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
