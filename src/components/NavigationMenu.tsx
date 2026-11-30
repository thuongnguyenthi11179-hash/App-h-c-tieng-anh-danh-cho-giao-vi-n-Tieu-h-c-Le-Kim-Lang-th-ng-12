import React from 'react';
import type { TabId } from '../types';

interface NavigationMenuProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
}

const MENU_ITEMS: ReadonlyArray<{
  id: TabId;
  emoji: string;
  label: string;
  shortLabel: string;
  subtitle: string;
}> = [
  {
    id: 'toolkit',
    emoji: '📖',
    label: 'Bộ Công Cụ Đút Túi Tháng 12',
    shortLabel: 'Bộ Công Cụ',
    subtitle: 'Tra cứu, chiếu bảng, xuất Word/PPTX',
  },
  {
    id: 'coach',
    emoji: '🎤',
    label: 'Cô Giáo AI Sửa Lỗi',
    shortLabel: 'Cô Giáo AI',
    subtitle: 'Thu giọng, ghi âm nghe lại & chấm điểm',
  },
  {
    id: 'games',
    emoji: '🎮',
    label: 'Trò Chơi Tương Tác',
    shortLabel: 'Trò Chơi (4)',
    subtitle: 'Flashcard, Nối âm, Tình huống & 3 Giây',
  },
  {
    id: 'generator',
    emoji: '✨',
    label: 'AI Tạo Theo Bài Dạy',
    shortLabel: 'AI Bài Dạy',
    subtitle: 'Tạo 5 câu lệnh riêng theo từng môn',
  },
  {
    id: 'progress',
    emoji: '📊',
    label: 'Tiến Độ & Thống Kê EMI',
    shortLabel: 'Thống Kê',
    subtitle: 'Biểu đồ, chứng nhận & sao lưu',
  },
];

export const NavigationMenu: React.FC<NavigationMenuProps> = ({
  activeTab,
  onSelectTab,
}) => {
  return (
    <nav
      aria-label="Menu chức năng chính"
      className="mx-auto w-full rounded-3xl border-2 border-amber-200 bg-amber-50/95 p-2.5 sm:p-3 shadow-md shadow-amber-200/40"
    >
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {MENU_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`group flex flex-col justify-between gap-1.5 rounded-2xl px-3 py-3 text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-300 cursor-pointer ${
                isActive
                  ? 'bg-[#ff9f0a] text-white shadow-md shadow-amber-500/30 scale-[1.01]'
                  : 'bg-white text-slate-800 hover:bg-amber-100/70 border border-amber-100'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-lg transition-transform group-hover:scale-110 ${
                    isActive ? 'bg-white/20' : 'bg-amber-50'
                  }`}
                  aria-hidden="true"
                >
                  {item.emoji}
                </span>
                <span
                  className={`rounded-lg px-2 py-0.5 text-[11px] font-extrabold whitespace-nowrap ${
                    isActive
                      ? 'bg-white/25 text-white'
                      : 'bg-slate-100 text-slate-500 group-hover:bg-amber-200/70 group-hover:text-amber-950'
                  }`}
                >
                  {isActive ? 'Đang mở' : 'Mở'}
                </span>
              </div>

              <div className="min-w-0">
                <div
                  className={`font-display text-sm sm:text-[15px] font-extrabold leading-snug ${
                    isActive ? 'text-white' : 'text-slate-900'
                  }`}
                >
                  <span className="hidden sm:inline">{item.label}</span>
                  <span className="sm:hidden">{item.shortLabel}</span>
                </div>
                <div
                  className={`mt-0.5 text-[11px] sm:text-xs font-medium line-clamp-1 ${
                    isActive ? 'text-amber-50' : 'text-slate-500'
                  }`}
                >
                  {item.subtitle}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
