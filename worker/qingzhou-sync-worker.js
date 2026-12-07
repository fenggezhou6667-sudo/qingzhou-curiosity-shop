/**
 * 清舟的杂货铺 · 轻量云端同步 Worker (Cloudflare Workers + KV)
 * 绑定 KV 命名空间：QZ_STORE
 * 环境变量密钥：OWNER_SECRET（用于掌柜私房后台发布授权）
 */

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Max-Age': '86400'
};

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...CORS_HEADERS
    }
  });
}

function defaultFeed() {
  return {
    version: 1,
    updatedAt: new Date().toISOString().slice(0, 10),
    dailyNote: null,
    wishes: [],
    extraPoems: []
  };
}

function cleanText(raw, maxLen = 96) {
  return String(raw || '')
    .replaceAll('<', '')
    .replaceAll('>', '')
    .trim()
    .slice(0, maxLen);
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    const kv = env?.QZ_STORE;
    if (!kv) {
      return jsonResponse({ ok: false, error: 'QZ_STORE KV binding is missing' }, 500);
    }

    if (request.method === 'GET' && url.pathname === '/api/feed') {
      const stored = (await kv.get('live_feed', 'json')) || defaultFeed();
      return jsonResponse({ ok: true, ...stored });
    }

    if (request.method === 'POST' && url.pathname === '/api/wish') {
      const ip = request.headers.get('CF-Connecting-IP') || 'anon';
      const rateKey = `rate:${ip}`;
      const recent = await kv.get(rateKey);
      if (recent) {
        return jsonResponse({ ok: false, error: '放灯太快啦，请稍候十秒再放一盏 ✨' }, 429);
      }

      let body = {};
      try {
        body = await request.json();
      } catch {
        return jsonResponse({ ok: false, error: 'Invalid JSON' }, 400);
      }

      const text = cleanText(body.text, 96);
      if (text.length < 2) {
        return jsonResponse({ ok: false, error: '寄语请至少写下两个字' }, 400);
      }
      const stamp = cleanText(body.stamp || '🏮', 4) || '🏮';

      await kv.put(rateKey, '1', { expirationTtl: 10 });

      const feed = (await kv.get('live_feed', 'json')) || defaultFeed();
      const wish = {
        id: `cw-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        text,
        stamp,
        date: '刚刚 · 云端',
        cheers: 1,
        source: 'cloud'
      };
      feed.wishes = [wish, ...(Array.isArray(feed.wishes) ? feed.wishes : [])].slice(0, 48);
      feed.updatedAt = new Date().toISOString().slice(0, 10);
      await kv.put('live_feed', JSON.stringify(feed));
      return jsonResponse({ ok: true, wish });
    }

    if (request.method === 'POST' && url.pathname === '/api/owner/publish') {
      const auth = request.headers.get('Authorization') || '';
      const token = auth.replace(/^Bearer\s+/i, '').trim();
      if (!env.OWNER_SECRET || token !== env.OWNER_SECRET) {
        return jsonResponse({ ok: false, error: 'Unauthorized' }, 401);
      }

      let body = {};
      try {
        body = await request.json();
      } catch {
        return jsonResponse({ ok: false, error: 'Invalid JSON' }, 400);
      }

      const feed = (await kv.get('live_feed', 'json')) || defaultFeed();
      if (body.dailyNote && typeof body.dailyNote === 'object') {
        feed.dailyNote = body.dailyNote;
      }
      if (Array.isArray(body.wishes)) {
        feed.wishes = body.wishes.slice(0, 48);
      }
      if (Array.isArray(body.extraPoems)) {
        feed.extraPoems = body.extraPoems.slice(0, 32);
      }
      feed.updatedAt = new Date().toISOString().slice(0, 10);
      await kv.put('live_feed', JSON.stringify(feed));
      return jsonResponse({ ok: true, updatedAt: feed.updatedAt });
    }

    return jsonResponse({ ok: false, error: 'Not Found' }, 404);
  }
};
