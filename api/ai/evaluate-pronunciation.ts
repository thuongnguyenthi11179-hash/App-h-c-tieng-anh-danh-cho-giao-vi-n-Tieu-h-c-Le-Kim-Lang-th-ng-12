import { GoogleGenAI, Type } from '@google/genai';

interface ApiRequest {
  method?: string;
  body?: unknown;
  headers?: Record<string, string | string[] | undefined>;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (body: unknown) => void;
}

const FALLBACK_MODELS = [
  'gemini-3-flash-preview',
  'gemini-3-pro-preview',
  'gemini-2.5-flash',
] as const;

type FallbackModel = (typeof FALLBACK_MODELS)[number];

function stripCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return match ? match[1].trim() : trimmed;
}

function parseBody(body: unknown): Record<string, unknown> {
  if (!body) return {};
  if (typeof body === 'string') {
    try {
      return JSON.parse(body) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  if (typeof body === 'object') {
    return body as Record<string, unknown>;
  }
  return {};
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }

  try {
    const body = parseBody(req.body);
    const targetPhrase = String(body.targetPhrase ?? '').trim();
    const spokenText = String(body.spokenText ?? '').trim();
    const vietnameseMeaning = String(body.vietnameseMeaning ?? '').trim();
    const preferredModel = typeof body.model === 'string' ? body.model : undefined;

    if (!targetPhrase || !spokenText) {
      res.status(400).json({
        error: 'Vui lòng cung cấp đầy đủ câu mục tiêu và nội dung giọng đọc đã ghi nhận.',
      });
      return;
    }

    if (targetPhrase.length > 200 || spokenText.length > 300) {
      res.status(400).json({
        error: 'Câu luyện đọc quá dài. Vui lòng thử với câu lệnh ngắn gọn hơn.',
      });
      return;
    }

    const headerKeyRaw = req.headers?.['x-gemini-api-key'];
    const headerKey = Array.isArray(headerKeyRaw) ? headerKeyRaw[0] : headerKeyRaw;
    const apiKey = (headerKey || process.env.GEMINI_API_KEY || '').trim();

    if (!apiKey) {
      res.status(503).json({
        code: 'MISSING_SERVER_API_KEY',
        error:
          'Hệ thống chưa được cấu hình GEMINI_API_KEY trên Vercel. Quản trị viên hãy thêm GEMINI_API_KEY trong Vercel > Settings > Environment Variables, hoặc Thầy/Cô có thể nhập API Key cá nhân trong mục Settings.',
      });
      return;
    }

    const ai = new GoogleGenAI({ apiKey });

    const orderedModels: FallbackModel[] =
      preferredModel && FALLBACK_MODELS.includes(preferredModel as FallbackModel)
        ? [
            preferredModel as FallbackModel,
            ...FALLBACK_MODELS.filter((m) => m !== preferredModel),
          ]
        : [...FALLBACK_MODELS];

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

    const errors: string[] = [];

    for (const model of orderedModels) {
      try {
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

        const parsed = JSON.parse(stripCodeFences(response.text ?? '')) as {
          score?: number;
          stars?: number;
          shortFeedback?: string;
          wordAnalysis?: unknown[];
          encouragement?: string;
        };

        const safeScore = Math.max(0, Math.min(100, Math.round(Number(parsed.score) || 0)));
        const safeStars = Math.max(1, Math.min(3, Math.round(Number(parsed.stars) || 1)));

        res.status(200).json({
          score: safeScore,
          stars: safeStars,
          shortFeedback: String(parsed.shortFeedback || 'Thầy/Cô đã rất cố gắng!'),
          wordAnalysis: Array.isArray(parsed.wordAnalysis) ? parsed.wordAnalysis : [],
          encouragement: String(
            parsed.encouragement || 'Cứ tự tin nói chậm rãi, học sinh sẽ thích mê đấy ạ!'
          ),
          modelUsed: model,
        });
        return;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        errors.push(`[${model}] ${msg}`);
        if (msg.includes('API_KEY_INVALID') || msg.includes('401')) {
          break;
        }
      }
    }

    res.status(502).json({ error: errors.join(' | ') });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : String(err),
    });
  }
}
