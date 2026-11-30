import { GoogleGenAI, Type } from '@google/genai';
import type { GeminiModelId, PronunciationEvaluation } from '../types';
import { storage } from '../utils/storage';

export interface ModelCardMeta {
  id: GeminiModelId;
  name: string;
  badge: string;
  description: string;
  speedLabel: string;
}

/**
 * Thứ tự hiển thị chuẩn theo AI_INSTRUCTIONS.md:
 * 1. gemini-3-flash-preview (Default)
 * 2. gemini-3-pro-preview
 * 3. gemini-2.5-flash
 */
export const GEMINI_MODEL_CARDS: readonly ModelCardMeta[] = [
  {
    id: 'gemini-3-flash-preview',
    name: 'Gemini 3 Flash Preview',
    badge: 'Mặc định (Default)',
    description: 'Phản hồi cực nhanh, tối ưu cho luyện đọc tức thì và tiết kiệm hạn mức API.',
    speedLabel: '⚡ Siêu nhanh',
  },
  {
    id: 'gemini-3-pro-preview',
    name: 'Gemini 3 Pro Preview',
    badge: 'Chuyên sâu',
    description: 'Phân tích phát âm kỹ lưỡng, tạo câu lệnh sư phạm sắc nét và giàu ngữ cảnh.',
    speedLabel: '🧠 Chính xác cao',
  },
  {
    id: 'gemini-2.5-flash',
    name: 'Gemini 2.5 Flash',
    badge: 'Dự phòng ổn định',
    description: 'Phiên bản ổn định, độ sẵn sàng cao làm phương án dự phòng tin cậy.',
    speedLabel: '🛡️ Ổn định',
  },
] as const;

export const FALLBACK_MODEL_ORDER: readonly GeminiModelId[] = [
  'gemini-3-flash-preview',
  'gemini-3-pro-preview',
  'gemini-2.5-flash',
];

export class MissingApiKeyError extends Error {
  constructor(customMessage?: string) {
    super(
      customMessage ||
        'Hệ thống chưa được cài đặt GEMINI_API_KEY tự động trên máy chủ Vercel. Quản trị viên vui lòng thêm biến môi trường GEMINI_API_KEY trên Vercel, hoặc Thầy/Cô có thể nhập API Key cá nhân trong mục Settings.'
    );
    this.name = 'MissingApiKeyError';
  }
}

export interface ModelAttemptLog {
  model: GeminiModelId;
  status: 'trying' | 'failed' | 'success';
  error?: string;
}

function stripJsonCodeFence(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : trimmed;
}

function safeParseJson<T>(rawText: string): T {
  const cleaned = stripJsonCodeFence(rawText);
  if (!cleaned) {
    throw new Error('EMPTY_RESPONSE: Model trả về nội dung rỗng.');
  }
  return JSON.parse(cleaned) as T;
}

function extractRawApiError(err: unknown): string {
  if (err instanceof Error) {
    const status =
      'status' in err && typeof (err as { status?: unknown }).status === 'number'
        ? (err as { status: number }).status
        : null;
    const msg = err.message || String(err);
    if (status && !msg.includes(String(status))) {
      return `${status} ${msg}`;
    }
    return msg;
  }
  return String(err);
}

function buildFallbackChain(preferredModel: GeminiModelId): GeminiModelId[] {
  const rest = FALLBACK_MODEL_ORDER.filter((m) => m !== preferredModel);
  return [preferredModel, ...rest];
}

/**
 * Ưu tiên key người dùng tự nhập trong localStorage (nếu có).
 * Nếu trống, hệ thống sẽ tự động gọi API dùng chung của Trường trên máy chủ Vercel (/api/ai/*).
 */
export function getEffectiveGeminiApiKey(): string {
  const localKey = storage.getGeminiApiKey();
  if (localKey) return localKey;
  const envKey =
    typeof import.meta !== 'undefined' && import.meta.env?.VITE_GEMINI_API_KEY
      ? String(import.meta.env.VITE_GEMINI_API_KEY).trim()
      : '';
  return envKey;
}

/**
 * Kiểm tra xem máy chủ (Vercel / Local Server) đã cấu hình GEMINI_API_KEY tự động cho giáo viên chưa.
 */
export async function checkServerAiStatus(): Promise<boolean> {
  try {
    const res = await fetch('/api/ai/status', { method: 'GET' });
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || !contentType.includes('application/json')) {
      return false;
    }
    const data = (await res.json()) as { serverKeyConfigured?: boolean };
    return Boolean(data.serverKeyConfigured);
  } catch {
    return false;
  }
}

async function callServerProxy<T>(
  endpoint: string,
  payload: Record<string, unknown>,
  preferredModel: GeminiModelId,
  onAttempt?: (log: ModelAttemptLog) => void
): Promise<T> {
  onAttempt?.({ model: preferredModel, status: 'trying' });

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...payload, model: preferredModel }),
  });

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    onAttempt?.({
      model: preferredModel,
      status: 'failed',
      error: `HTTP ${response.status}`,
    });
    throw new MissingApiKeyError(
      'Chưa kết nối được API tự động của máy chủ. Vui lòng triển khai lên Vercel kèm biến môi trường GEMINI_API_KEY hoặc nhập API Key cá nhân trong Settings.'
    );
  }

  const data = (await response.json()) as T & {
    error?: string;
    code?: string;
    modelUsed?: GeminiModelId;
  };

  if (!response.ok) {
    const errText = data?.error || `HTTP ${response.status}`;
    onAttempt?.({ model: preferredModel, status: 'failed', error: errText });
    if (
      response.status === 503 ||
      data?.code === 'MISSING_SERVER_API_KEY' ||
      errText.includes('GEMINI_API_KEY')
    ) {
      throw new MissingApiKeyError(errText);
    }
    throw new Error(errText);
  }

  onAttempt?.({
    model: data.modelUsed || preferredModel,
    status: 'success',
  });
  return data;
}

/**
 * Thực thi gọi Gemini API trực tiếp khi giáo viên dùng Key cá nhân (Auto-Fallback 3 model).
 */
async function executeDirectWithFallback<T>(
  apiKey: string,
  preferred: GeminiModelId,
  runner: (ai: GoogleGenAI, model: GeminiModelId) => Promise<T>,
  onAttempt?: (log: ModelAttemptLog) => void
): Promise<{ data: T; modelUsed: GeminiModelId }> {
  const chain = buildFallbackChain(preferred);
  const ai = new GoogleGenAI({ apiKey });
  const errors: string[] = [];

  for (const model of chain) {
    onAttempt?.({ model, status: 'trying' });
    try {
      const data = await runner(ai, model);
      onAttempt?.({ model, status: 'success' });
      return { data, modelUsed: model };
    } catch (err) {
      const rawErr = extractRawApiError(err);
      errors.push(`[${model}] ${rawErr}`);
      onAttempt?.({ model, status: 'failed', error: rawErr });

      if (
        rawErr.includes('API_KEY_INVALID') ||
        rawErr.includes('API key not valid') ||
        rawErr.includes('401')
      ) {
        throw new Error(rawErr);
      }
    }
  }

  throw new Error(errors.join(' | '));
}

export async function evaluatePronunciationWithAI(
  params: {
    targetPhrase: string;
    spokenText: string;
    vietnameseMeaning?: string;
  },
  onAttempt?: (log: ModelAttemptLog) => void
): Promise<PronunciationEvaluation> {
  const targetPhrase = params.targetPhrase.trim();
  const spokenText = params.spokenText.trim();
  const vietnameseMeaning = (params.vietnameseMeaning || '').trim();

  if (!targetPhrase || !spokenText) {
    throw new Error(
      'Vui lòng cung cấp đầy đủ câu mục tiêu và nội dung giọng đọc đã ghi nhận.'
    );
  }

  const preferredModel = storage.getGeminiModel();
  const personalKey = getEffectiveGeminiApiKey();

  // Nếu giáo viên không nhập key cá nhân -> TỰ ĐỘNG gọi API chung của Trường trên máy chủ
  if (!personalKey) {
    const res = await callServerProxy<PronunciationEvaluation>(
      '/api/ai/evaluate-pronunciation',
      { targetPhrase, spokenText, vietnameseMeaning },
      preferredModel,
      onAttempt
    );
    return res;
  }

  const prompt = `
Hãy đánh giá bài luyện đọc câu lệnh Tiếng Anh lớp học của một giáo viên tiểu học Việt Nam (không dạy môn Tiếng Anh).

- Câu mục tiêu (Target): "${targetPhrase}"${vietnameseMeaning ? ` (Nghĩa: ${vietnameseMeaning})` : ''}
- Câu hệ thống nhận diện giọng nói nghe được (Spoken): "${spokenText}"

Yêu cầu đánh giá:
1. Chấm điểm từ 0 đến 100 một cách công bằng nhưng khích lệ (nếu đọc đúng hoàn toàn hoặc rất gần nghĩa/phát âm do nhận diện giọng nói có sai khác dấu câu nhỏ thì cho 90-100 điểm; thiếu/sai nhẹ 1 từ thì 70-89 điểm; sai nhiều thì dưới 70 điểm nhưng vẫn động viên nhẹ nhàng).
2. Quy đổi sao (stars): 1, 2 hoặc 3 sao (>= 85 điểm: 3 sao, 65-84 điểm: 2 sao, < 65 điểm: 1 sao).
3. Phân tích từng từ trong câu mục tiêu (wordAnalysis):
   - "word": đúng từng từ trong câu mục tiêu theo thứ tự.
   - "correct": true nếu phát âm/nhận diện khớp, false nếu chưa chuẩn hoặc bị thiếu.
   - "tip": nếu correct là false, hướng dẫn cách đọc cực kỳ dễ hiểu bằng Tiếng Việt cho người không chuyên (VD: nối âm, bật âm cuối /t/, /d/, đọc gần giống âm tiếng Việt kèm khẩu hình miệng); nếu correct là true thì để chuỗi rỗng "".
4. "shortFeedback": 1-2 câu nhận xét ngắn gọn, ấm áp bằng Tiếng Việt (để đọc to bằng giọng Tiếng Việt).
5. "encouragement": 1 câu động viên ngắn, vui tươi dành cho thầy/cô đứng lớp.
`;

  const { data, modelUsed } = await executeDirectWithFallback(
    personalKey,
    preferredModel,
    async (ai, model) => {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          systemInstruction:
            'Bạn là Cô giáo AI thân thiện, nói Tiếng Việt, nhẹ nhàng, khích lệ, thấu hiểu rằng người học là giáo viên Trường Tiểu học Lê Kim Lăng không chuyên Tiếng Anh. Luôn xưng hô lịch sự "Cô giáo AI" và gọi người học là "Thầy/Cô". Chỉ trả về JSON đúng cấu trúc yêu cầu.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              score: { type: Type.INTEGER },
              stars: { type: Type.INTEGER },
              shortFeedback: { type: Type.STRING },
              wordAnalysis: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    word: { type: Type.STRING },
                    correct: { type: Type.BOOLEAN },
                    tip: { type: Type.STRING },
                  },
                  required: ['word', 'correct', 'tip'],
                },
              },
              encouragement: { type: Type.STRING },
            },
            required: [
              'score',
              'stars',
              'shortFeedback',
              'wordAnalysis',
              'encouragement',
            ],
          },
        },
      });

      const parsed = safeParseJson<Partial<PronunciationEvaluation>>(
        response.text ?? ''
      );
      const safeScore = Math.max(
        0,
        Math.min(100, Math.round(Number(parsed.score) || 0))
      );
      const safeStars = Math.max(
        1,
        Math.min(3, Math.round(Number(parsed.stars) || 1))
      );

      return {
        score: safeScore,
        stars: safeStars,
        shortFeedback: String(parsed.shortFeedback || 'Thầy/Cô đã rất cố gắng!'),
        wordAnalysis: Array.isArray(parsed.wordAnalysis)
          ? parsed.wordAnalysis
          : [],
        encouragement: String(
          parsed.encouragement ||
            'Cứ tự tin nói chậm rãi, học sinh sẽ thích mê đấy ạ!'
        ),
      };
    },
    onAttempt
  );

  return { ...data, modelUsed };
}

export interface GeneratedPhraseRaw {
  english: string;
  ipa: string;
  vietnamese: string;
  tip: string;
}

export async function generateLessonPhrasesWithAI(
  params: {
    subject: string;
    grade: string;
    topic: string;
  },
  onAttempt?: (log: ModelAttemptLog) => void
): Promise<{ phrases: GeneratedPhraseRaw[]; modelUsed: GeminiModelId }> {
  const subject = params.subject.trim();
  const grade = params.grade.trim() || 'Tiểu học Lớp 1-5';
  const topic = params.topic.trim();

  if (!subject || !topic) {
    throw new Error(
      'Vui lòng chọn môn học và nhập tên bài học hoặc tình huống lớp học.'
    );
  }

  const preferredModel = storage.getGeminiModel();
  const personalKey = getEffectiveGeminiApiKey();

  // Nếu giáo viên không nhập key cá nhân -> TỰ ĐỘNG gọi API chung của Trường trên máy chủ
  if (!personalKey) {
    const res = await callServerProxy<{
      phrases: GeneratedPhraseRaw[];
      modelUsed?: GeminiModelId;
    }>(
      '/api/ai/generate-phrases',
      { subject, grade, topic },
      preferredModel,
      onAttempt
    );
    return {
      phrases: Array.isArray(res.phrases) ? res.phrases : [],
      modelUsed: res.modelUsed || preferredModel,
    };
  }

  const prompt = `
Hãy tạo ĐÚNG 5 câu lệnh Tiếng Anh lớp học cực ngắn dành cho giáo viên tiểu học (không chuyên Tiếng Anh) sử dụng trực tiếp khi dạy bài sau:

- Môn học / Phân môn: ${subject}
- Cấp học: ${grade}
- Tên bài học hoặc hoạt động cụ thể: ${topic}

Yêu cầu bắt buộc cho mỗi câu:
1. "english": Câu Tiếng Anh cực ngắn gọn, tự nhiên, TỐI ĐA 6 TỪ, dễ đọc với giáo viên không chuyên và dễ hiểu với học sinh tiểu học (có dấu câu phù hợp như ! hoặc ?).
2. "ipa": Phiên âm chuẩn IPA Anh-Anh đặt trong cặp dấu gạch chéo /.../.
3. "vietnamese": Nghĩa Tiếng Việt tự nhiên, gần gũi ngữ cảnh lớp tiểu học.
4. "tip": Mẹo đứng lớp thực tế bằng Tiếng Việt (1 câu ngắn gợi ý cử chỉ tay, ánh mắt, hoặc thời điểm sử dụng).
`;

  const { data, modelUsed } = await executeDirectWithFallback(
    personalKey,
    preferredModel,
    async (ai, model) => {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          systemInstruction:
            'Bạn là chuyên gia đào tạo tiếng Anh lớp học (EMI) cho giáo viên tiểu học tại Trường Tiểu học Lê Kim Lăng. Các câu lệnh phải cực ngắn (tối đa 6 từ), dễ phát âm, vui tươi và dùng được ngay trên lớp. Chỉ trả về JSON hợp lệ với đúng 5 phần tử.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              phrases: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    english: { type: Type.STRING },
                    ipa: { type: Type.STRING },
                    vietnamese: { type: Type.STRING },
                    tip: { type: Type.STRING },
                  },
                  required: ['english', 'ipa', 'vietnamese', 'tip'],
                },
              },
            },
            required: ['phrases'],
          },
        },
      });

      const parsed = safeParseJson<{ phrases?: GeneratedPhraseRaw[] }>(
        response.text ?? ''
      );
      const list = Array.isArray(parsed.phrases)
        ? parsed.phrases.slice(0, 5)
        : [];
      if (list.length === 0) {
        throw new Error(
          'EMPTY_LIST: Cô giáo AI chưa trả về danh sách câu lệnh hợp lệ.'
        );
      }
      return list;
    },
    onAttempt
  );

  return { phrases: data, modelUsed };
}
