import { mountEditor } from './editor.js';
import {
  listDocs, readDoc, writeDoc, deleteDoc, createDoc, clearPodCache, getDocsRoot,
} from './storage.js';

// Inline SVGs — small, monochrome, no icon library. currentColor lets CSS recolour them.
const ICON_COPY = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`;
const ICON_CHECK = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`;
const ICON_OPEN = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>`;

async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (_) {
    return false;
  }
}

const view = document.getElementById('view');
let destroyEditor = null;

function clearEditor() {
  if (destroyEditor) {
    try { destroyEditor(); } catch (_) {}
    destroyEditor = null;
  }
}

function titleFromMarkdown(md) {
  const m = (md || '').match(/^\s*#\s+(.+?)\s*$/m);
  return m ? m[1] : null;
}

function timestampFromName(name) {
  const m = name.match(/^(\d{10,})\.md$/);
  return m ? parseInt(m[1], 10) : null;
}

function timeAgo(ts) {
  if (!ts) return '';
  const diff = Date.now() - ts;
  const sec = Math.floor(diff / 1000);
  if (sec < 5) return 'just now';
  if (sec < 60) return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  if (day < 30) return `${day}d ago`;
  const mo = Math.floor(day / 30);
  if (mo < 12) return `${mo}mo ago`;
  return `${Math.floor(day / 365)}y ago`;
}

async function renderList() {
  clearEditor();
  view.innerHTML = `
    <button id="new">New document</button>
    <p id="msg"></p>
    <ul id="doclist"><li class="empty">Loading…</li></ul>
  `;
  const msg = document.getElementById('msg');
  document.getElementById('new').onclick = async () => {
    msg.textContent = 'Creating…';
    try {
      const name = await createDoc();
      msg.textContent = '';
      location.hash = '#' + encodeURIComponent(name);
    } catch (e) {
      msg.textContent = `Create failed: ${e.message}. If unauthenticated, log in (button bottom-right) and try again.`;
    }
  };

  const docs = await listDocs();
  const ul = document.getElementById('doclist');
  ul.innerHTML = '';
  if (docs.length === 0) {
    const wrap = document.createElement('div');
    wrap.className = 'empty-state';
    wrap.innerHTML = `<span class="emoji">✎</span><p>No documents yet. Start writing.</p>`;
    ul.replaceWith(wrap);
    return;
  }
  const root = await getDocsRoot();
  for (const name of docs) {
    const ts = timestampFromName(name);
    const docUrl = root + encodeURIComponent(name);
    const li = document.createElement('li');

    const main = document.createElement('div');
    main.className = 'row-main';

    const a = document.createElement('a');
    a.href = '#' + encodeURIComponent(name);
    a.textContent = name; // placeholder until title loads
    main.appendChild(a);

    const meta = document.createElement('div');
    meta.className = 'meta';
    const fn = document.createElement('span');
    fn.className = 'filename';
    fn.textContent = name;
    meta.appendChild(fn);
    if (ts) {
      const dot = document.createElement('span');
      dot.className = 'dot';
      meta.appendChild(dot);
      const time = document.createElement('span');
      time.className = 'time';
      time.textContent = timeAgo(ts);
      meta.appendChild(time);
    }
    main.appendChild(meta);
    li.appendChild(main);

    // Lazy title fetch.
    readDoc(name).then((md) => {
      const t = titleFromMarkdown(md);
      if (t) a.textContent = t;
    }).catch(() => {});

    const actions = document.createElement('div');
    actions.className = 'row-actions';

    const copyBtn = document.createElement('button');
    copyBtn.className = 'action copy';
    copyBtn.innerHTML = ICON_COPY;
    copyBtn.title = 'Copy URL';
    copyBtn.setAttribute('aria-label', `Copy URL for ${name}`);
    copyBtn.onclick = async (e) => {
      e.preventDefault();
      e.stopPropagation();
      const ok = await copyToClipboard(docUrl);
      if (ok) {
        copyBtn.innerHTML = ICON_CHECK;
        copyBtn.classList.add('done');
        setTimeout(() => {
          copyBtn.innerHTML = ICON_COPY;
          copyBtn.classList.remove('done');
        }, 1200);
      } else {
        prompt('Copy this URL:', docUrl);
      }
    };
    actions.appendChild(copyBtn);

    const openLink = document.createElement('a');
    openLink.className = 'action open';
    openLink.innerHTML = ICON_OPEN;
    openLink.href = docUrl;
    openLink.target = '_blank';
    openLink.rel = 'noopener noreferrer';
    openLink.title = 'Open raw .md in a new tab';
    openLink.setAttribute('aria-label', `Open raw ${name} in a new tab`);
    openLink.onclick = (e) => { e.stopPropagation(); };
    actions.appendChild(openLink);

    const del = document.createElement('button');
    del.className = 'action del';
    del.textContent = '×';
    del.title = 'Delete';
    del.setAttribute('aria-label', `Delete ${name}`);
    del.onclick = async (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (!confirm(`Delete this document?`)) return;
      const res = await deleteDoc(name);
      if (res.ok) renderList();
      else alert('Delete failed: ' + res.status + ' (logged in?)');
    };
    actions.appendChild(del);
    li.appendChild(actions);
    ul.appendChild(li);
  }
}

async function renderEdit(name) {
  clearEditor();
  view.innerHTML = `
    <a class="back" href="#">← all documents</a>
    <p id="status">Loading…</p>
    <div id="editor"></div>
  `;
  const status = document.getElementById('status');
  let md = '';
  try {
    md = await readDoc(name);
  } catch (e) {
    status.textContent = 'Read failed: ' + e.message;
    return;
  }
  status.textContent = `Editing — ${name}`;
  destroyEditor = await mountEditor(
    document.getElementById('editor'),
    md,
    async (newMd) => {
      status.textContent = 'Saving…';
      try {
        const res = await writeDoc(name, newMd);
        status.textContent = res.ok
          ? `Saved at ${new Date().toLocaleTimeString()}`
          : `Save failed (${res.status}) — are you logged in?`;
      } catch (e) {
        status.textContent = 'Save failed: ' + e.message;
      }
    }
  );
}

async function route() {
  const hash = decodeURIComponent(location.hash.slice(1));
  if (hash && hash.endsWith('.md')) await renderEdit(hash);
  else await renderList();
}

window.addEventListener('hashchange', route);
window.addEventListener('xlogin:login', route);
window.addEventListener('xlogin:change', route);
window.addEventListener('xlogin:logout', () => { clearPodCache(); route(); });

route();
