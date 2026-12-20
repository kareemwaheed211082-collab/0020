import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';
const NTFY_ENDPOINT = 'https://ntfy.sh/';
const PUSH_TOPIC_REGEX = /^[a-zA-Z0-9_-]{10,64}$/;
const ALLOWED_ALERT_TYPES = new Set(['attendance', 'advance', 'expense', 'income']);

// Lightweight in-memory per-IP rate limiter for push notifications
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 25;
const rateBuckets = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const timestamps = (rateBuckets.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
  if (timestamps.length >= RATE_MAX_REQUESTS) {
    rateBuckets.set(ip, timestamps);
    return true;
  }
  timestamps.push(now);
  rateBuckets.set(ip, timestamps);
  // Bounded cleanup to avoid unbounded growth
  if (rateBuckets.size > 500) {
    for (const [key, list] of rateBuckets.entries()) {
      const fresh = list.filter((t) => now - t < RATE_WINDOW_MS);
      if (fresh.length === 0) rateBuckets.delete(key);
      else rateBuckets.set(key, fresh);
    }
  }
  return false;
}

function getAlertTags(alertType: string): string[] {
  switch (alertType) {
    case 'income':
      return ['moneybag', 'rotating_light'];
    case 'expense':
      return ['warning', 'rotating_light'];
    case 'advance':
      return ['dollar', 'bell'];
    case 'attendance':
    default:
      return ['alarm_clock', 'rotating_light'];
  }
}

async function createServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  /**
   * Server-side proxy to deliver real UTF-8 Arabic urgent push notifications
   * to phones via ntfy.sh without hitting browser CORS/403 restrictions.
   */
  app.post('/api/push/notify', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (isRateLimited(clientIp)) {
      res.status(429).json({ error: 'تم إرسال عدد كبير من الإشعارات خلال دقيقة، يرجى الانتظار قليلاً.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const topic = typeof body.topic === 'string' ? body.topic.trim() : '';
    const title = typeof body.title === 'string' ? body.title.trim().slice(0, 150) : '';
    const message = typeof body.message === 'string' ? body.message.trim().slice(0, 400) : '';
    const alertType =
      typeof body.alertType === 'string' && ALLOWED_ALERT_TYPES.has(body.alertType)
        ? body.alertType
        : 'income';

    if (!PUSH_TOPIC_REGEX.test(topic)) {
      res.status(400).json({ error: 'رمز القناة الخاصة غير صالح (يجب أن يكون 10 إلى 64 حرفاً أو رقماً إنجليزياً).' });
      return;
    }
    if (!title || !message) {
      res.status(400).json({ error: 'عنوان أو نص الإشعار مفقود.' });
      return;
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      const upstream = await fetch(NTFY_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic,
          title,
          message,
          priority: 5,
          tags: getAlertTags(alertType),
        }),
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (!upstream.ok) {
        res.status(502).json({ error: 'تعذر توصيل الإشعار عبر خدمة الدفع الفوري، حاول مرة أخرى.' });
        return;
      }

      res.json({ ok: true });
    } catch {
      res.status(502).json({ error: 'انتهت مهلة الاتصال بخدمة الإشعارات الفورية.' });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (req: Request, res: Response) => {
        if (req.path.startsWith('/api/')) {
          res.status(404).json({ error: 'Not found' });
          return;
        }
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Kareem Print server running on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
