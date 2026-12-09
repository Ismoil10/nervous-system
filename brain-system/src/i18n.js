// Interface language (user decision, 9 December 2026): English or Russian, switched in a top corner
// of the HUD. The source text stays English everywhere: index.html, the label tables, the
// formatters and the stage names that the tests and the lookups depend on (research/ANALYSIS.md
// A.1). Russian is applied only to what reaches the screen, from the table in src/i18n-ru.js:
//   • a MutationObserver re-renders every text node, and the attributes in ATTRS, whenever the HUD
//     writes them, so the HUD modules keep writing English;
//   • a lookup tries `<id>::<text>` for the ids of the ancestors, nearest first (context keys, exact
//     or template), then the exact text (whitespace collapsed), then the templates (keys with
//     {placeholders}), whose captured parts are looked up again or, if they are numbers, written in
//     the Russian form; text joined by " · " is looked up part by part;
//   • numbers take the Russian form, with a decimal comma and no-break-space thousands
//     (37,0; 3 600); section numbers, versions, clock times and codes are left alone.
// The English source of every node is remembered, so switching back restores it exactly. Text that
// has no Russian entry stays English and is listed by missingText(). Nothing here touches the DOM,
// storage, location or navigator at import time.

export const LANGS = ['en', 'ru'];
export const LANG_KEY = 'brain-system.lang';
const ATTRS = ['title', 'aria-label', 'aria-valuetext', 'label', 'placeholder', 'alt'];
const SKIP = 'script, style, code, [data-i18n="off"]';
const NBSP = '\u00a0';
// Plain numbers only: not §13.15, 2.3.1, 1:02:05, B6 or A10.
const NUM = /(?<![\w.,§])(?:\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+\.\d+)(?!\w|[.,]\d)/g;
const NUMERIC = /^[\s\d.,:/+\-−–%×]+$/;
const WORDS = /[a-z]/;   // text with a lower-case Latin letter needs an entry; codes (C6, IL-6, VTA) may stay

let lang = 'en';
const tables = {};
let exact = new Map();
let templates = [];
let ctxTemplates = new Map();    // element id → its context templates
const missing = new Set();
const textSrc = new WeakMap();   // Text node → its English source
const textOut = new WeakMap();   // Text node → what this module last wrote into it
const attrSrc = new WeakMap();   // Element → Map(attribute → English source)
const attrOut = new WeakMap();   // Element → Map(attribute → what this module last wrote)
const listeners = new Set();
let observer = null;

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const squash = (s) => s.replace(/\s+/g, ' ').trim();

function template(key, out) {
  const names = [];
  let lit = 0;
  // A placeholder takes no ' · ' unless the key itself joins parts that way: a joined line ending in
  // '65 m/s' is split and translated part by part (lookup), not swallowed whole by '{v} m/s'.
  const cap = key.includes(' · ') ? '(.+?)' : '((?:(?! · ).)+?)';
  const re = key.split(/(\{\w+\})/).map((p) => {
    const m = /^\{(\w+)\}$/.exec(p);
    if (m) { names.push(m[1]); return cap; }
    lit += p.length;
    return esc(p);
  }).join('');
  return lit > 0 ? { key, re: new RegExp(`^${re}$`, 's'), names, out, lit } : null;
}

function compile(dict) {
  exact = new Map();
  templates = [];
  ctxTemplates = new Map();
  for (const [key, out] of Object.entries(dict || {})) {
    if (!/\{\w+\}/.test(key)) { exact.set(key, out); continue; }
    const c = /^([\w-]+)::(.*)$/s.exec(key);
    const T = template(c ? c[2] : key, out);
    if (!T) continue;
    if (!c) { templates.push(T); continue; }
    if (!ctxTemplates.has(c[1])) ctxTemplates.set(c[1], []);
    ctxTemplates.get(c[1]).push(T);
  }
  const bySpecificity = (a, b) => b.lit - a.lit;   // the most specific template wins
  templates.sort(bySpecificity);
  for (const list of ctxTemplates.values()) list.sort(bySpecificity);
}

function fill(T, m, depth) {
  let out = T.out;
  T.names.forEach((n, i) => { out = out.split(`{${n}}`).join(part(m[i + 1], depth)); });
  return out;
}

// The Russian form of the plain numbers in a string (unchanged in English).
export function localNumber(s) {
  if (lang !== 'ru' || typeof s !== 'string') return s;
  return s.replace(NUM, (n) => n.replace(/,/g, NBSP).replace('.', ','));
}

function lookup(core, depth) {
  const hit = exact.get(core);
  if (hit !== undefined) return hit;
  if (depth > 3) return undefined;
  for (const T of templates) {
    const m = T.re.exec(core);
    if (m) return fill(T, m, depth);
  }
  if (core.includes(' · ')) {
    const parts = core.split(' · ');
    const done = parts.map((p) => (NUMERIC.test(p) ? localNumber(p) : lookup(p.trim(), depth + 1)));
    if (done.every((x) => x !== undefined)) return done.join(' · ');
  }
  return undefined;
}

// A value captured by a template placeholder: a number, a translatable phrase, or a name or code
// that stays as written.
function part(v, depth) {
  if (NUMERIC.test(v)) return localNumber(v);
  const x = lookup(squash(v), depth + 1);
  if (x !== undefined) return x;
  if (/[a-z]{2}/.test(v)) missing.add(squash(v));
  return localNumber(v);
}

function translateCore(core, el) {
  for (let e = el; e; e = e.parentElement) {
    if (!e.id) continue;
    const hit = exact.get(`${e.id}::${core}`);
    if (hit !== undefined) return hit;
    for (const T of ctxTemplates.get(e.id) || []) {
      const m = T.re.exec(core);
      if (m) return fill(T, m, 0);
    }
  }
  if (NUMERIC.test(core)) return localNumber(core);
  const out = lookup(core, 0);
  if (out === undefined && WORDS.test(core)) missing.add(core);
  return out;
}

// Translate a string for display. `el` (optional) is the element it is shown in, for context keys.
export function t(s, el = null) {
  if (lang === 'en' || typeof s !== 'string') return s;
  const core = squash(s);
  if (!core) return s;
  const out = translateCore(core, el);
  if (out === undefined) return s;
  return (/^\s/.test(s) ? ' ' : '') + out + (/\s$/.test(s) ? ' ' : '');
}

// A template filled in the current language, for text the HUD does not put in the DOM (canvas).
export function tf(key, vars = {}) {
  let s = key;
  for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return t(s);
}

// ---- DOM ------------------------------------------------------------------------------------------

function skipped(el) { return !el || !!el.closest(SKIP); }

function renderText(node) {
  const el = node.parentElement;
  if (skipped(el)) return;
  const cur = node.data;
  if (textOut.get(node) !== cur) textSrc.set(node, cur);   // the app wrote new English text
  const src = textSrc.get(node);
  const out = lang === 'en' ? src : t(src, el);
  if (out !== cur) node.data = out;
  textOut.set(node, out);
}

function renderAttr(el, name) {
  if (skipped(el)) return;
  const cur = el.getAttribute(name);
  if (cur == null) return;
  let src = attrSrc.get(el), out = attrOut.get(el);
  if (!src) { src = new Map(); out = new Map(); attrSrc.set(el, src); attrOut.set(el, out); }
  if (out.get(name) !== cur) src.set(name, cur);
  const v = lang === 'en' ? src.get(name) : t(src.get(name), el);
  if (v !== cur) el.setAttribute(name, v);
  out.set(name, v);
}

function renderTree(n) {
  if (n.nodeType === 3) { renderText(n); return; }
  if (n.nodeType !== 1 || skipped(n)) return;
  const doc = n.ownerDocument;
  for (const a of ATTRS) if (n.hasAttribute(a)) renderAttr(n, a);
  const walk = doc.createTreeWalker(n, 5 /* SHOW_ELEMENT | SHOW_TEXT */, {
    acceptNode: (x) => (x.nodeType === 1 && x.matches(SKIP) ? 2 /* FILTER_REJECT */ : 1 /* FILTER_ACCEPT */),
  });
  for (let x = walk.nextNode(); x; x = walk.nextNode()) {
    if (x.nodeType === 3) renderText(x);
    else for (const a of ATTRS) if (x.hasAttribute(a)) renderAttr(x, a);
  }
}

function onMutations(records) {
  for (const r of records) {
    if (r.type === 'characterData') renderText(r.target);
    else if (r.type === 'attributes') renderAttr(r.target, r.attributeName);
    else for (const n of r.addedNodes) renderTree(n);
  }
}

// ---- Language state -------------------------------------------------------------------------------

export function registerLanguage(code, dict) {
  tables[code] = dict;
  if (code === lang) compile(dict);
}

export function getLang() { return lang; }

// URL ?lang= first, then the stored choice, then the browser: Russian for Russian and Uzbek
// browsers (the Softa.uz audience), otherwise English.
export function detectLang({ search = '', stored = null, navLang = '' } = {}) {
  const q = new URLSearchParams(search).get('lang');
  if (LANGS.includes(q)) return q;
  if (LANGS.includes(stored)) return stored;
  return /^(ru|uz)\b/i.test(navLang || '') ? 'ru' : 'en';
}

// Switch the interface language and re-render the page. `persist` remembers the choice.
export function setLang(code, { persist = false, doc = globalThis.document } = {}) {
  if (!LANGS.includes(code)) return;
  lang = code;
  compile(code === 'en' ? null : tables[code]);
  missing.clear();
  if (doc?.body) {
    doc.documentElement.lang = code;
    if (!observer && typeof MutationObserver === 'function') {
      observer = new MutationObserver(onMutations);
      observer.observe(doc.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    }
    renderTree(doc.body);
  }
  if (persist) { try { globalThis.localStorage?.setItem(LANG_KEY, code); } catch { /* storage may be blocked */ } }
  for (const f of listeners) f(code);
}

export function onLangChange(f) { listeners.add(f); return () => listeners.delete(f); }

// English text shown while Russian is on that has no Russian entry (for checks and tests).
export function missingText() { return [...missing].sort(); }

// The English source of what an element shows, for code that compares before it writes (ui.js
// setText): with Russian on, the DOM holds the translation, not the text the code wrote.
export function sourceText(el) {
  const n = el?.firstChild;
  if (n && n.nodeType === 3 && !n.nextSibling) return textOut.get(n) === n.data ? textSrc.get(n) ?? n.data : n.data;
  return el?.textContent ?? '';
}

// Translate what was written since the last observer pass at once, for code that measures the text
// it just wrote (the hover label's width).
export function flush() { if (observer) onMutations(observer.takeRecords()); }

// The same for an attribute; '' when it is absent (as the `title` property reads).
export function sourceAttr(el, name) {
  const cur = el?.getAttribute?.(name);
  if (cur == null) return '';
  return attrOut.get(el)?.get(name) === cur ? attrSrc.get(el)?.get(name) ?? cur : cur;
}

// The key as printed on a US keyboard, for the letter and bracket shortcuts (B, L, P, [ ...). With a
// Cyrillic layout the physical B key types a Cyrillic letter, so a non-ASCII character falls back to
// the physical key code. Named keys (Escape, Enter, arrows) and Latin layouts pass through unchanged.
const CODE_KEYS = { BracketLeft: '[{', BracketRight: ']}', Period: '.>', Slash: '/?', Comma: ',<', Minus: '-_', Equal: '=+', Semicolon: ';:', Backquote: '`~' };
export function latinKey(e) {
  const key = e?.key ?? '';
  if (key.length !== 1 || key.charCodeAt(0) < 128) return key;
  const code = e.code || '';
  const letter = /^Key([A-Z])$/.exec(code);
  if (letter) return e.shiftKey ? letter[1] : letter[1].toLowerCase();
  const digit = /^Digit([0-9])$/.exec(code);
  if (digit) return digit[1];
  const p = CODE_KEYS[code];
  return p ? p[e.shiftKey ? 1 : 0] : key;
}

// The EN/RU switch: two buttons in one group. Codes are shown; each button's title is the
// language's own name (`names`).
export function mountLanguageSwitch(container, { before = null, className = '', names = {} } = {}) {
  const doc = container.ownerDocument;
  const box = doc.createElement('div');
  box.className = `lang-switch ${className}`.trim();
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', 'Language');
  for (const code of LANGS) {
    const b = doc.createElement('button');
    b.type = 'button';
    b.className = 'lang-btn';
    b.dataset.lang = code;
    b.dataset.i18n = 'off';
    b.lang = code;
    b.textContent = code.toUpperCase();
    b.title = names[code] || code;
    b.addEventListener('click', () => { if (code !== lang) setLang(code, { persist: true }); });
    box.append(b);
  }
  const sync = () => { for (const b of box.children) b.setAttribute('aria-pressed', String(b.dataset.lang === lang)); };
  onLangChange(sync);
  sync();
  container.insertBefore(box, before);
  return box;
}
