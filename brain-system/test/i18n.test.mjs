// Interface language (research/ANALYSIS.md A.1, user decision of 9 December 2026): src/i18n.js puts
// the Russian of src/i18n-ru.js on screen at display time while the source stays English. Checks the
// lookup rules (context keys, templates, " · " parts, Russian numbers), the language choice, the
// layout-independent keys, the table's form and tone, the Russian length limits that mirror the
// English ones (test/hud-simple.test.mjs), and that every static text of index.html and every label
// table the HUD shows has a Russian entry. Cyrillic is built from code points: this file stays
// free of it (test/hud-static.test.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as I from '../src/i18n.js';
import { RU, RU_NAME } from '../src/i18n-ru.js';
import * as simple from '../src/ui-simple.js';
import * as body from '../src/ui-body.js';
import { PHASES } from '../src/response.js';
import { LABEL_NAMES } from '../src/body/heart-form.js';
import { TIERS } from '../src/performance.js';
import { SCENARIOS as SIM_SCENARIOS } from '../src/sim/scenarios.js';

const NBSP = '\u00a0';
const cyr = (...cps) => String.fromCodePoint(...cps);
const CYRILLIC = /[\u0400-\u04ff]/;
const squash = (s) => s.replace(/\s+/g, ' ').trim();
const holes = (s) => (s.match(/\{\w+\}/g) || []).sort().join(',');

test('i18n.js loads without a DOM and leaves English as it is', () => {
  assert.equal(I.getLang(), 'en');
  assert.equal(I.t('Calm'), 'Calm');
  assert.equal(I.localNumber('37.0'), '37.0');
  assert.deepEqual(I.LANGS, ['en', 'ru']);
  assert.ok(CYRILLIC.test(RU_NAME), 'the switch names Russian in Russian');
});

test('language: the URL first, then the stored choice, then the browser', () => {
  assert.equal(I.detectLang({ search: '?lang=ru', stored: 'en', navLang: 'en-US' }), 'ru');
  assert.equal(I.detectLang({ search: '?lang=en', stored: 'ru', navLang: 'ru-RU' }), 'en');
  assert.equal(I.detectLang({ search: '?lang=de', stored: 'ru' }), 'ru', 'an unknown code is ignored');
  assert.equal(I.detectLang({ stored: 'en', navLang: 'ru-RU' }), 'en');
  assert.equal(I.detectLang({ navLang: 'ru-RU' }), 'ru');
  assert.equal(I.detectLang({ navLang: 'uz-Latn-UZ' }), 'ru', 'Uzbek browsers get Russian, the listing language');
  assert.equal(I.detectLang({ navLang: 'en-GB' }), 'en');
  assert.equal(I.detectLang({}), 'en');
});

test('lookup: context keys, templates, parts joined by " · " and Russian numbers', () => {
  const A = cyr(0x410), B = cyr(0x411), V = cyr(0x412), G = cyr(0x413);
  I.registerLanguage('ru', {
    Pause: A, 'shud::Pause': B, '{n} bpm': `{n} ${V}`, 'scn-time::{a} of {b}': `{a} ${G} {b}`,
    Trachea: V, right: G, 'Phase {n}': `${A} {n}`, '{v} m/s': `{v} ${A}`,
  });
  I.setLang('ru', { doc: null });
  const el = (id, parent = null) => ({ id, parentElement: parent });
  const shud = el('shud'), btn = el('', el('corner', shud));
  assert.equal(I.t('Pause'), A);
  assert.equal(I.t('Pause', btn), B, 'the nearest ancestor id with an entry wins');
  assert.equal(I.t('  Pause '), ` ${A} `, 'outer spaces are kept, inner ones collapsed');
  assert.equal(I.t('68 bpm'), `68 ${V}`);
  assert.equal(I.t('12.5 of 30.0', el('scn-time')), `12,5 ${G} 30,0`, 'a context template; numbers take the decimal comma');
  assert.equal(I.t('Trachea · right'), `${V} · ${G}`);
  assert.equal(I.t('Trachea · B6 65 m/s'), `${V} · B6 65 ${A}`, 'a placeholder does not swallow joined parts');
  assert.equal(I.t('3,600'), `3${NBSP}600`);
  assert.equal(I.t('×1/2.86'), '×1/2,86');
  for (const s of ['§13.15', 'WCAG 2.3.1', '1:02:05', 'B6', 'A8–A14']) assert.equal(I.localNumber(s), s, `${s} stays`);
  assert.equal(I.t('Phase 2'), `${A} 2`);
  assert.equal(I.t('No entry here'), 'No entry here');
  assert.ok(I.missingText().includes('No entry here'));
  assert.ok(!I.missingText().includes('B6'), 'codes without lower-case letters are not missing');
  I.setLang('en', { doc: null });
  assert.equal(I.t('Pause'), 'Pause');
  I.registerLanguage('ru', RU);
});

test('layout-independent keys: a Cyrillic layout gives the printed letter', () => {
  const k = (key, code, shiftKey = false) => I.latinKey({ key, code, shiftKey });
  assert.equal(k(cyr(0x438), 'KeyB'), 'b');
  assert.equal(k(cyr(0x418), 'KeyB', true), 'B');
  assert.equal(k(cyr(0x445), 'BracketLeft'), '[');
  assert.equal(k(cyr(0x44a), 'BracketRight'), ']');
  assert.equal(k(cyr(0x44e), 'Period'), '.');
  for (const [key, code] of [['b', 'KeyB'], ['Escape', 'Escape'], [' ', 'Space'], ['?', 'Digit7'], ['1', 'Digit1']]) assert.equal(k(key, code), key);
});

test('the Russian table: exact keys, the same placeholders, Russian text, clinical tone', () => {
  // Intimate words stay out of the interface (A.1): the explicit word for the peak and the other
  // sexual terms, which read as intimate on screen. Neutral words replace them: activation, peak, mating.
  const OFF = [cyr(0x43e, 0x440, 0x433, 0x430, 0x437, 0x43c), cyr(0x432, 0x43e, 0x437, 0x431, 0x443, 0x436, 0x434), cyr(0x43a, 0x443, 0x43b, 0x44c, 0x43c, 0x438, 0x43d, 0x430, 0x446), cyr(0x43a, 0x43e, 0x43f, 0x443, 0x43b, 0x44f, 0x446), cyr(0x44d, 0x44f, 0x43a, 0x443, 0x43b, 0x44f, 0x446), cyr(0x43a, 0x43e, 0x438, 0x442, 0x443, 0x441), cyr(0x441, 0x435, 0x43a, 0x441, 0x443, 0x430, 0x43b), cyr(0x44d, 0x43c, 0x438, 0x441, 0x441, 0x438), cyr(0x43f, 0x43e, 0x43b, 0x43e, 0x432, 0x43e, 0x433, 0x43e, 0x20, 0x430, 0x43a, 0x442, 0x430)];
  const OFF_EN = /\b(arousal|climax\w*|copulat\w*|ejaculat\w*|coitus|sex|sexual|emission)\b/i;
  const SLEEP = new Set(['K-complex (below arousal threshold)']);   // arousal from sleep, not intimate
  const UZ = /[\u02bb\u02bc]/;
  assert.ok(Object.keys(RU).length > 500, 'the table covers the interface');
  for (const [key, ru] of Object.entries(RU)) {
    const m = /^([\w-]+)::(.*)$/s.exec(key);
    const text = m ? m[2] : key;
    assert.equal(squash(text), text, `${key}: whitespace collapsed`);
    assert.ok(typeof ru === 'string' && ru.trim(), `${key}: has Russian`);
    assert.equal(holes(ru), holes(text), `${key}: the same placeholders`);
    assert.ok(!UZ.test(ru), `${key}: no Uzbek letters`);
    for (const w of OFF) assert.ok(!ru.toLowerCase().includes(w), `${key}: clinical wording`);
    if (!SLEEP.has(text)) assert.ok(!OFF_EN.test(text), `${key}: neutral English wording`);
    // Without Cyrillic, the value is the English itself, the same code in other capitals (PnC for pnc)
    // or a sign with no Latin word ('{v}°' for '{v} deg').
    const latin = /[A-Za-z]{2}/.test(ru.replace(/\{\w+\}/g, '')) && ru.toLowerCase() !== text.toLowerCase();
    if (/[a-z]{3}/.test(text) && !CYRILLIC.test(ru) && latin) assert.equal(ru, text, `${key}: Latin only where the English is kept as it is`);
  }
});

test('Russian length limits mirror the English ones (375-px screen, chips, stage titles)', () => {
  I.registerLanguage('ru', RU);
  I.setLang('ru', { doc: null });
  const MODEL = cyr(0x43c, 0x43e, 0x434, 0x435, 0x43b);   // the stem of "model"
  for (const s of simple.STATES) {
    assert.ok(I.t(s.label).length <= 12, `state ${s.id}: "${I.t(s.label)}"`);
    assert.ok(I.t(s.hint).length <= 12, `state ${s.id} hint: "${I.t(s.hint)}"`);
  }
  for (const [title, text] of Object.values(simple.PLAIN_STAGES)) {
    const tt = I.t(title), tx = I.t(text);
    assert.ok(tt.length <= 24, `title "${tt}" is short`);
    assert.ok(!/§|≈/.test(tx) && !tx.toLowerCase().includes(MODEL), `"${tx}" is plain`);
    assert.match(tx, /\.$/);
  }
  for (const chip of ['rat-calibrated', 'Brain only', 'Active', 'paused', 'playing', 'Intervention']) {
    if (RU[chip]) assert.ok(RU[chip].length <= 16, `chip "${RU[chip]}"`);
  }
  I.setLang('en', { doc: null });
});

// Every text the static HTML shows (text nodes and the translated attributes), as src/i18n.js sees it:
// with the ids of the elements around it, so context keys ("info-card::distract") count.
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const chain = (ids) => ids.filter(Boolean).reduce((parentElement, id) => ({ id, parentElement }), null);
function htmlTexts() {
  const html = readFileSync(fileURLToPath(new URL('../index.html', import.meta.url)), 'utf8');
  const ENT = { middot: '·', times: '×', minus: '−', amp: '&', lt: '<', gt: '>', quot: '"', nbsp: NBSP, ndash: '–', mdash: '—', hellip: '…' };
  const dec = (s) => s.replace(/&(#x?[0-9a-fA-F]+|\w+);/g, (m, e) => (e[0] === '#' ? String.fromCodePoint(e[1] === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e] ?? m));
  const out = []; const skip = []; const open = [];
  const re = /<!--[\s\S]*?-->|<![^>]*>|<(\/?)([a-zA-Z][\w-]*)((?:\s+[\w:-]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>|([^<]+)/g;
  let m;
  while ((m = re.exec(html))) {
    if (m[0].startsWith('<!')) continue;
    if (m[5] !== undefined) { if (!skip.length) out.push({ s: squash(dec(m[5])), el: chain(open.map((o) => o.id)) }); continue; }
    const tag = m[2].toLowerCase();
    if (['script', 'style', 'code'].includes(tag)) { if (m[1]) skip.pop(); else if (!m[4]) skip.push(tag); continue; }
    if (m[1]) { const i = open.map((o) => o.tag).lastIndexOf(tag); if (i >= 0) open.length = i; continue; }
    const id = /\sid\s*=\s*"([^"]*)"/.exec(m[3])?.[1] ?? '';
    const own = chain([...open.map((o) => o.id), id]);
    for (const x of m[3].matchAll(/(title|aria-label|aria-valuetext|label|placeholder|alt)\s*=\s*"([^"]*)"/g)) if (!skip.length) out.push({ s: squash(dec(x[2])), el: own });
    if (!m[4] && !VOID.has(tag)) open.push({ tag, id });
  }
  return out.filter(({ s }) => /[a-z]/.test(s));
}

// Every label the HUD modules show from their tables.
function tableTexts() {
  const pairs = (list) => list.map(([, label]) => label);
  const labels = (list) => list.map((x) => x.label);
  const deep = (x, acc = []) => {
    if (Array.isArray(x)) x.forEach((y) => deep(y, acc));
    else if (x && typeof x === 'object') {
      for (const [k, v] of Object.entries(x)) {
        // A stimulus parameter shows with its unit, 'Force (mN)' (ui-body.js).
        if (k === 'label' && typeof v === 'string') acc.push(typeof x.unit === 'string' && x.unit ? `${v} (${x.unit})` : v);
        else deep(v, acc);
      }
    }
    return acc;
  };
  return [
    ...simple.STATES.flatMap((s) => [s.label, s.hint]),
    ...Object.values(simple.METERS).flatMap((m) => [m.label, m.low, m.high]),
    simple.CALM_STORY.stage, simple.CALM_STORY.text,
    ...labels(simple.SIMPLE_VIEWS), ...pairs(simple.QUALITY), ...pairs(simple.STYLES),
    ...Object.values(simple.PLAIN_STAGES).flat(),
    ...pairs(body.AROUSAL_STATES), ...pairs(body.BODY_MODES), ...pairs(body.NERVES), ...pairs(body.OVERLAYS),
    ...pairs(body.SCI_TYPES), ...pairs(body.SCI_PHASES), ...pairs(body.TIME_PRESETS), ...pairs(body.VIEW_TOGGLES),
    ...labels(body.INTERVENTIONS), ...labels(body.NETWORKS), ...labels(body.SCENARIOS),
    ...deep(body.SENSES), ...deep(body.SITE_GROUPS),
    ...Object.values(body.SIDE_LABELS), ...Object.values(body.TAG_TITLES),
    ...pairs(body.VIEWS.brain), ...pairs(body.VIEWS.body),
    ...Object.values(PHASES).map((p) => p.name),
    ...LABEL_NAMES.filter(Boolean),
    ...TIERS.map((t) => t.label),
    ...Object.values(SIM_SCENARIOS).flatMap((s) => (s.stages || []).map((st) => st.name)),
  ].map(squash).filter((s) => /[a-z]/.test(s));
}

test('every static text of index.html and every HUD label table has a Russian entry', () => {
  I.registerLanguage('ru', RU);
  I.setLang('ru', { doc: null });
  const html = htmlTexts(), tables = tableTexts();
  assert.ok(html.length > 300 && tables.length > 300, `${html.length} HTML texts, ${tables.length} table labels`);
  for (const { s, el } of html) I.t(s, el);
  for (const s of tables) I.t(s);
  assert.deepEqual(I.missingText(), [], 'English left on screen in Russian');
  I.setLang('en', { doc: null });
});
