import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const FALLBACK_MODELS = [
  'gemini-3-flash-preview',
  'gemini-3-pro-preview',
  'gemini-2.5-flash',
] as const;

function stripCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return match ? match[1].trim() : trimmed;
}

function getGeminiClient(headerKey?: string): GoogleGenAI {
  const apiKey = (headerKey || process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    throw new Error(
      'Chưa cấu hình khóa Gemini API (GEMINI_API_KEY). Vui lòng nhập API Key trong mục Settings (API Key).'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function withModelFallback<T>(
  preferredModel: string | undefined,
  fn: (model: string) => Promise<T>
): Promise<{ data: T; modelUsed: string }> {
  const ordered =
    preferredModel && FALLBACK_MODELS.includes(preferredModel as (typeof FALLBACK_MODELS)[number])
      ? [preferredModel, ...FALLBACK_MODELS.filter((m) => m !== preferredModel)]
      : [...FALLBACK_MODELS];

  const errors: string[] = [];
  for (const model of ordered) {
    try {
      const data = await fn(model);
      return { data, modelUsed: model };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      errors.push(`[${model}] ${msg}`);
      if (msg.includes('API_KEY_INVALID') || msg.includes('401')) {
        throw err;
      }
    }
  }
  throw new Error(errors.join(' | '));
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const rawMessage = err instanceof Error ? err.message : String(err);
  const status =
    typeof err === 'object' && err !== null && 'status' in err
      ? Number((err as { status?: number }).status) || 500
      : 500;

  if (rawMessage.includes('GEMINI_API_KEY')) {
    return { status: 500, message: rawMessage };
  }
  if (status === 403 || rawMessage.includes('PERMISSION_DENIED') || rawMessage.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      message:
        'Khóa Gemini API chưa hợp lệ hoặc thiếu quyền truy cập. Vui lòng kiểm tra lại trong Settings > Secrets.',
    };
  }
  if (status === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message:
        'Hệ thống AI đang bận hoặc hết hạn mức tạm thời. Thầy/Cô vui lòng thử lại sau ít phút nhé!',
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: rawMessage || 'Không thể kết nối Cô giáo AI lúc này.',
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/ai/status', (_req, res) => {
    res.json({
      ok: true,
      serverKeyConfigured: Boolean((process.env.GEMINI_API_KEY || '').trim()),
    });
  });

  // Tab 2: AI Pronunciation Coach evaluation
  app.post('/api/ai/evaluate-pronunciation', async (req, res) => {
    try {
      const targetPhrase = String(req.body?.targetPhrase ?? '').trim();
      const spokenText = String(req.body?.spokenText ?? '').trim();
      const vietnameseMeaning = String(req.body?.vietnameseMeaning ?? '').trim();
      const preferredModel = typeof req.body?.model === 'string' ? req.body.model : undefined;
      const headerKey = typeof req.headers['x-gemini-api-key'] === 'string' ? req.headers['x-gemini-api-key'] : undefined;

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

      const ai = getGeminiClient(headerKey);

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

      const { data: response, modelUsed } = await withModelFallback(preferredModel, (model) =>
        ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            systemInstruction:
              'Bạn là Cô giáo AI thân thiện, nói Tiếng Việt, nhẹ nhàng, khích lệ, thấu hiểu rằng người học là giáo viên Trường Tiểu học Lê Kim Lăng không chuyên Tiếng Anh. Luôn xưng hô lịch sự "Cô giáo AI" và gọi người học là "Thầy/Cô". Chỉ trả về JSON đúng cấu trúc yêu cầu.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                score: {
                  type: Type.INTEGER,
                  description: 'Điểm phát âm từ 0 đến 100',
                },
                stars: {
                  type: Type.INTEGER,
                  description: 'Số sao thưởng từ 1 đến 3',
                },
                shortFeedback: {
                  type: Type.STRING,
                  description: 'Nhận xét ngắn gọn, thân thiện bằng Tiếng Việt',
                },
                wordAnalysis: {
                  type: Type.ARRAY,
                  description: 'Phân tích từng từ trong câu mục tiêu',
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
                encouragement: {
                  type: Type.STRING,
                  description: 'Một lời động viên ngắn ấm áp bằng Tiếng Việt',
                },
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
        })
      );

      const rawText = stripCodeFences(response.text ?? '');
      const parsed = JSON.parse(rawText);

      const safeScore = Math.max(0, Math.min(100, Math.round(Number(parsed.score) || 0)));
      const safeStars = Math.max(1, Math.min(3, Math.round(Number(parsed.stars) || 1)));

      res.json({
        score: safeScore,
        stars: safeStars,
        shortFeedback: String(parsed.shortFeedback || 'Thầy/Cô đã rất cố gắng!'),
        wordAnalysis: Array.isArray(parsed.wordAnalysis) ? parsed.wordAnalysis : [],
        encouragement: String(
          parsed.encouragement || 'Cứ tự tin nói chậm rãi, học sinh sẽ thích mê đấy ạ!'
        ),
        modelUsed,
      });
    } catch (err) {
      console.error('Error in /api/ai/evaluate-pronunciation:', err);
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Tab 4: AI Lesson-Specific Classroom Phrases Generator
  app.post('/api/ai/generate-phrases', async (req, res) => {
    try {
      const subject = String(req.body?.subject ?? '').trim();
      const grade = String(req.body?.grade ?? '').trim();
      const topic = String(req.body?.topic ?? '').trim();
      const preferredModel = typeof req.body?.model === 'string' ? req.body.model : undefined;
      const headerKey = typeof req.headers['x-gemini-api-key'] === 'string' ? req.headers['x-gemini-api-key'] : undefined;

      if (!subject || !topic) {
        res.status(400).json({
          error: 'Vui lòng chọn môn học và nhập tên bài học hoặc tình huống lớp học.',
        });
        return;
      }

      if (topic.length > 250) {
        res.status(400).json({
          error: 'Tên bài học hoặc chủ đề quá dài (tối đa 250 ký tự).',
        });
        return;
      }

      const ai = getGeminiClient(headerKey);

      const prompt = `
Hãy tạo ĐÚNG 5 câu lệnh Tiếng Anh lớp học cực ngắn dành cho giáo viên tiểu học (không chuyên Tiếng Anh) sử dụng trực tiếp khi dạy bài sau:

- Môn học / Phân môn: ${subject}
- Cấp học: ${grade || 'Tiểu học Lớp 1-5'}
- Tên bài học hoặc hoạt động cụ thể: ${topic}

Yêu cầu bắt buộc cho mỗi câu:
1. "english": Câu Tiếng Anh cực ngắn gọn, tự nhiên, TỐI ĐA 6 TỪ, dễ đọc với giáo viên không chuyên và dễ hiểu với học sinh tiểu học (có dấu câu phù hợp như ! hoặc ?).
2. "ipa": Phiên âm chuẩn IPA Anh-Anh đặt trong cặp dấu gạch chéo /.../.
3. "vietnamese": Nghĩa Tiếng Việt tự nhiên, gần gũi ngữ cảnh lớp tiểu học.
4. "tip": Mẹo đứng lớp thực tế bằng Tiếng Việt (1 câu ngắn gợi ý cử chỉ tay, ánh mắt, hoặc thời điểm sử dụng).
`;

      const { data: response, modelUsed } = await withModelFallback(preferredModel, (model) =>
        ai.models.generateContent({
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
                  description: 'Danh sách đúng 5 câu lệnh Tiếng Anh lớp học',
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
        })
      );

      const rawText = stripCodeFences(response.text ?? '');
      const parsed = JSON.parse(rawText);
      const list = Array.isArray(parsed.phrases) ? parsed.phrases.slice(0, 5) : [];

      if (list.length === 0) {
        res.status(502).json({
          error: 'Cô giáo AI chưa tạo được danh sách câu lệnh. Thầy/Cô vui lòng thử lại nhé!',
        });
        return;
      }

      res.json({ phrases: list, modelUsed });
    } catch (err) {
      console.error('Error in /api/ai/generate-phrases:', err);
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
