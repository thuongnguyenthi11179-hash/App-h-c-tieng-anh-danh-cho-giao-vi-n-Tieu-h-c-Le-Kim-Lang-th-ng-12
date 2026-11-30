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
    const subject = String(body.subject ?? '').trim();
    const grade = String(body.grade ?? '').trim();
    const topic = String(body.topic ?? '').trim();
    const preferredModel = typeof body.model === 'string' ? body.model : undefined;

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

    const errors: string[] = [];

    for (const model of orderedModels) {
      try {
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

        const parsed = JSON.parse(stripCodeFences(response.text ?? '')) as {
          phrases?: unknown[];
        };
        const list = Array.isArray(parsed.phrases) ? parsed.phrases.slice(0, 5) : [];

        if (list.length === 0) {
          throw new Error('EMPTY_LIST: Model không trả về danh sách câu lệnh.');
        }

        res.status(200).json({ phrases: list, modelUsed: model });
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
