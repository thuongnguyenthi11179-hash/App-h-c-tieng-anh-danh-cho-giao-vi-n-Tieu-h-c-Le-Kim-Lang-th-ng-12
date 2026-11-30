interface ApiRequest {
  method?: string;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (body: unknown) => void;
}

export default function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method && req.method !== 'GET') {
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }

  const configured = Boolean((process.env.GEMINI_API_KEY || '').trim());
  res.status(200).json({
    ok: true,
    serverKeyConfigured: configured,
  });
}
