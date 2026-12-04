interface WaitlistKV {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
}

interface Env {
  ANDROID_WAITLIST?: WaitlistKV;
}

type Lang = 'zh' | 'en' | 'ja';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LANGS: Lang[] = ['zh', 'en', 'ja'];

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...headers,
    },
  });
}

async function readPayload(request: Request): Promise<Record<string, unknown> | null> {
  const contentType = request.headers.get('Content-Type') ?? '';

  if (contentType.includes('application/json')) {
    const payload = await request.json().catch(() => null);
    return payload && typeof payload === 'object' && !Array.isArray(payload)
      ? payload as Record<string, unknown>
      : null;
  }

  if (contentType.includes('application/x-www-form-urlencoded') || contentType.includes('multipart/form-data')) {
    const form = await request.formData();
    return Object.fromEntries(form.entries());
  }

  return null;
}

function normalizeEmail(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const email = value.trim();
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) return null;
  const at = email.lastIndexOf('@');
  return `${email.slice(0, at)}@${email.slice(at + 1).toLowerCase()}`;
}

function normalizeText(value: unknown, maxLength: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const text = value.trim();
  return text ? text.slice(0, maxLength) : undefined;
}

export const onRequest: PagesFunction<Env> = async ({ request, env }) => {
  if (request.method !== 'POST') {
    return json({ ok: false, error: 'method_not_allowed' }, 405, { Allow: 'POST' });
  }

  if (!env.ANDROID_WAITLIST) {
    return json({ ok: false, error: 'waitlist_not_configured' }, 503);
  }

  const payload = await readPayload(request);
  if (!payload) {
    return json({ ok: false, error: 'unsupported_media_type' }, 415);
  }

  const email = normalizeEmail(payload.email);
  if (!email) {
    return json({ ok: false, error: 'invalid_email' }, 400);
  }

  const lang = LANGS.includes(payload.lang as Lang) ? payload.lang as Lang : undefined;
  const source = normalizeText(payload.source, 100);
  const key = `signup:${email}`;

  try {
    const existing = await env.ANDROID_WAITLIST.get(key);
    if (!existing) {
      await env.ANDROID_WAITLIST.put(key, JSON.stringify({
        email,
        lang,
        source,
        createdAt: new Date().toISOString(),
      }));
    }

    return json({ ok: true });
  } catch (error) {
    console.error('Android waitlist signup failed', error);
    return json({ ok: false, error: 'waitlist_write_failed' }, 500);
  }
};
