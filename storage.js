// Pod read/write. Documents root is discovered from the user's WebID profile
// (pim:storage) after login, then cached in sessionStorage. Falls back to
// same-origin for local-dev with no login.

const APP_PATH = 'solidoc/documents/';
const SS_KEY = 'vellum.docsUrl';

let cached = null;
try { cached = sessionStorage.getItem(SS_KEY) || null } catch (_) {}

function authedFetch(url, opts = {}) {
  if (window.xlogin && typeof window.xlogin.authFetch === 'function') {
    return window.xlogin.authFetch(url, opts);
  }
  return fetch(url, opts);
}

// ── Pod discovery ──────────────────────────────────────────

function findStorageInJsonLd(json, webId) {
  const KEYS = [
    'storage',
    'pim:storage',
    'http://www.w3.org/ns/pim/space#storage',
  ];
  const fromNode = (n) => {
    if (!n || typeof n !== 'object') return null;
    for (const k of KEYS) {
      const v = n[k];
      if (!v) continue;
      if (typeof v === 'string') return v;
      if (Array.isArray(v) && v.length) {
        const first = v[0];
        return typeof first === 'string' ? first : (first && first['@id']) || null;
      }
      if (v['@id']) return v['@id'];
    }
    return null;
  };
  const nodes = json['@graph'] || (Array.isArray(json) ? json : [json]);
  for (const n of nodes) {
    if (n['@id'] === webId) {
      const s = fromNode(n);
      if (s) return s;
    }
  }
  for (const n of nodes) {
    const s = fromNode(n);
    if (s) return s;
  }
  return fromNode(json);
}

function findStorageInTurtle(ttl) {
  const re = /(?:pim:storage|<http:\/\/www\.w3\.org\/ns\/pim\/space#storage>)\s+<([^>]+)>/;
  const m = ttl.match(re);
  return m ? m[1] : null;
}

async function discover() {
  if (!window.xlogin?.id) return null;
  const webId = window.xlogin.id;
  const profileUrl = webId.split('#')[0];
  try {
    const res = await authedFetch(profileUrl, {
      headers: { Accept: 'application/ld+json, text/turtle;q=0.8' },
    });
    if (!res.ok) return null;
    const ct = (res.headers.get('Content-Type') || '').toLowerCase();
    const text = await res.text();
    let storage = null;
    if (ct.includes('json')) {
      try { storage = findStorageInJsonLd(JSON.parse(text), webId) } catch (_) {}
    }
    if (!storage) storage = findStorageInTurtle(text);
    if (!storage) return null;
    if (!storage.endsWith('/')) storage += '/';
    return storage + APP_PATH;
  } catch (_) {
    return null;
  }
}

async function ensureDocsUrl() {
  if (cached) return cached;
  if (window.xlogin?.id) {
    const discovered = await discover();
    if (discovered) {
      cached = discovered;
      try { sessionStorage.setItem(SS_KEY, discovered) } catch (_) {}
      return discovered;
    }
  }
  // Local-dev fallback: same-origin path. Works when the app and the pod
  // share an origin (e.g. localhost:4443 serving both this app and the pod).
  return new URL('/' + APP_PATH, location.origin).href;
}

export function clearPodCache() {
  cached = null;
  try { sessionStorage.removeItem(SS_KEY) } catch (_) {}
}

export function getCachedPodUrl() {
  return cached;
}

// ── CRUD ───────────────────────────────────────────────────

export async function listDocs() {
  const root = await ensureDocsUrl();
  const res = await authedFetch(root, { headers: { Accept: 'application/ld+json' } });
  if (!res.ok) return [];
  const json = await res.json();
  let contains = json.contains ?? json['ldp:contains'] ?? [];
  if (!Array.isArray(contains)) contains = [contains];
  const names = new Set();
  for (const item of contains) {
    const id = typeof item === 'string' ? item : item['@id'];
    if (!id) continue;
    const name = id.replace(/^.*\//, '');
    if (name.endsWith('.md')) names.add(name);
  }
  return [...names].sort().reverse();
}

export async function readDoc(name) {
  const root = await ensureDocsUrl();
  const res = await authedFetch(root + encodeURIComponent(name));
  return res.ok ? res.text() : '';
}

export async function writeDoc(name, markdown) {
  const root = await ensureDocsUrl();
  return authedFetch(root + encodeURIComponent(name), {
    method: 'PUT',
    headers: { 'Content-Type': 'text/markdown' },
    body: markdown,
  });
}

export async function deleteDoc(name) {
  const root = await ensureDocsUrl();
  return authedFetch(root + encodeURIComponent(name), { method: 'DELETE' });
}

export async function createDoc() {
  const name = `${Date.now()}.md`;
  const res = await writeDoc(name, '# Untitled\n\n');
  if (!res.ok) throw new Error(`create failed: ${res.status}`);
  return name;
}

export function isLoggedIn() {
  return !!(window.xlogin && window.xlogin.id);
}
