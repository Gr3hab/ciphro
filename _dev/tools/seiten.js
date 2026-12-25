/* CIPHRO · Seiten für Suchmaschinen und Neugierige
   Erzeugt aus fakten.js und kern.js in allen vier Sprachen:
     /de/raetsel/            alle bisherigen Rätsel nach Tagen          (en/puzzles, fr/enigmes, it/enigmi)
     /de/raetsel/54/         ein Tag: vier Codes, Lösung zum Aufklappen, Erklärung, Quelle
     /de/fakten/             alle Fakten nach Themen                    (en/facts, fr/faits, it/fatti)
     /de/fakten/tiere/       alle Fakten eines Themas
     /de/zahlen-in-buchstaben/  Übersetzer Zahlen ↔ Buchstaben          (en/numbers-to-letters, fr/alphabet-en-chiffres, it/alfabeto-numerico)
     /de/buecher/            die Rätselbücher (nur Deutsch)
     /sitemap.xml            alle Adressen für Google und Bing, mit Sprachfassungen

   Kein Spoiler: Ein Tag erscheint erst, wenn er überall auf der Welt vorbei ist (auch in der letzten Zeitzone, UTC−12).
   Das erledigt der Ablauf .github/workflows/archiv.yml von selbst (alle vier Stunden, frühestens ab 12 Uhr UTC gibt es etwas Neues).
   Wiederholungstage (falls der Faktenvorrat einmal ausgeht) bekommen keine eigene Seite.

   Aufruf (im Ordner _dev):
     node tools/seiten.js              schreibt alle Seiten bis zum letzten vorbeigegangenen Tag
     node tools/seiten.js --pruefen    meldet nur, ob etwas veraltet ist (für die Tests, ohne neue Tage hinzuzufügen)
     node tools/seiten.js --bis 54     schreibt nur bis Rätsel #54
   Nach Änderungen an fakten.js (z. B. eine korrigierte Erklärung) einmal ohne --pruefen laufen lassen.
   Texte stehen in tools/seiten-texte.js, das Aussehen in inhalt.css, der Übersetzer in tools/uebersetzer.js. */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { SLUG, BOOKS, TOPIC, T, BOOK_PAGE, list } = require('./seiten-texte.js');

const ROOT = path.resolve(__dirname, '..', '..');
const SITE = 'https://ciphro.eu';
const LANGS = ['de', 'en', 'fr', 'it'];
const CSS = '/inhalt.css?v=2';
const LINKS = { instagram: 'https://www.instagram.com/ciphro.eu/', tiktok: 'https://www.tiktok.com/@ciphro.eu' };

function loadNF() {
  const win = {};
  const ctx = vm.createContext({ window: win, console });
  win.window = win;
  for (const f of ['fakten.js', 'kern.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });
  return win.NF;
}
const NF = loadNF();

/* ------------------------------------------------------------ Welche Tage sind veröffentlicht? */
// Letzter Tag, der überall auf der Welt vorbei ist: das Datum in UTC−12 minus einen Tag
function lastOverNumber(now = new Date()) {
  const k = new Date(now.getTime() - 12 * 3600e3).toISOString().slice(0, 10);
  return NF.dayIndex(k);
}
const isRepeat = n => !!NF.buildDay(NF.keyOfNumber(n), 'de').repeatOf;
const published = upTo => { const a = []; for (let n = 1; n <= upTo; n++) if (!isRepeat(n)) a.push(n); return a; };

/* ------------------------------------------------------------ Adressen */
const P = {
  game: l => `/${l}/`,
  days: l => `/${l}/${SLUG[l].days}/`,
  day: (l, n) => `/${l}/${SLUG[l].days}/${n}/`,
  facts: l => `/${l}/${SLUG[l].facts}/`,
  topic: (l, t) => `/${l}/${SLUG[l].facts}/${TOPIC[t].slug[l]}/`,
  tool: l => `/${l}/${SLUG[l].tool}/`,
  books: () => `/${BOOKS}/`,
  play: (l, n, m) => `/${l}/?n=${n}&m=${m}`
};
const fileOf = p => p.replace(/^\//, '') + 'index.html';
const urlOf = file => SITE + '/' + file.replace(/index\.html$/, '');

/* ------------------------------------------------------------ Hilfen */
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// Wie im Spiel: „A = 1“ bricht nicht um
const txt = s => esc(s).replace(/ = /g, '&nbsp;=&nbsp;').replace(/ … /g, '&nbsp;… ');
// Französisch: vor : ; ! ? » und nach « nie umbrechen (nur im sichtbaren Text, nicht in Tags und Skripten)
const frSpace = (html, l) => l !== 'fr' ? html : html.split(/(<script[\s\S]*?<\/script>|<[^>]*>)/)
  .map((x, i) => i % 2 ? x : x.replace(/ (?=[:;!?»])/g, '\u00a0').replace(/« /g, '«\u00a0')).join('');
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const plainJson = o => JSON.stringify(o).replace(/</g, '\\u003c');

function fmtDate(key, l, opts) {
  const [y, m, d] = key.split('-').map(Number);
  let s = new Intl.DateTimeFormat(T[l].locale, { timeZone: 'UTC', ...opts }).format(new Date(Date.UTC(y, m - 1, d, 12)));
  if (d === 1 && opts.day && l === 'fr') s = s.replace(/(^|\s)1 /, '$11er ');
  if (d === 1 && opts.day && l === 'it') s = s.replace(/(^|\s)1 /, '$11º ');
  return s;
}
const dateShort = (key, l) => fmtDate(key, l, { day: 'numeric', month: 'long', year: 'numeric' });
const dateLong = (key, l) => cap(fmtDate(key, l, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }));
const dateNoYear = (key, l) => cap(fmtDate(key, l, { weekday: 'long', day: 'numeric', month: 'long' }));
const monthYear = (key, l) => cap(fmtDate(key, l, { month: 'long', year: 'numeric' }));

const topicName = (t, l) => NF.TOPICS[t][l];
const MODE_NAME = Object.fromEntries(NF.MODES.map(m => [m.id, m.name]));

/* ------------------------------------------------------------ Rahmen jeder Seite */
function shell(o) {
  const l = o.l, t = T[l], canon = SITE + o.path;
  const alts = o.alts ? LANGS.map(x => `<link rel="alternate" hreflang="${x}" href="${SITE}${o.alts[x]}">`) : [];
  const crumbs = [['CIPHRO', P.game(l)], ...o.crumbs];
  const ld = [{
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: crumbs.map(([name, p], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + p }))
  }, ...(o.ld || [])];
  const nav = t.nav, hl = l === 'de' ? '' : ' hreflang="de"';
  const langs = o.alts ? `<nav class="langs" aria-label="${esc(t.langsLabel)}">${LANGS.map(x => x === l ? `<strong lang="${x}">${T[x].name}</strong>` : `<a href="${o.alts[x]}" hreflang="${x}" lang="${x}">${T[x].name}</a>`).join('')}</nav>` : '';
  return `<!DOCTYPE html>
<html lang="${l}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<!-- Erzeugt von _dev/tools/seiten.js aus fakten.js, hier nicht von Hand ändern. -->
<title>${esc(o.title)}</title>
<meta name="description" content="${esc(o.desc)}">
<link rel="canonical" href="${canon}">
${alts.join('\n')}${alts.length ? '\n' : ''}<meta property="og:site_name" content="CIPHRO">
<meta property="og:title" content="${esc(o.title)}">
<meta property="og:description" content="${esc(o.desc)}">
<meta property="og:locale" content="${t.ogLocale}">
<meta property="og:type" content="website">
<meta property="og:url" content="${canon}">
<meta property="og:image" content="${SITE}/${t.og}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#f2f4f7" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#111715" media="(prefers-color-scheme: dark)">
<link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png">
<link rel="apple-touch-icon" href="/icon.png">
<script>try { var t = (JSON.parse(localStorage.getItem('numfact.v2') || '{}') || {}).theme; if (t === 'light' || t === 'dark') document.documentElement.setAttribute('data-theme', t); } catch (e) {}</script>
<link rel="stylesheet" href="${CSS}">
${ld.map(x => `<script type="application/ld+json">${plainJson(x)}</script>`).join('\n')}
</head>
<body>
<header class="top">
  <a class="brand" href="${P.game(l)}" aria-label="${esc(t.brandLabel)}"><span>CIPH</span>RO</a>
  <a class="btn" href="${P.game(l)}">${esc(t.play)}</a>
</header>
<main>
<nav class="crumbs" aria-label="${esc(t.crumbsLabel)}"><ol>${crumbs.map(([name, p], i) => i === crumbs.length - 1 ? `<li aria-current="page">${esc(name)}</li>` : `<li><a href="${p}">${esc(name)}</a></li>`).join('')}</ol></nav>
${frSpace(o.body, l)}
</main>
<footer class="foot">
<div class="grid"><a href="${P.books()}"${hl}>${esc(nav.books)}</a><a href="${P.facts(l)}">${esc(nav.facts)}</a><a href="${P.days(l)}">${esc(nav.solutions)}</a><a href="${P.tool(l)}">${esc(nav.tool)}</a>` +
    `<a href="${LINKS.instagram}" rel="noopener">Instagram</a><a href="${LINKS.tiktok}" rel="noopener">TikTok</a><a href="/impressum.html${t.legalHash}">${esc(nav.imprint)}</a><a href="/datenschutz.html${t.legalHash}">${esc(nav.privacy)}</a></div>${langs ? '\n' + langs : ''}
</footer>
${o.script || ''}</body>
</html>
`;
}

function sources(src, l) {
  if (!src.length) return '';
  const t = T[l];
  return `${src.length > 1 ? t.sources : t.source}: ` + src.map(q => `<a href="${esc(q.url)}" rel="noopener">${esc(q.name)}</a>`).join(', ');
}

/* ------------------------------------------------------------ Ein Tag */
function dayPage(l, n, ctx) {
  const t = T[l], key = NF.keyOfNumber(n), day = NF.buildDay(key, l);
  const modes = NF.MODES.map(m => m.id);
  const topics = [...new Set(modes.map(m => day.puzzles[m].fact.topic))].map(x => topicName(x, l));
  const sections = modes.map(m => {
    const p = day.puzzles[m], f = p.fact, easy = m === 'easy';
    // Easy: eine Zahl pro Kästchen. Sonst Ziffern ohne Trennung, darunter ein Strich pro Buchstabe (wie im Buch)
    const words = p.words.map(w => easy
      ? `<li class="cw e"><span class="d">${w.codes.map(c => `<b>${c}</b>`).join(' ')}</span></li>`
      : `<li class="cw"><span class="d run">${w.codes.join('')}</span><span class="n" aria-hidden="true">${'<i></i>'.repeat(w.codes.length)}</span><span class="sr"> (${esc(t.letters(w.codes.length))})</span></li>`).join('\n    ');
    return `<section class="puzzle" id="${m}">
  <h2><span class="level">${MODE_NAME[m]}</span> <a class="tag" href="${P.topic(l, f.topic)}">${esc(topicName(f.topic, l))}</a></h2>
  <p class="rule">${txt(t.levels[m])}</p>
  <ul class="code">
    ${words}
  </ul>
  <details>
    <summary>${esc(t.show)}</summary>
    <p class="fact"><span>${esc(f.t)}</span></p>
    <p>${esc(f.m)}</p>${m === 'impossible' ? `\n    <p class="small">${txt(t.shift(day.shift))}</p>` : ''}
    <p class="src">${sources(f.src, l)}</p>
  </details>
  <p class="play"><a href="${esc(P.play(l, n, m))}">${esc(t.playLevel)}</a></p>
</section>`;
  }).join('\n');
  const i = ctx.days.indexOf(n), prev = ctx.days[i - 1], next = ctx.days[i + 1];
  const pager = `<nav class="pager">${prev ? `<a href="${P.day(l, prev)}" rel="prev">${esc(t.prev(prev))}</a>` : '<span></span>'}` +
    (next ? `<a href="${P.day(l, next)}" rel="next">${esc(t.next(next))}</a>` : `<a href="${P.game(l)}">${esc(t.newest)}</a>`) +
    `<a href="${P.days(l)}">${esc(t.nav.days)}</a></nav>`;
  const body = `<p class="eyebrow">${esc(dateLong(key, l))}</p>
<h1>CIPHRO #${n}</h1>
<p class="lead">${esc(t.dayLead)}</p>
<div class="cta-row"><a class="btn ghost" href="${esc(P.play(l, n, 'easy'))}">${esc(t.playDay(n))}</a></div>
${sections}
${pager}`;
  return shell({
    l, path: P.day(l, n), title: t.dayTitle(n, dateShort(key, l)), desc: t.dayDesc(n, topics),
    alts: Object.fromEntries(LANGS.map(x => [x, P.day(x, n)])),
    crumbs: [[t.nav.days, P.days(l)], [t.dayCrumb(n), P.day(l, n)]], body
  });
}

/* ------------------------------------------------------------ Alle Tage */
function daysPage(l, ctx) {
  const t = T[l];
  let html = '', month = '';
  for (const n of [...ctx.days].reverse()) {
    const key = NF.keyOfNumber(n), day = NF.buildDay(key, l);
    if (key.slice(0, 7) !== month) {
      if (month) html += '</ul>\n';
      month = key.slice(0, 7);
      html += `<h2>${esc(monthYear(key, l))}</h2>\n<ul class="days">\n`;
    }
    const topics = NF.MODES.map(m => topicName(day.puzzles[m.id].fact.topic, l));
    html += `<li><a href="${P.day(l, n)}">#${n}</a> <span class="when">${esc(dateNoYear(key, l))}</span> <span class="topics">${topics.map(x => `<span>${esc(x)}</span>`).join(', ')}</span></li>\n`;
  }
  if (month) html += '</ul>';
  const body = `<h1>${esc(t.daysH1)}</h1>
<p class="lead">${esc(t.daysLead)}</p>
<div class="cta-row two"><a class="btn" href="${P.game(l)}">${esc(t.nav.today)}</a><a class="btn ghost" href="${P.facts(l)}">${esc(t.daysFacts)}</a></div>
${html}`;
  return shell({ l, path: P.days(l), title: t.daysTitle, desc: t.daysDesc, alts: Object.fromEntries(LANGS.map(x => [x, P.days(x)])), crumbs: [[t.nav.days, P.days(l)]], body });
}

/* ------------------------------------------------------------ Fakten */
// Alle aufgedeckten Fakten einer Sprache, neueste zuerst
function factsOf(l, ctx) {
  const out = [];
  for (const n of [...ctx.days].reverse()) {
    const day = NF.buildDay(NF.keyOfNumber(n), l);
    for (const m of NF.MODES) out.push({ n, mode: m.id, f: day.puzzles[m.id].fact });
  }
  return out;
}

function factItem(l, x) {
  const t = T[l];
  return `<li id="${esc(x.f.id)}">
  <p class="fact"><span>${esc(x.f.t)}</span></p>
  <p>${esc(x.f.m)}</p>
  <p class="src">${sources(x.f.src, l)}${x.f.src.length ? ' · ' : ''}<a href="${P.day(l, x.n)}#${x.mode}">${esc(t.fromDay(x.n, MODE_NAME[x.mode]))}</a></p>
</li>`;
}

function topicsUsed(all) { return Object.keys(NF.TOPICS).filter(k => all.some(x => x.f.topic === k)); }

function factsPage(l, ctx) {
  const t = T[l], all = factsOf(l, ctx), newest = ctx.days[ctx.days.length - 1];
  const cards = topicsUsed(all).map(k => {
    const mine = all.filter(x => x.f.topic === k);
    return `<li><a href="${P.topic(l, k)}">${esc(topicName(k, l))}</a><span class="count">${esc(t.count(mine.length))}</span><p class="teaser">${esc(mine[0].f.t)}</p></li>`;
  }).join('\n');
  const latest = all.filter(x => x.n === newest).map(x => factItem(l, x)).join('\n');
  const body = `<h1>${esc(t.factsH1)}</h1>
<p class="lead">${esc(t.factsLead)}</p>
<h2>${esc(t.byTopic)}</h2>
<ul class="topics-list">
${cards}
</ul>
<div class="cta-row"><a class="btn ghost" href="${P.days(l)}">${esc(t.byDay)}</a></div>
<h2>${esc(t.latest(newest))}</h2>
<ul class="facts">
${latest}
</ul>`;
  return shell({ l, path: P.facts(l), title: t.factsTitle, desc: t.factsDesc(all.length), alts: Object.fromEntries(LANGS.map(x => [x, P.facts(x)])), crumbs: [[t.nav.facts, P.facts(l)]], body });
}

function topicPage(l, k, ctx) {
  const t = T[l], all = factsOf(l, ctx), mine = all.filter(x => x.f.topic === k), head = TOPIC[k].head[l];
  const others = topicsUsed(all).filter(x => x !== k).map(x => `<a href="${P.topic(l, x)}">${esc(topicName(x, l))}</a>`).join(' · ');
  const body = `<p class="eyebrow">${esc(t.count(mine.length))}</p>
<h1>${esc(head)}</h1>
<p class="lead">${esc(t.topicLead)}</p>
<ul class="facts">
${mine.map(x => factItem(l, x)).join('\n')}
</ul>
<h2>${esc(t.otherTopics)}</h2>
<p>${others}</p>`;
  return shell({
    l, path: P.topic(l, k), title: t.topicTitle(head), desc: t.topicDesc(head, mine.length),
    alts: Object.fromEntries(LANGS.map(x => [x, P.topic(x, k)])),
    crumbs: [[t.nav.facts, P.facts(l)], [topicName(k, l), P.topic(l, k)]], body
  });
}

/* ------------------------------------------------------------ Übersetzer */
function toolPage(l) {
  const t = T[l], u = t.tool;
  const az = NF.ALPHABET.map((c, i) => `<li><b>${c}</b><span>${i + 1}</span><span class="m">${26 - i}</span></li>`).join('');
  const clientTx = { inNum: u.inNum, inTxt: u.inTxt, hintNum: u.hintNum, hintTxt: u.hintTxt, copy: u.copy, copied: u.copied, readings: u.readings, more: u.more('{n}'), tooMany: u.tooMany };
  for (const k of Object.keys(clientTx)) clientTx[k] = frSpace(clientTx[k], l);
  const shiftOpts = Array.from({ length: 26 }, (_, i) => `<option value="${i}">${i}</option>`).join('');
  const body = `<h1>${esc(u.h1)}</h1>
<p class="lead">${txt(u.lead)}</p>
<form class="tool" id="ub" autocomplete="off">
<noscript><p>${esc(u.noJs)}</p></noscript>
<div id="ub-werkzeuge" hidden>
  <div class="seg" role="radiogroup" aria-label="${esc(u.dirLabel)}">
    <label><input type="radio" name="dir" value="num" checked><span>${esc(u.dirNum.replace(' →', '\u00a0→'))}</span></label>
    <label><input type="radio" name="dir" value="txt"><span>${esc(u.dirTxt.replace(' →', '\u00a0→'))}</span></label>
  </div>
  <label class="lbl" id="ub-label" for="ub-ein">${esc(u.inNum)}</label>
  <textarea id="ub-ein" rows="1" spellcheck="false" autocapitalize="characters">${esc(u.example)}</textarea>
  <p class="hint" id="ub-hinweis">${esc(u.hintNum)}</p>
  <p class="lbl">${esc(u.out)}</p>
  <output class="out" id="ub-aus" for="ub-ein" aria-live="polite"></output>
  <button class="btn ghost" type="button" id="ub-kopieren">${esc(u.copy)}</button>
  <div class="readings" id="ub-lesarten" aria-live="polite"></div>
  <details class="opts">
    <summary>${esc(u.opts)}</summary>
    <fieldset><legend>${esc(u.alpha)}</legend>
      <div class="seg">
        <label><input type="radio" name="alpha" value="n" checked><span>${txt(u.alphaN)}</span></label>
        <label><input type="radio" name="alpha" value="m"><span>${txt(u.alphaM)}</span></label>
      </div>
    </fieldset>
    <fieldset><legend><label for="ub-verschiebung">${esc(u.shift)}</label></legend>
      <select id="ub-verschiebung" name="shift">${shiftOpts}</select>
      <p class="hint">${txt(u.shiftHelp)}</p>
    </fieldset>
    <fieldset id="ub-trennung" hidden><legend><label for="ub-sep">${esc(u.sep)}</label></legend>
      <select id="ub-sep" name="sep"><option value="dash">8-1-12-12-15</option><option value="space">8 1 12 12 15</option><option value="comma">8, 1, 12, 12, 15</option><option value="none">81121215 · ${esc(u.sepNone)}</option></select>
    </fieldset>
  </details>
</div>
</form>
<h2>${esc(u.tableH2)}</h2>
<ol class="az" aria-label="${esc(u.tableH2)}">${az}</ol>
<p class="legend">${esc(u.legend)}</p>
<h2>${esc(u.howH2)}</h2>
${u.how.map(p => `<p>${txt(p)}</p>`).join('\n')}
<section class="faq">
<h2>${esc(u.faqH2)}</h2>
${u.faq.map(([q, a]) => `<h3>${esc(q)}</h3>\n<p>${txt(a)}</p>`).join('\n')}
</section>
<h2>${esc(u.ctaH2)}</h2>
<p>${esc(u.cta)}</p>
<div class="cta-row"><a class="btn" href="${P.game(l)}">${esc(u.ctaBtn)}</a></div>`;
  const script = `<script type="application/json" id="ub-tx">${plainJson(clientTx)}</script>\n<script>\n${fs.readFileSync(path.join(__dirname, 'uebersetzer.js'), 'utf8').trim()}\n</script>\n`;
  return shell({ l, path: P.tool(l), title: u.title, desc: u.desc, alts: Object.fromEntries(LANGS.map(x => [x, P.tool(x)])), crumbs: [[t.nav.tool, P.tool(l)]], body, script });
}

/* ------------------------------------------------------------ Bücher (nur Deutsch) */
function booksPage() {
  const l = 'de', t = T[l], B = BOOK_PAGE;
  const cards = B.list.map((b, i) => `<article class="book" id="${b.id}">
  <img src="/${b.img}" width="${b.imgW}" height="${b.imgH}" alt="${esc(b.alt)}"${i ? ' loading="lazy"' : ''}>
  <p class="badge">${esc(b.badge)}</p>
  <h2>${esc(b.name)}</h2>
  <p class="sub">${esc(b.sub)}</p>
  <div>${b.text.map(p => `<p>${txt(p)}</p>`).join('\n    ')}</div>
  <ul>${b.facts.map(([k, v]) => `<li><span>${esc(k)}:</span> ${esc(v)}</li>`).join('')}</ul>
  ${b.url ? `<a class="btn" href="${esc(b.url)}" rel="noopener">${esc(b.button)}</a>` : `<span class="btn off">${esc(b.button)}</span>`}
</article>`).join('\n');
  const ld = B.list.filter(b => b.url).map(b => ({
    '@context': 'https://schema.org', '@type': 'Book', name: b.fullName || b.name, inLanguage: 'de',
    author: b.authors.map(name => ({ '@type': 'Person', name })), bookFormat: 'https://schema.org/Paperback',
    numberOfPages: b.pages, image: `${SITE}/${b.img}`, url: b.url
  }));
  const body = `<h1>${esc(B.h1)}</h1>
<p class="lead">${esc(B.lead)}</p>
<div class="books">
${cards}
</div>
<h2>${esc(B.onlineH2)}</h2>
<p>${esc(B.online)}</p>
<div class="cta-row"><a class="btn" href="${P.game(l)}">${esc(t.tool.ctaBtn)}</a></div>`;
  return shell({ l, path: P.books(), title: B.title, desc: B.desc, alts: null, crumbs: [[t.books, P.books()]], body, ld });
}

/* ------------------------------------------------------------ Sitemap */
function sitemap(pages) {
  const root = l => l ? `${SITE}/${l}/` : `${SITE}/`;
  const rootAlts = [...LANGS.map(x => [x, root(x)]), ['x-default', root(null)]];
  const entry = (loc, alts) => `  <url>\n    <loc>${loc}</loc>\n` + (alts || []).map(([h, u]) => `    <xhtml:link rel="alternate" hreflang="${h}" href="${u}"/>\n`).join('') + '  </url>';
  const rows = [null, ...LANGS].map(l => entry(root(l), rootAlts));
  for (const pg of pages) rows.push(entry(SITE + pg.path, pg.alts && LANGS.map(x => [x, SITE + pg.alts[x]])));
  return '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' +
    rows.join('\n') + '\n</urlset>\n';
}

/* ------------------------------------------------------------ Alles zusammen */
function outputs(upTo) {
  const ctx = { days: published(upTo) };
  if (!ctx.days.length) throw new Error('Noch kein Tag vorbei, nichts zu erzeugen');
  const out = {}, pages = [];
  const add = (p, html, alts) => { out[fileOf(p)] = html; pages.push({ path: p, alts }); };
  const all = f => Object.fromEntries(LANGS.map(x => [x, f(x)]));
  for (const l of LANGS) {
    add(P.days(l), daysPage(l, ctx), all(P.days));
    add(P.facts(l), factsPage(l, ctx), all(P.facts));
    for (const k of topicsUsed(factsOf(l, ctx))) add(P.topic(l, k), topicPage(l, k, ctx), all(x => P.topic(x, k)));
    add(P.tool(l), toolPage(l), all(P.tool));
    for (const n of ctx.days) add(P.day(l, n), dayPage(l, n, ctx), all(x => P.day(x, n)));
  }
  add(P.books(), booksPage(), null);
  out['sitemap.xml'] = sitemap(pages);
  return out;
}

// Ordner, die nur dieses Werkzeug füllt (zum Aufräumen und Prüfen)
const GENERATED_DIRS = [...LANGS.flatMap(l => [P.days(l), P.facts(l), P.tool(l)]), P.books()].map(p => p.replace(/^\/|\/$/g, ''));
function filesOnDisk() {
  const found = [];
  const walk = rel => {
    const abs = path.join(ROOT, rel);
    if (!fs.existsSync(abs)) return;
    for (const e of fs.readdirSync(abs, { withFileTypes: true })) {
      const r = rel + '/' + e.name;
      if (e.isDirectory()) walk(r); else found.push(r);
    }
  };
  GENERATED_DIRS.forEach(walk);
  return found;
}
// Neuester Tag, der schon eine Seite hat (für --pruefen: keine neuen Tage hinzufügen)
function newestOnDisk() {
  let max = 0;
  for (const l of LANGS) {
    const dir = path.join(ROOT, l, SLUG[l].days);
    if (!fs.existsSync(dir)) continue;
    for (const e of fs.readdirSync(dir)) if (/^\d+$/.test(e) && fs.existsSync(path.join(dir, e, 'index.html'))) max = Math.max(max, +e);
  }
  return max;
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const check = args.includes('--pruefen');
  const bis = args.includes('--bis') ? +args[args.indexOf('--bis') + 1] : null;
  const urlFile = args.includes('--urls') ? args[args.indexOf('--urls') + 1] : null;
  const over = lastOverNumber();
  const upTo = bis || (check ? (newestOnDisk() || over) : over);
  if (upTo > over) { console.error(`Rätsel #${upTo} ist noch nicht überall vorbei (zuletzt vorbei: #${over}). Keine Seiten für laufende Tage.`); process.exit(1); }
  const want = outputs(upTo);
  const changed = [], removed = [];
  for (const [file, content] of Object.entries(want)) {
    const p = path.join(ROOT, file);
    const old = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null;
    if (old === content) continue;
    changed.push(file);
    if (!check) { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, content); }
  }
  for (const f of filesOnDisk()) {
    if (want[f]) continue;
    removed.push(f);
    if (!check) fs.unlinkSync(path.join(ROOT, f));
  }
  if (check) {
    if (changed.length || removed.length) {
      console.error('Veraltet: ' + [...changed, ...removed.map(f => f + ' (gehört weg)')].join(', ') + '\nIm Ordner _dev ausführen: node tools/seiten.js');
      process.exit(1);
    }
    console.log(`Alles aktuell (bis Rätsel #${upTo}).`);
  } else {
    console.log(changed.length || removed.length ? `Bis Rätsel #${upTo}: ${changed.length} Dateien neu oder geändert${removed.length ? `, ${removed.length} entfernt` : ''}.` : `Alles aktuell (bis Rätsel #${upTo}).`);
    if (urlFile) fs.writeFileSync(urlFile, changed.filter(f => f.endsWith('index.html')).map(urlOf).join('\n') + (changed.length ? '\n' : ''));
  }
}

module.exports = { outputs, lastOverNumber, newestOnDisk, filesOnDisk, published, P, SITE, LANGS, urlOf, GENERATED_DIRS };
