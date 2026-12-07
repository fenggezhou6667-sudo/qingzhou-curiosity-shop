const CLOUD_ENDPOINT_KEY = 'qz-cloud-endpoint-v1';
const GH_PUBLISH_CFG_KEY = 'qz-github-publish-cfg-v1';

const DEFAULT_GH_CFG = {
  owner: 'fenggezhou6667-sudo',
  repo: 'qingzhou-curiosity-shop',
  branch: 'main',
  token: ''
};

export function sanitizeEndpointUrl(url) {
  const clean = String(url || '').trim().replace(/\/+$/, '');
  if (!clean) return '';
  if (!/^https?:\/\//i.test(clean)) return '';
  return clean;
}

export function getCloudEndpoint() {
  try {
    return sanitizeEndpointUrl(localStorage.getItem(CLOUD_ENDPOINT_KEY) || '');
  } catch {
    return '';
  }
}

export function setCloudEndpoint(url) {
  const clean = sanitizeEndpointUrl(url);
  try {
    if (clean) localStorage.setItem(CLOUD_ENDPOINT_KEY, clean);
    else localStorage.removeItem(CLOUD_ENDPOINT_KEY);
  } catch { /* ignore */ }
  return clean;
}

export function getGitHubPublishConfig() {
  try {
    const raw = localStorage.getItem(GH_PUBLISH_CFG_KEY);
    if (!raw) return { ...DEFAULT_GH_CFG };
    const parsed = JSON.parse(raw);
    return {
      owner: String(parsed?.owner || DEFAULT_GH_CFG.owner).trim(),
      repo: String(parsed?.repo || DEFAULT_GH_CFG.repo).trim(),
      branch: String(parsed?.branch || DEFAULT_GH_CFG.branch).trim(),
      token: String(parsed?.token || '').trim()
    };
  } catch {
    return { ...DEFAULT_GH_CFG };
  }
}

export function saveGitHubPublishConfig(cfg = {}) {
  const next = {
    owner: String(cfg.owner || DEFAULT_GH_CFG.owner).trim(),
    repo: String(cfg.repo || DEFAULT_GH_CFG.repo).trim(),
    branch: String(cfg.branch || DEFAULT_GH_CFG.branch).trim(),
    token: String(cfg.token ?? '').trim()
  };
  try {
    localStorage.setItem(GH_PUBLISH_CFG_KEY, JSON.stringify(next));
  } catch { /* ignore */ }
  return next;
}

async function fetchJsonWithTimeout(url, opts = {}, timeoutMs = 3500) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...opts, signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchLiveFeed() {
  let staticFeed = null;
  try {
    staticFeed = await fetchJsonWithTimeout(`./assets/live-feed.json?t=${Date.now()}`, { cache: 'no-cache' }, 3500);
  } catch {
    staticFeed = null;
  }

  const endpoint = getCloudEndpoint() || sanitizeEndpointUrl(staticFeed?.cloudEndpoint || '');
  if (endpoint) {
    try {
      const remoteFeed = await fetchJsonWithTimeout(`${endpoint}/api/feed`, { cache: 'no-cache' }, 3500);
      const merged = {
        version: 1,
        updatedAt: remoteFeed?.updatedAt || staticFeed?.updatedAt || '',
        cloudEndpoint: endpoint,
        dailyNote: remoteFeed?.dailyNote || staticFeed?.dailyNote || null,
        extraPoems: [
          ...(Array.isArray(remoteFeed?.extraPoems) ? remoteFeed.extraPoems : []),
          ...(Array.isArray(staticFeed?.extraPoems) ? staticFeed.extraPoems : [])
        ],
        wishes: [
          ...(Array.isArray(remoteFeed?.wishes) ? remoteFeed.wishes : []),
          ...(Array.isArray(staticFeed?.wishes) ? staticFeed.wishes : [])
        ]
      };
      return { ok: true, source: 'worker', endpoint, feed: merged };
    } catch {
      /* fallback gracefully to staticFeed */
    }
  }

  if (staticFeed) {
    return { ok: true, source: 'static', endpoint: '', feed: staticFeed };
  }
  return { ok: false, source: 'local', endpoint: '', feed: { version: 1, wishes: [], extraPoems: [] } };
}

export async function submitWishToCloud(wish) {
  const endpoint = getCloudEndpoint();
  if (!endpoint || !wish?.text) return { synced: false };
  try {
    const data = await fetchJsonWithTimeout(
      `${endpoint}/api/wish`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: wish.text, stamp: wish.stamp || '🏮' })
      },
      4000
    );
    return { synced: Boolean(data?.ok), wish: data?.wish || null };
  } catch (err) {
    return { synced: false, error: err?.message || 'Cloud sync unavailable' };
  }
}

export async function testCloudEndpoint(url) {
  const clean = sanitizeEndpointUrl(url);
  if (!clean) return { ok: false, error: '请输入合法的 http:// 或 https:// 接口地址' };
  try {
    const data = await fetchJsonWithTimeout(`${clean}/api/feed`, { cache: 'no-cache' }, 4000);
    const count = Array.isArray(data?.wishes) ? data.wishes.length : 0;
    return { ok: true, count };
  } catch (err) {
    return { ok: false, error: err?.message || '连接超时或跨域受限' };
  }
}

export function buildSharedLanternUrl(wish) {
  const text = String(wish?.text || '').trim().slice(0, 96);
  const stamp = String(wish?.stamp || '🏮').trim().slice(0, 4) || '🏮';
  const base = `${window.location.origin}${window.location.pathname}`;
  const params = new URLSearchParams({ wish: text, stamp });
  return `${base}?${params.toString()}`;
}

export function parseIncomingSharedLantern(searchStr = window.location.search) {
  try {
    const params = new URLSearchParams(searchStr);
    const rawText = params.get('wish');
    if (!rawText) return null;
    const text = String(rawText)
      .replaceAll('<', '')
      .replaceAll('>', '')
      .trim()
      .slice(0, 96);
    if (!text) return null;
    const stamp = String(params.get('stamp') || '🏮')
      .replaceAll('<', '')
      .replaceAll('>', '')
      .trim()
      .slice(0, 4) || '🏮';
    return { text, stamp };
  } catch {
    return null;
  }
}

function utf8ToBase64(str) {
  return btoa(unescape(encodeURIComponent(str)));
}

export async function publishFeedToGitHub(feedPayload, cfg) {
  const owner = String(cfg?.owner || '').trim();
  const repo = String(cfg?.repo || '').trim();
  const branch = String(cfg?.branch || 'main').trim();
  const token = String(cfg?.token || '').trim();
  if (!owner || !repo || !branch || !token) {
    throw new Error('请填写完整的仓库归属、仓库名、分支与 GitHub Token');
  }

  const headers = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json'
  };
  const jsonText = JSON.stringify(feedPayload, null, 2) + '\n';
  const contentB64 = utf8ToBase64(jsonText);

  async function putFile(filePath) {
    const apiBase = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${filePath}`;
    let sha = null;
    const getRes = await fetch(`${apiBase}?ref=${encodeURIComponent(branch)}`, { headers });
    if (getRes.ok) {
      const info = await getRes.json();
      sha = info?.sha || null;
    } else if (getRes.status !== 404) {
      throw new Error(`读取 ${filePath} 失败（HTTP ${getRes.status}）`);
    }

    const putRes = await fetch(apiBase, {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        message: 'studio: update live-feed.json',
        content: contentB64,
        branch,
        ...(sha ? { sha } : {})
      })
    });
    if (!putRes.ok) {
      const errInfo = await putRes.json().catch(() => ({}));
      throw new Error(errInfo?.message || `推送 ${filePath} 失败（HTTP ${putRes.status}）`);
    }
    return await putRes.json();
  }

  await putFile('assets/live-feed.json');
  await putFile('dist/assets/live-feed.json');
  return { ok: true, updatedAt: feedPayload.updatedAt };
}

export function exportFeedSnapshot(feedPayload) {
  const jsonText = JSON.stringify(feedPayload, null, 2) + '\n';
  const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'live-feed.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function parseImportedFeedJson(rawText) {
  const parsed = JSON.parse(String(rawText || '{}'));
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('无效的 JSON 快照文件');
  }
  return {
    version: 1,
    updatedAt: String(parsed.updatedAt || new Date().toISOString().slice(0, 10)),
    cloudEndpoint: sanitizeEndpointUrl(parsed.cloudEndpoint || ''),
    dailyNote: parsed.dailyNote && typeof parsed.dailyNote === 'object' ? parsed.dailyNote : null,
    wishes: Array.isArray(parsed.wishes) ? parsed.wishes : [],
    extraPoems: Array.isArray(parsed.extraPoems) ? parsed.extraPoems : []
  };
}
