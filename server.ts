import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';
const NTFY_ENDPOINT = 'https://ntfy.sh/';
const PUSH_TOPIC_REGEX = /^[a-zA-Z0-9_-]{8,64}$/;
const ALLOWED_ALERT_TYPES = new Set(['attendance', 'advance', 'expense', 'income']);

function sanitizePushTopic(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  let value = raw.trim();
  value = value.replace(/^https?:\/\/(?:www\.)?ntfy\.sh\/?/i, '');
  value = value.replace(/^ntfy\.sh\/?/i, '');
  value = value.split(/[?#]/)[0].trim();
  value = value.replace(/^\/+|\/+$/g, '');
  return value.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
}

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
   * Verifies that a private ntfy.sh topic is reachable and reports recent messages
   * so owners can diagnose why a phone did or did not receive an alert.
   */
  app.get('/api/push/verify', async (req: Request, res: Response) => {
    const topic = sanitizePushTopic(req.query.topic);
    if (!PUSH_TOPIC_REGEX.test(topic)) {
      res.status(400).json({ error: 'رمز القناة غير صالح (8 إلى 64 حرفاً أو رقماً إنجليزياً).' });
      return;
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      const upstream = await fetch(`${NTFY_ENDPOINT}${encodeURIComponent(topic)}/json?poll=1`, {
        method: 'GET',
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (!upstream.ok) {
        res.status(502).json({
          error:
            upstream.status === 429
              ? 'تجاوزت الحد المؤقت لخدمة ntfy، انتظر دقيقة ثم أعد المحاولة.'
              : `تعذر فحص القناة (رمز ${upstream.status}).`,
        });
        return;
      }

      const rawText = await upstream.text();
      const lines = rawText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);

      const messages: Array<{ id?: string; time?: number; title?: string; message?: string }> = [];
      for (const line of lines) {
        try {
          const parsed = JSON.parse(line) as {
            event?: string;
            id?: string;
            time?: number;
            title?: string;
            message?: string;
          };
          if (parsed.event === 'message') {
            messages.push({
              id: parsed.id,
              time: parsed.time,
              title: parsed.title,
              message: parsed.message,
            });
          }
        } catch {
          // Ignore malformed keepalive lines
        }
      }

      const latest = messages.length > 0 ? messages[messages.length - 1] : null;
      res.json({
        ok: true,
        topic,
        channelUrl: `${NTFY_ENDPOINT}${topic}`,
        messageCount: messages.length,
        latestTime: latest?.time || null,
        latestTitle: latest?.title || null,
      });
    } catch {
      res.status(502).json({ error: 'انتهت مهلة الاتصال بخدمة ntfy للتحقق من القناة.' });
    }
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
    const topic = sanitizePushTopic(body.topic);
    const title = typeof body.title === 'string' ? body.title.trim().slice(0, 150) : '';
    const message = typeof body.message === 'string' ? body.message.trim().slice(0, 400) : '';
    const alertType =
      typeof body.alertType === 'string' && ALLOWED_ALERT_TYPES.has(body.alertType)
        ? body.alertType
        : 'income';

    if (!PUSH_TOPIC_REGEX.test(topic)) {
      res.status(400).json({ error: 'رمز القناة الخاصة غير صالح (يجب أن يكون 8 إلى 64 حرفاً أو رقماً إنجليزياً).' });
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
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          topic,
          title,
          message,
          priority: 5,
          markdown: false,
          tags: getAlertTags(alertType),
        }),
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (!upstream.ok) {
        const errBody = await upstream.text().catch(() => '');
        res.status(502).json({
          error:
            upstream.status === 429
              ? 'وصلت للحد اليومي أو المؤقت في خدمة ntfy المجانية — جرّب الانتظار أو تغيير رمز القناة.'
              : `تعذر توصيل الإشعار عبر خدمة ntfy (رمز ${upstream.status})${errBody ? `: ${errBody.slice(0, 90)}` : ''}`,
        });
        return;
      }

      const data = (await upstream.json().catch(() => ({}))) as {
        id?: string;
        topic?: string;
        time?: number;
      };

      res.json({
        ok: true,
        id: data.id || null,
        topic: data.topic || topic,
        time: data.time || Math.floor(Date.now() / 1000),
        channelUrl: `${NTFY_ENDPOINT}${data.topic || topic}`,
      });
    } catch {
      res.status(502).json({ error: 'انتهت مهلة الاتصال بخدمة الإشعارات الفورية.' });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });

    // Vite 8 injects a WebSocket connect call inside /@vite/client even when
    // hmr: false & ws: false are set in middleware mode. Short-circuit the
    // socket connect in dev preview while preserving all other client helpers.
    app.get('/@vite/client', async (_req: Request, res: Response, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result?.code) {
          next();
          return;
        }
        const patched = result.code
          .replace('async connect(handlers) {', 'async connect(_handlers) { return;')
          .replace('async disconnect() {', 'async disconnect() { return;')
          .replace('wsTransport.send(data);', 'return;');
        res.type('application/javascript').send(patched);
      } catch (err) {
        next(err);
      }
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
