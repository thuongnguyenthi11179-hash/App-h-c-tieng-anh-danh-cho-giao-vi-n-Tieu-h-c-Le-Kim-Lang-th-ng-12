import React, { useState, useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { MASCOT_PRAISES } from '../data/phrases';
import { playPopSound } from '../utils/audio';

interface PixelRobotMascotProps {
  soundEnabled: boolean;
}

export const PixelRobotMascot: React.FC<PixelRobotMascotProps> = ({ soundEnabled }) => {
  const [praiseIndex, setPraiseIndex] = useState<number | null>(null);
  const [clickCount, setClickCount] = useState(0);

  useEffect(() => {
    if (praiseIndex === null) return;
    const timer = window.setTimeout(() => {
      setPraiseIndex(null);
    }, 5200);
    return () => window.clearTimeout(timer);
  }, [praiseIndex, clickCount]);

  const handleMascotClick = () => {
    playPopSound(soundEnabled);
    let next = Math.floor(Math.random() * MASCOT_PRAISES.length);
    if (next === praiseIndex) {
      next = (next + 1) % MASCOT_PRAISES.length;
    }
    setPraiseIndex(next);
    setClickCount((c) => c + 1);
  };

  return (
    <div className="relative mx-auto my-5 flex flex-col items-center justify-center">
      {/* Bong bóng chat lời khen ngẫu nhiên */}
      <div className="min-h-[60px] flex items-end justify-center mb-2 px-3">
        <AnimatePresence mode="wait">
          {praiseIndex !== null ? (
            <motion.div
              key={`${praiseIndex}-${clickCount}`}
              initial={{ opacity: 0, y: 10, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.95 }}
              transition={{ duration: 0.22 }}
              className="relative max-w-md rounded-2xl border-2 border-sky-200 bg-white px-4 py-2.5 text-center text-sm sm:text-base font-bold text-slate-800 shadow-lg shadow-sky-200/50"
            >
              <span>{MASCOT_PRAISES[praiseIndex]}</span>
              <span
                aria-hidden="true"
                className="absolute -bottom-2 left-1/2 h-3.5 w-3.5 -translate-x-1/2 rotate-45 border-b-2 border-r-2 border-sky-200 bg-white"
              />
            </motion.div>
          ) : (
            <motion.div
              key="hint"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="rounded-full bg-sky-100/90 px-3.5 py-1 text-xs font-bold text-sky-800"
            >
              Chạm vào Robot EMI để nhận lời khen khích lệ nhé!
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Linh vật Robot Pixel màu xanh dương đội mũ mây, màn hình ">_" */}
      <button
        type="button"
        onClick={handleMascotClick}
        aria-label="Linh vật Robot EMI - Bấm để nghe lời khen ngẫu nhiên"
        className="group relative flex flex-col items-center focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-300 rounded-3xl p-2 cursor-pointer"
      >
        <div className="animate-float-bob transition-transform duration-200 group-hover:scale-110 group-active:scale-95">
          <svg
            width="112"
            height="112"
            viewBox="0 0 32 32"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            shapeRendering="crispEdges"
            className="drop-shadow-[0_10px_14px_rgba(37,99,235,0.28)]"
          >
            {/* Mũ mây trắng bồng bềnh (pixel art) */}
            <rect x="11" y="2" width="10" height="2" fill="#FFFFFF" />
            <rect x="8" y="4" width="16" height="2" fill="#FFFFFF" />
            <rect x="6" y="6" width="20" height="3" fill="#F8FAFC" />
            <rect x="7" y="8" width="18" height="2" fill="#E0F2FE" />
            {/* Viền mây xanh nhạt */}
            <rect x="11" y="1" width="10" height="1" fill="#BAE6FD" />
            <rect x="8" y="3" width="3" height="1" fill="#BAE6FD" />
            <rect x="21" y="3" width="3" height="1" fill="#BAE6FD" />
            <rect x="5" y="6" width="1" height="3" fill="#BAE6FD" />
            <rect x="26" y="6" width="1" height="3" fill="#BAE6FD" />

            {/* Tai / nút hai bên đầu */}
            <rect x="5" y="13" width="2" height="5" fill="#1D4ED8" />
            <rect x="25" y="13" width="2" height="5" fill="#1D4ED8" />

            {/* Đầu Robot Pixel màu xanh dương */}
            <rect x="7" y="10" width="18" height="12" fill="#2563EB" />
            <rect x="8" y="10" width="16" height="1" fill="#60A5FA" />
            <rect x="7" y="21" width="18" height="1" fill="#1E40AF" />

            {/* Màn hình đen xanh bên trong */}
            <rect x="9" y="12" width="14" height="8" fill="#0F172A" />
            <rect x="9" y="12" width="14" height="1" fill="#1E293B" />

            {/* Biểu tượng màn hình ">_" sáng xanh ngọc / vàng tươi */}
            {/* Dấu ">" */}
            <rect x="11" y="14" width="1" height="1" fill="#38BDF8" />
            <rect x="12" y="15" width="1" height="1" fill="#38BDF8" />
            <rect x="13" y="16" width="1" height="1" fill="#7DD3FC" />
            <rect x="12" y="17" width="1" height="1" fill="#38BDF8" />
            <rect x="11" y="18" width="1" height="1" fill="#38BDF8" />
            {/* Dấu "_" */}
            <rect x="16" y="18" width="5" height="1" fill="#FDE047" />

            {/* Cổ và thân Robot màu xanh dương */}
            <rect x="13" y="22" width="6" height="1" fill="#1E3A8A" />
            <rect x="9" y="23" width="14" height="6" fill="#3B82F6" />
            <rect x="10" y="23" width="12" height="1" fill="#93C5FD" />
            {/* Tim vàng nhỏ ở ngực */}
            <rect x="14" y="25" width="4" height="2" fill="#FACC15" />

            {/* Hai tay nhỏ vẫy chào */}
            <rect x="6" y="23" width="3" height="2" fill="#60A5FA" />
            <rect x="5" y="22" width="2" height="2" fill="#93C5FD" />
            <rect x="23" y="23" width="3" height="2" fill="#60A5FA" />
            <rect x="25" y="22" width="2" height="2" fill="#93C5FD" />

            {/* Hai chân pixel */}
            <rect x="11" y="29" width="3" height="2" fill="#1D4ED8" />
            <rect x="18" y="29" width="3" height="2" fill="#1D4ED8" />
          </svg>
        </div>

        {/* Bóng đổ mềm dưới chân để tăng cảm giác lơ lửng */}
        <div
          aria-hidden="true"
          className="mt-1 h-2.5 w-16 rounded-full bg-indigo-900/15 blur-[2px] transition-all group-hover:w-12"
        />
      </button>
    </div>
  );
};
