// Pod read/write. Listing comes from the LDP container response (JSON-shaped).

const DOCS = new URL('/solidoc/documents/', location.origin).href;

function authedFetch(url, opts = {}) {
  // Prefer xlogin.authFetch when available — it does DPoP/NIP-98 properly.
  // Falls back to plain fetch so Podkey (or other extensions) can intercept and inject auth.
  if (window.xlogin && typeof window.xlogin.authFetch === 'function') {
    return window.xlogin.authFetch(url, opts);
  }
  return fetch(url, opts);
}

export async function listDocs() {
  const res = await authedFetch(DOCS, { headers: { Accept: 'application/ld+json' } });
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
  const res = await authedFetch(DOCS + encodeURIComponent(name));
  return res.ok ? res.text() : '';
}

export async function writeDoc(name, markdown) {
  return authedFetch(DOCS + encodeURIComponent(name), {
    method: 'PUT',
    headers: { 'Content-Type': 'text/markdown' },
    body: markdown,
  });
}

export async function deleteDoc(name) {
  return authedFetch(DOCS + encodeURIComponent(name), { method: 'DELETE' });
}

export async function createDoc() {
  const name = `${Date.now()}.md`;
  const res = await writeDoc(name, '# Untitled\n\n');
  if (!res.ok) throw new Error(`create failed: ${res.status}`);
  return name;
}

// Best-effort indication; not a gate. Writes are authoritative.
export function isLoggedIn() {
  return !!(window.xlogin && window.xlogin.id);
}
