/* Tests für die erzeugten Seiten: Archiv (alle Rätsel, ein Tag), Fakten nach Themen, Übersetzer, Bücher, Sitemap.
   Erzeugt von tools/seiten.js. Schlägt hier etwas mit „veraltet“ fehl: im Ordner _dev „node tools/seiten.js“ ausführen. */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const S = require('../tools/seiten.js');
const X = require('../tools/seiten-texte.js');
const { NF, setup, issueNumber } = require('./browser');
const { schief } = require('./symmetrie');

const ROOT = path.join(__dirname, '..', '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const exists = f => fs.existsSync(path.join(ROOT, f));
const L = S.LANGS;
const NEWEST = S.newestOnDisk();
const GEN = S.outputs(NEWEST);
const HTML = Object.keys(GEN).filter(f => f.endsWith('.html'));

test('Erzeugte Seiten sind aktuell, und keine verrät ein Rätsel, das irgendwo noch läuft', () => {
  assert.ok(NEWEST >= 1, 'Es gibt noch keine Tagesseite');
  // Kein Spoiler: höchstens bis zum letzten Tag, der überall auf der Welt vorbei ist (auch in UTC−12)
  assert.ok(NEWEST <= S.lastOverNumber(new Date()), `Rätsel #${NEWEST} läuft noch irgendwo, die Seite darf es noch nicht geben`);
  assert.equal(S.lastOverNumber(new Date('2026-12-14T11:59:00Z')), 53, 'Um 11:59 UTC ist der 13.12. (#54) in UTC−12 noch nicht vorbei');
  assert.equal(S.lastOverNumber(new Date('2026-12-14T12:00:00Z')), 54);
  // Aktuell und vollständig
  for (const [f, c] of Object.entries(GEN)) assert.equal(read(f), c, `${f} veraltet: im Ordner _dev „node tools/seiten.js“ ausführen`);
  for (const f of S.filesOnDisk()) assert.ok(GEN[f], `${f} gehört nicht (mehr) dazu: im Ordner _dev „node tools/seiten.js“ ausführen`);
  // Jeder vorbeigegangene Tag hat eine Seite in jeder Sprache, Wiederholungstage keine
  for (const n of S.published(NEWEST)) for (const l of L) assert.ok(GEN[`${l}/${X.SLUG[l].days}/${n}/index.html`], `#${n} ${l}`);
  for (const l of L) assert.ok(!exists(`${l}/${X.SLUG[l].days}/${NEWEST + 1}/index.html`));
});

test('Jede Seite: Titel, Beschreibung, canonical, Sprachfassungen, Brotkrümel, nur eigene Dateien, alle Links führen wohin', () => {
  const titles = new Set();
  for (const f of HTML) {
    const s = GEN[f], head = s.slice(0, s.indexOf('</head>'));
    const url = S.urlOf(f), l = f.slice(0, 2);
    assert.match(s, new RegExp(`^<!DOCTYPE html>\\n<html lang="${l}">`), f);
    assert.doesNotMatch(head, /name="robots"/, f + ' darf nicht noindex sein');
    const title = head.match(/<title>([^<]+)<\/title>/)[1].replace(/&amp;/g, '&');
    const desc = head.match(/<meta name="description" content="([^"]+)">/)[1];
    assert.ok(title.length >= 25 && title.length <= 75 && title.includes('CIPHRO'), `${f} Titel (${title.length}): ${title}`);
    assert.ok(desc.length >= 90 && desc.length <= 170, `${f} Beschreibung ${desc.length} Zeichen: ${desc}`);
    assert.ok(!titles.has(title), f + ' Titel doppelt: ' + title);
    titles.add(title);
    assert.deepEqual([...head.matchAll(/<link rel="canonical" href="([^"]+)">/g)].map(m => m[1]), [url], f);
    // Sprachfassungen: alle vier, jede zeigt auf eine erzeugte Seite, die auf diese zurückzeigt
    const alts = [...head.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)].map(m => [m[1], m[2]]);
    if (f.startsWith(X.BOOKS)) assert.equal(alts.length, 0, f);
    else {
      assert.deepEqual(alts.map(a => a[0]), L, f);
      assert.equal(alts.find(a => a[0] === l)[1], url, f);
      for (const [, u] of alts) {
        const g = u.replace('https://ciphro.eu/', '') + 'index.html';
        assert.ok(GEN[g], `${f} → ${u}`);
        assert.ok(GEN[g].includes(`hreflang="${l}" href="${url}"`), `${g} zeigt nicht zurück auf ${url}`);
      }
    }
    // Strukturierte Daten lesbar, Brotkrümel endet bei der Seite selbst
    const ld = [...s.matchAll(/<script type="application\/ld\+json">([^<]+)<\/script>/g)].map(m => JSON.parse(m[1]));
    const bc = ld.find(x => x['@type'] === 'BreadcrumbList');
    assert.ok(bc, f);
    assert.equal(bc.itemListElement[0].item, `https://ciphro.eu/${l}/`);
    assert.equal(bc.itemListElement.at(-1).item, url, f);
    bc.itemListElement.forEach((it, i) => assert.equal(it.position, i + 1));
    // Nichts von fremden Servern (Links zu Quellen und Kanälen sind erlaubt, sie laden nichts)
    const ext = [...s.matchAll(/(?:<script[^>]+src|<link[^>]+href|<img[^>]+src|url\()\s*=?\s*["']?(https?:)?\/\/[^"')\s]*/gi)].map(m => m[0])
      .filter(x => !/rel="(canonical|alternate)"[^>]*href="https:\/\/ciphro\.eu\//.test(x));
    assert.deepEqual(ext, [], f);
    // Interne Links und Dateien gibt es wirklich
    for (const [, u] of s.matchAll(/(?:href|src)="(\/[^"]*)"/g)) {
      const p = u.replace(/[?#].*$/, '').replace(/^\//, '');
      const target = p === '' || p.endsWith('/') ? p + 'index.html' : p;
      assert.ok(GEN[target] || exists(target), `${f}: Link ${u} führt ins Leere`);
    }
  }
  assert.ok(exists('inhalt.css'));
});

test('Tagesseite: vier Codes wie im Spiel, Lösung zugeklappt mit Erklärung und Quelle, Links ins Spiel', () => {
  for (const l of L) for (const n of [1, 8, 19, NEWEST]) {
    const f = `${l}/${X.SLUG[l].days}/${n}/index.html`, s = GEN[f].replace(/\u00a0/g, ' '), day = NF.buildDay(NF.keyOfNumber(n), l);
    assert.ok(s, f);
    for (const m of NF.MODES.map(x => x.id)) {
      const p = day.puzzles[m];
      const sec = s.match(new RegExp(`<section class="puzzle" id="${m}">([\\s\\S]*?)</section>`))[1];
      const codes = [...sec.matchAll(/<span class="d(?: run)?">([^]*?)<\/span>/g)].map(x => x[1].replace(/<\/?b>/g, '').trim());
      assert.deepEqual(codes, Array.from(p.words, w => m === 'easy' ? w.codes.join(' ') : w.codes.join('')), `${f} ${m}`);
      // Lösung erst im aufklappbaren Teil, nicht davor
      const [before, inside] = sec.split('<details>');
      const esc = x => x.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
      assert.ok(inside.includes(esc(p.fact.t)) && !before.includes(esc(p.fact.t)), `${f} ${m} Lösung`);
      assert.ok(inside.includes(esc(p.fact.m)), `${f} ${m} Erklärung`);
      for (const q of p.fact.src) assert.ok(inside.includes(`href="${esc(q.url)}"`), `${f} ${m} Quelle`);
      if (m === 'impossible') assert.ok(inside.includes(`${day.shift + 1}`), 'Verschiebung genannt');
      assert.ok(sec.includes(`href="/${l}/?n=${n}&amp;m=${m}"`), `${f} ${m} Spiel-Link`);
      assert.ok(sec.includes(`href="/${l}/${X.SLUG[l].facts}/${X.TOPIC[p.fact.topic].slug[l]}/"`), `${f} ${m} Thema`);
    }
  }
  // Französisch: Satzzeichen rutschen nie allein in die nächste Zeile
  for (const f of HTML.filter(x => x.startsWith('fr/'))) assert.doesNotMatch(GEN[f].slice(GEN[f].indexOf('<main>'), GEN[f].indexOf('</main>')).replace(/<[^>]*>/g, ''), / [:;!?»]/, f);
  // Datum in der Sprache der Seite
  assert.match(GEN['de/raetsel/1/index.html'], /Mittwoch, 21\. Oktober 2026/);
  assert.match(GEN['en/puzzles/1/index.html'], /Wednesday,? 21 October 2026/);
  assert.match(GEN['fr/enigmes/12/index.html'], /<title>CIPHRO #12 du 1er novembre 2026 : solutions et faits<\/title>/);
  assert.match(GEN['it/enigmi/12/index.html'], /<title>CIPHRO #12 del 1º novembre 2026: soluzioni e curiosità<\/title>/);
});

test('Fakten nach Themen: jeder veröffentlichte Fakt genau einmal, mit Quelle und Link zum Tag', () => {
  for (const l of L) {
    const all = S.published(NEWEST).flatMap(n => NF.MODES.map(m => NF.buildDay(NF.keyOfNumber(n), l).puzzles[m.id].fact));
    const pages = Object.keys(X.TOPIC).map(k => GEN[`${l}/${X.SLUG[l].facts}/${X.TOPIC[k].slug[l]}/index.html`] || '');
    for (const f of all) {
      const hits = pages.filter(p => p.includes(`<li id="${f.id}">`));
      assert.equal(hits.length, 1, `${l} ${f.id}`);
      assert.ok(pages[Object.keys(X.TOPIC).indexOf(f.topic)].includes(`<li id="${f.id}">`), `${l} ${f.id} im richtigen Thema`);
    }
    const hub = GEN[`${l}/${X.SLUG[l].facts}/index.html`];
    assert.ok(hub.includes(String(all.length)), `${l} Anzahl im Fakten-Archiv`);
    // Neue Fakten (heute und später) stehen nirgends
    const future = NF.buildDay(NF.keyOfNumber(NEWEST + 1), l);
    for (const m of NF.MODES) if (!future.repeatOf) assert.ok(!pages.some(p => p.includes(`<li id="${future.puzzles[m.id].fact.id}">`)), `${l} Fakt von #${NEWEST + 1} schon sichtbar`);
  }
});

test('Sitemap: Spielseiten, alle erzeugten Seiten, jede einmal, mit Sprachfassungen', () => {
  const sm = read('sitemap.xml');
  const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  assert.deepEqual(locs.slice(0, 5), ['https://ciphro.eu/', ...L.map(l => `https://ciphro.eu/${l}/`)]);
  assert.deepEqual(locs.slice(5).sort(), HTML.map(S.urlOf).sort());
  assert.equal(new Set(locs).size, locs.length);
  // Spielseiten mit fünf Sprachfassungen (inkl. x-default), Inhaltsseiten mit vier, Bücher ohne
  assert.equal((sm.match(/<xhtml:link rel="alternate"/g) || []).length, 5 * 5 + (HTML.length - 1) * 4);
});

test('Spiel und Seiten passen zusammen: Ordnernamen, Links im Spiel ohne JavaScript, Bücher', () => {
  const idx = read('index.html');
  const pages = idx.match(/const PAGES = (\{[\s\S]*?\n\});/)[1];
  for (const l of L) {
    assert.ok(pages.includes(`facts: ['${l}/${X.SLUG[l].facts}/'`), `PAGES.${l}.facts passt nicht zu seiten-texte.js`);
    assert.ok(pages.includes(`tool: ['${l}/${X.SLUG[l].tool}/'`), `PAGES.${l}.tool passt nicht zu seiten-texte.js`);
    assert.ok(pages.includes(`days: ['${l}/${X.SLUG[l].days}/', '${X.T[l].nav.solutions}'`), `PAGES.${l}.days passt nicht zu seiten-texte.js`);
    // Text ohne JavaScript verlinkt Archiv, Fakten, Übersetzer, Bücher
    const nojs = read(`${l}/index.html`).match(/<div class="nojs" id="nojs">([\s\S]*?)<\/div>/)[1];
    for (const k of ['days', 'facts', 'tool']) assert.ok(nojs.includes(`href="https://ciphro.eu/${l}/${X.SLUG[l][k]}/"`), `${l} nojs ${k}`);
    assert.ok(nojs.includes(`href="https://ciphro.eu/${X.BOOKS}/"`), `${l} nojs Bücher`);
  }
  assert.ok(pages.includes(`books: '${X.BOOKS}/'`));
  // Bücherseite: Buch-Daten wie auf Amazon, Bilder vorhanden, Link zu Amazon
  const b = GEN[`${X.BOOKS}/index.html`];
  const ld = [...b.matchAll(/<script type="application\/ld\+json">([^<]+)<\/script>/g)].map(m => JSON.parse(m[1])).find(x => x['@type'] === 'Book');
  assert.deepEqual([ld.name.startsWith('CIPHRO Adventskalender'), ld.author.map(a => a.name), ld.numberOfPages, ld.inLanguage, ld.url], [true, ['Ervin Curic', 'Lukas Greil'], 51, 'de', 'https://amzn.eu/d/0ij969YA']);
  assert.ok(b.includes('href="https://amzn.eu/d/0ij969YA"'));
  for (const x of X.BOOK_PAGE.list) assert.ok(exists(x.img) && fs.statSync(path.join(ROOT, x.img)).size < 120000, x.img);
});

/* ------------------------------------------------------------ Im Browser */
let env;
test.before(async () => { env = await setup(); });
test.after(async () => { await env.close(); });

async function plain(opt = {}) {
  const ctx = await env.browser.newContext({ viewport: { width: opt.width || 390, height: 800 }, colorScheme: opt.scheme || 'light', serviceWorkers: 'block', locale: 'de-AT',
    permissions: opt.clipboard ? ['clipboard-read', 'clipboard-write'] : [] });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', e => page.errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') page.errors.push('console: ' + m.text()); });
  await page.goto(env.srv.url + opt.url.replace(/^\//, ''));
  return page;
}

test('Tagesseite im Browser: passt aufs kleine Handy, Lösung klappt auf, „Im Spiel lösen“ öffnet genau dieses Rätsel', async () => {
  for (const [width, scheme] of [[214, 'light'], [320, 'dark'], [1024, 'light']]) {
    const page = await plain({ url: `/de/raetsel/${NEWEST}/`, width, scheme });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}px: nichts ragt seitlich hinaus`);
    assert.equal(await page.isVisible('#hard .fact'), false);
    await page.click('#hard summary');
    assert.equal(await page.isVisible('#hard .fact'), true);
    if (scheme === 'dark') assert.notEqual(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(242, 244, 247)');
    assert.deepEqual(page.errors, []);
    if (width === 1024) {
      await page.click('#mirror .play a');
      await page.waitForFunction(() => document.querySelector('#issue') && document.querySelector('#issue').textContent);
      assert.equal(await issueNumber(page), NEWEST);
    }
    await page.context().close();
  }
});

test('Übersetzer: Zahlen ↔ Buchstaben, Lesarten ohne Trennung, Spiegel, Verschiebung, Umlaute, Kopieren', async () => {
  const page = await plain({ url: '/de/zahlen-in-buchstaben/', clipboard: true });
  const out = () => page.textContent('#ub-aus');
  assert.equal(await out(), 'CIPHRO');
  await page.fill('#ub-ein', '8-21-14-4 8-1-21-19');
  assert.equal(await out(), 'HUND HAUS');
  await page.fill('#ub-ein', '8, 21, 14, 4 / 11');
  assert.equal(await out(), 'HUND K');
  // Ohne Trennung (wie bei Hard): alle Lesarten
  await page.fill('#ub-ein', '821144');
  assert.equal(await out(), '[821144]');
  const r = await page.textContent('#ub-lesarten');
  for (const w of ['HUND', 'HBAND', 'HBKDD', 'HUADD', 'HBAADD']) assert.ok(r.includes(w), w);
  await page.fill('#ub-ein', '27');
  assert.equal(await out(), 'BG', 'eindeutig: 2 und 7');
  // Eine Zahl allein: Buchstabe, aber auch die andere Lesart (11 kann K sein oder AA)
  await page.fill('#ub-ein', '11');
  assert.equal(await out(), 'K');
  assert.match(await page.textContent('#ub-lesarten'), /11: K · AA/);
  await page.fill('#ub-ein', '8-21-14-4 11');
  assert.equal(await out(), 'HUND K');
  // Leerzeichen nach dem Komma ändern nichts
  await page.fill('#ub-ein', '8,21,14,4 / 8, 1, 21, 19');
  assert.equal(await out(), 'HUND HAUS');
  await page.fill('#ub-ein', '8 - 21 - 14 - 4');
  assert.equal(await out(), 'HUND');
  // Ohne Trennung, mehrere Wörter (wie bei Hard): Leerzeichen trennen Wörter
  await page.fill('#ub-ein', '821144 812119');
  assert.equal(await out(), '[821144] [812119]');
  // Richtung wechseln: Ergebnis wird zur Eingabe
  await page.fill('#ub-ein', '8 21 14 4');
  await page.check('input[name="dir"][value="txt"]');
  assert.equal(await page.inputValue('#ub-ein'), 'HUND');
  assert.equal(await out(), '8-21-14-4');
  await page.click('.opts summary');
  await page.selectOption('#ub-sep', 'none');
  assert.equal(await out(), '821144');
  await page.check('input[name="alpha"][value="m"]');
  assert.equal(await out(), '1961323', 'Spiegel wie im Spiel: HUND → 1961323');
  await page.check('input[name="alpha"][value="n"]');
  await page.selectOption('#ub-sep', 'dash');
  await page.selectOption('#ub-verschiebung', '3');
  await page.fill('#ub-ein', 'abc xyz');
  assert.equal(await out(), '4-5-6 1-2-3');
  await page.selectOption('#ub-verschiebung', '0');
  await page.fill('#ub-ein', 'Bär Straße Café');
  assert.equal(await out(), '2-1-5-18 19-20-18-1-19-19-5 3-1-6-5');
  // Wörter aus einem Buchstaben: hin und zurück bleiben es drei Wörter
  await page.fill('#ub-ein', 'A B C');
  assert.equal(await out(), '1 / 2 / 3');
  await page.check('input[name="dir"][value="num"]');
  assert.equal(await out(), 'A B C');
  await page.check('input[name="dir"][value="txt"]');
  await page.fill('#ub-ein', 'I AM');
  assert.equal(await out(), '9 1-13');
  await page.selectOption('#ub-sep', 'none');
  await page.fill('#ub-ein', 'AA AB');
  assert.equal(await out(), '11 / 12');
  await page.check('input[name="dir"][value="num"]');
  assert.equal(await out(), 'K L');
  assert.match(await page.textContent('#ub-lesarten'), /11: K · AA[\s\S]*12: L · AB/);
  await page.check('input[name="dir"][value="txt"]');
  await page.fill('#ub-ein', 'HUND HAUS');
  assert.equal(await out(), '821144 812119');
  await page.selectOption('#ub-sep', 'dash');
  await page.fill('#ub-ein', 'Bär Straße Café');
  await page.click('#ub-kopieren');
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), '2-1-5-18 19-20-18-1-19-19-5 3-1-6-5');
  // Zurück: mit Verschiebung entschlüsseln
  await page.check('input[name="dir"][value="num"]');
  assert.equal(await out(), 'BAER STRASSE CAFE');
  await page.selectOption('#ub-verschiebung', '3');
  await page.fill('#ub-ein', '4-5-6');
  assert.equal(await out(), 'ABC');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(page.errors, []);
  await page.context().close();
  // Andere Sprachen: gleiches Werkzeug, eigene Texte
  for (const l of ['en', 'fr', 'it']) {
    const p = await plain({ url: `/${l}/${X.SLUG[l].tool}/`, width: 214 });
    assert.equal(await p.textContent('#ub-aus'), 'CIPHRO');
    assert.equal((await p.textContent('#ub-label')).trim(), X.T[l].tool.inNum);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), l + ' passt auf 214 px');
    assert.deepEqual(p.errors, []);
    await p.context().close();
  }
});

test('Fakten, Themen, alle Rätsel und Bücher laden ohne Fehler und passen aufs kleine Handy', async () => {
  const k = 'tiere';
  for (const url of ['/de/fakten/', `/en/facts/${X.TOPIC[k].slug.en}/`, '/fr/enigmes/', '/de/buecher/']) {
    const page = await plain({ url, width: 214 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), url);
    assert.deepEqual(page.errors, [], url);
    if (url === '/de/buecher/') {
      await page.evaluate(() => Promise.all([...document.images].map(i => { i.loading = 'eager'; return i.decode().catch(() => null); })));
      assert.ok(await page.evaluate(() => [...document.images].every(i => i.naturalWidth > 0)), 'Cover laden');
    }
    await page.context().close();
  }
});

test('Alle Seiten sind spiegelgleich und stehen in der Fenstermitte, auch mit Rollbalken wie unter Windows', async () => {
  const { chromium } = require('playwright');
  const browser = await chromium.launch({ ignoreDefaultArgs: ['--hide-scrollbars'] });
  const problems = [];
  try {
    const pages = L.flatMap(l => [`${l}/${X.SLUG[l].tool}/`, `${l}/${X.SLUG[l].days}/`, `${l}/${X.SLUG[l].days}/${NEWEST}/`, `${l}/${X.SLUG[l].days}/1/`, `${l}/${X.SLUG[l].facts}/`, `${l}/${X.SLUG[l].facts}/${X.TOPIC.weltall.slug[l]}/`])
      .concat(X.BOOKS + '/', 'impressum.html', 'datenschutz.html', '404.html');
    for (const width of [1280, 390, 320]) {
      const ctx = await browser.newContext({ viewport: { width, height: 720 }, serviceWorkers: 'block' });
      const page = await ctx.newPage();
      for (const u of pages) {
        await page.goto(env.srv.url + u);
        await page.evaluate(() => { document.querySelectorAll('details').forEach(d => { d.open = true; }); return document.fonts.ready; });
        (await page.evaluate(schief, 'body')).forEach(p => problems.push(`${width} px ${u}: ${p}`));
        const r = await page.evaluate(() => { const m = document.querySelector('main').getBoundingClientRect(); return [(m.left + m.right) / 2 - innerWidth / 2, innerWidth - document.documentElement.clientWidth, document.documentElement.scrollWidth - document.documentElement.clientWidth]; });
        if (Math.abs(r[0]) > 1) problems.push(`${width} px ${u}: ${r[0].toFixed(1)} px neben der Fenstermitte (Rollbalken ${r[1]} px)`);
        if (r[2] > 0) problems.push(`${width} px ${u}: ragt seitlich hinaus`);
      }
      await ctx.close();
    }
  } finally { await browser.close(); }
  assert.deepEqual(problems, []);
});
