import type { SpeechRate } from '../types';

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioContextClass =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioContextClass) return null;
  if (!audioCtx) {
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startTime: number,
  duration: number,
  type: OscillatorType = 'triangle',
  volume = 0.16
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, startTime);

  gain.gain.setValueAtTime(0.001, startTime);
  gain.gain.exponentialRampToValueAtTime(volume, startTime + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(startTime);
  osc.stop(startTime + duration + 0.02);
}

/** Âm thanh khen thưởng lấp lánh (Web Audio API) */
export function playRewardSound(enabled: boolean) {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
  notes.forEach((n, i) => {
    playTone(ctx, n, now + i * 0.085, 0.24, 'triangle', 0.16);
  });
}

/** Âm thanh trả lời đúng */
export function playCorrectSound(enabled: boolean) {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  playTone(ctx, 587.33, now, 0.14, 'sine', 0.15); // D5
  playTone(ctx, 880.0, now + 0.11, 0.28, 'triangle', 0.17); // A5
}

/** Âm thanh chiến thắng / điểm cao >= 80 */
export function playFanfareSound(enabled: boolean) {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const melody = [
    { f: 523.25, t: 0, d: 0.12 },
    { f: 659.25, t: 0.1, d: 0.12 },
    { f: 783.99, t: 0.2, d: 0.14 },
    { f: 1046.5, t: 0.34, d: 0.38 },
  ];
  melody.forEach((m) => playTone(ctx, m.f, now + m.t, m.d, 'triangle', 0.18));
}

/** Âm thanh nhẹ khi chọn chưa đúng */
export function playWrongSound(enabled: boolean) {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  playTone(ctx, 290, now, 0.16, 'sine', 0.13);
  playTone(ctx, 235, now + 0.14, 0.22, 'sine', 0.12);
}

/** Âm thanh chạm vui tai cho mascot / nút lật thẻ */
export function playPopSound(enabled: boolean) {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  playTone(ctx, 640, now, 0.09, 'sine', 0.12);
  playTone(ctx, 840, now + 0.05, 0.1, 'sine', 0.1);
}

/** Âm thanh tick đếm ngược game Phản xạ 3 giây */
export function playTickSound(enabled: boolean, urgent = false) {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  playTone(ctx, urgent ? 920 : 620, now, 0.06, 'sine', urgent ? 0.14 : 0.08);
}

const FEMALE_UK_HINTS = [
  'female',
  'libby',
  'sonia',
  'serena',
  'martha',
  'kate',
  'hazel',
  'susan',
  'stephanie',
  'amy',
  'emma',
  'google uk english female',
];

function selectEnglishVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  if (!voices.length) return null;

  const gbVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('en-gb'));
  const gbFemale = gbVoices.find((v) =>
    FEMALE_UK_HINTS.some((hint) => v.name.toLowerCase().includes(hint))
  );
  if (gbFemale) return gbFemale;
  if (gbVoices.length > 0) return gbVoices[0];

  const enVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
  const enFemale = enVoices.find((v) =>
    FEMALE_UK_HINTS.some((hint) => v.name.toLowerCase().includes(hint))
  );
  if (enFemale) return enFemale;
  return enVoices[0] ?? null;
}

function runWithVoices(synth: SpeechSynthesis, callback: () => void) {
  if (synth.getVoices().length > 0) {
    callback();
    return;
  }
  let executed = false;
  const handleVoices = () => {
    if (executed) return;
    executed = true;
    callback();
  };
  synth.addEventListener('voiceschanged', handleVoices, { once: true });
  window.setTimeout(handleVoices, 240);
}

/**
 * Đọc mẫu câu Tiếng Anh chuẩn (ưu tiên en-GB giọng nữ).
 * Bỏ qua lỗi canceled/interrupted khi giáo viên bấm chuyển câu nhanh liên tiếp.
 */
export function speakEnglish(
  text: string,
  rate: SpeechRate = 1.0,
  onNotice?: (msg: string) => void
) {
  if (!text.trim()) return;
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onNotice?.(
      'Trình duyệt hiện tại chưa hỗ trợ đọc giọng mẫu tự động. Thầy/Cô vui lòng mở bằng Google Chrome hoặc Microsoft Edge nhé!'
    );
    return;
  }

  try {
    const synth = window.speechSynthesis;
    synth.cancel();

    const doSpeak = () => {
      const voices = synth.getVoices();
      const chosen = selectEnglishVoice(voices);

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = chosen?.lang || 'en-GB';
      if (chosen) {
        utterance.voice = chosen;
      }
      utterance.rate = rate;
      utterance.pitch = 1.04;

      utterance.onerror = (event) => {
        // Bỏ qua lỗi giả do hủy đọc câu trước đó để đọc câu mới
        if (event.error === 'canceled' || event.error === 'interrupted') {
          return;
        }
        onNotice?.(
          'Không tìm thấy giọng đọc Tiếng Anh trên thiết bị. Thầy/Cô hãy kiểm tra âm lượng hoặc dùng trình duyệt Chrome/Edge.'
        );
      };

      synth.speak(utterance);
    };

    runWithVoices(synth, doSpeak);
  } catch {
    onNotice?.(
      'Trình duyệt chưa thể phát âm thanh mẫu lúc này. Thầy/Cô thử bấm lại nhé!'
    );
  }
}

/**
 * Đọc lời nhận xét của Cô giáo AI bằng giọng Tiếng Việt (hỗ trợ đợi voiceschanged).
 */
export function speakVietnamese(text: string) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) {
    return;
  }
  try {
    const synth = window.speechSynthesis;
    synth.cancel();

    runWithVoices(synth, () => {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'vi-VN';
      utterance.rate = 1.0;

      const voices = synth.getVoices();
      const viVoice = voices.find((v) => v.lang.toLowerCase().startsWith('vi'));
      if (viVoice) {
        utterance.voice = viVoice;
      }

      synth.speak(utterance);
    });
  } catch {
    // Ignore TTS fallback failure silently
  }
}
