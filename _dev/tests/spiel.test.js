/* Spieltests im echten Browser (Chromium über Playwright). Aufruf: npm run test:spiel (im Ordner _dev)
   Feste Uhrzeit: Samstag, 24. Oktober 2026 (#4), Wien, sofern nicht anders angegeben. */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { NF, SEEN, setup, openPage, solution, puzzle, keyOf, store, state, timer, typeWord, issueNumber } = require('./browser');

let env;
test.before(async () => { env = await setup(); });
test.after(async () => { if (env) await env.close(); });

const K4 = '2026-10-24';
const noErrors = page => assert.deepEqual(page.errors, []);

/* ------------------------------------------------------------ Erster Besuch */
test('Erster Besuch: Kurz-Einstieg mit Übungswort, ohne das heutige Rätsel zu verraten', async () => {
  const page = await openPage(env, { store: null });
  assert.equal(await page.evaluate(() => document.getElementById('introDlg').open), true);
  assert.equal(await page.isVisible('#board'), false, 'Rätselblatt darf vor Start nicht sichtbar sein');
  // falscher Buchstabe: Hinweis, nichts eingetragen
  await page.click('#introBody [data-demo="A"]');
  assert.match(await page.textContent('#demoMsg'), /Gesucht ist die 5/);
  for (const L of 'EIS') await page.click(`#introBody [data-demo="${L}"]`);
  assert.match(await page.textContent('#introBody'), /Geknackt/);
  await page.click('#introGo');
  assert.equal(await page.evaluate(() => document.getElementById('introDlg').open), false);
  assert.equal((await store(page)).seenHelp, true);
  assert.ok(await page.isVisible('#startBtn'));
  assert.equal(await timer(page), '0:00');
  noErrors(page);
  await page.context().close();
});

test('Erster Besuch: Überspringen geht sofort, Englisch zeigt CAT', async () => {
  const page = await openPage(env, { store: null, locale: 'en-GB' });
  assert.match(await page.textContent('#introBody'), /Crack the code/);
  for (const L of 'CAT') await page.keyboard.press(L);
  assert.match(await page.textContent('#introBody'), /Cracked!/);
  await page.context().close();
  const p2 = await openPage(env, { store: null });
  await p2.click('#introBody [data-close]');
  assert.equal((await store(p2)).seenHelp, true);
  assert.equal(await p2.evaluate(() => document.getElementById('introDlg').open), false);
  await p2.context().close();
});

test('Erster Besuch über einen geteilten Link (WhatsApp): sagt, was das ist, bietet Easy an, erklärt das Tippen einmal', async () => {
  const page = await openPage(env, { store: null, url: '?n=4&m=hard', mobile: true, width: 360, height: 640 });
  const intro = await page.textContent('#introBody');
  assert.match(intro, /Das tägliche Zahlenrätsel/);
  assert.match(intro, /Kostenlos, ohne Anmeldung, ohne Werbung/);
  await page.click('#introBody [data-close]');            // Überspringen steht unten im Kurz-Einstieg
  assert.equal(await page.getAttribute('#tab-hard', 'aria-selected'), 'true');
  assert.doesNotMatch(await page.textContent('#startCard'), /keine Zahlen/, 'Hard zeigt die Zahlen jetzt wie Easy');
  assert.ok(await page.isVisible('#toEasy'), 'Wer neu ist und bei Hard landet, bekommt Easy angeboten');
  await page.click('#toEasy');
  assert.equal(await page.getAttribute('#tab-easy', 'aria-selected'), 'true');
  assert.equal(await page.isVisible('#toEasy'), false);
  await page.click('#startBtn');
  assert.ok(await page.isVisible('#coach'), 'Allererstes Rätsel: kurzer Hinweis, wo man tippt');
  assert.match(await page.textContent('#coachText'), /Schreib mit der Tastatur unten/);
  // Tasten: Zahl gut lesbar unter dem Buchstaben, nicht winzig in der Ecke
  const k = await page.evaluate(() => {
    const b = document.querySelector('#kb .k[data-k="H"] b').getBoundingClientRect(), i = document.querySelector('#kb .k[data-k="H"] i');
    return { below: i.getBoundingClientRect().top >= b.bottom - 1, size: parseFloat(getComputedStyle(i).fontSize), text: i.textContent };
  });
  assert.equal(k.text, '8');
  assert.ok(k.below, 'Zahl steht unter dem Buchstaben');
  assert.ok(k.size >= 11, `Zahl auf der Taste ist ${k.size}px groß`);
  // Erstes Wort richtig: Hinweis verschwindet von selbst
  await typeWord(page, solution(4, 'de', 'easy')[0]);
  assert.equal(await page.isVisible('#coach'), false);
  // Zahlen versehentlich ausgeblendet: kurze Erklärung, wie sie zurückkommen
  await page.click('#keyBtn');
  assert.match(await page.textContent('#toast'), /Zahlen ausgeblendet/);
  await page.click('#keyBtn');
  assert.match(await page.textContent('#toast'), /wieder da/);
  // Wer schon gespielt hat, bekommt weder das Easy-Angebot noch den Hinweis noch einmal
  await page.click('#tab-mirror');
  assert.equal(await page.isVisible('#toEasy'), false);
  assert.doesNotMatch(await page.textContent('#startCard'), /keine Zahlen/, 'Mirror zeigt die Zahlen jetzt auch');
  await page.click('#startBtn');
  assert.equal(await page.isVisible('#coach'), false);
  noErrors(page);
  await page.context().close();
});

test('Erster Besuch mit Link auf ein älteres Rätsel: der Knopf nennt genau dieses Rätsel', async () => {
  const page = await openPage(env, { store: null, url: '?n=3&m=easy' });
  for (const L of 'EIS') await page.click(`#introBody [data-demo="${L}"]`);
  assert.equal((await page.textContent('#introGo')).trim(), 'Zum Rätsel #3');
  await page.click('#introGo');
  assert.equal(await issueNumber(page), 3);
  assert.equal(await page.getAttribute('#tab-easy', 'aria-selected'), 'true');
  await page.context().close();
});

test('Linkvorschau: Deutsch sagt klar, was das ist und dass es kostenlos ist; jede Sprache mit eigenem Text und Bild', () => {
  const root = path.join(__dirname, '..', '..');
  const meta = (f, prop) => {
    const m = fs.readFileSync(path.join(root, f), 'utf8').match(new RegExp(`<meta (?:property|name)="${prop}" content="([^"]*)"`));
    return m ? m[1] : '';
  };
  assert.match(meta('index.html', 'og:title'), /^CIPHRO · Das tägliche Zahlenrätsel$/);
  assert.match(meta('index.html', 'og:description'), /Jede Zahl ist ein Buchstabe.*Kostenlos, ohne Anmeldung, ohne Werbung\.$/);
  assert.doesNotMatch(meta('index.html', 'og:description'), /\b(four|each|daily)\b/i, 'keine englischen Sätze in der deutschen Vorschau');
  assert.equal(meta('index.html', 'og:locale'), 'de_AT');
  assert.match(meta('en/index.html', 'og:description'), /each number is a letter.*Free, no sign-up, no ads\.$/);
  assert.equal(meta('en/index.html', 'og:locale'), 'en_GB');
  for (const f of ['og:title', 'og:description', 'og:locale', 'og:image', 'og:image:alt']) assert.equal(meta('de/index.html', f), meta('index.html', f), 'de/ wie Startseite: ' + f);
  assert.match(meta('fr/index.html', 'og:description'), /chaque nombre est une lettre.*Gratuit, sans inscription, sans pub\.$/);
  assert.equal(meta('fr/index.html', 'og:locale'), 'fr_FR');
  assert.match(meta('it/index.html', 'og:description'), /ogni numero è una lettera.*Gratis, senza registrazione, senza pubblicità\.$/);
  assert.equal(meta('it/index.html', 'og:locale'), 'it_IT');
  // Jede Sprache hat ihr eigenes Bild (deutscher bzw. englischer Slogan), beide 1200×630 und tatsächlich vorhanden
  const base = 'https://ciphro.eu/';
  assert.equal(meta('index.html', 'og:image'), base + 'og-de.png?v=3');   // ?v= erhöhen, wenn sich das Bild ändert
  assert.equal(meta('en/index.html', 'og:image'), base + 'og-en.png?v=3');
  assert.equal(meta('fr/index.html', 'og:image'), base + 'og-fr.png?v=1');
  assert.equal(meta('it/index.html', 'og:image'), base + 'og-it.png?v=1');
  assert.equal(meta('index.html', 'og:image:alt'), 'CIPHRO: Knacke den Code. Entdecke den Fakt.');
  assert.equal(meta('en/index.html', 'og:image:alt'), 'CIPHRO: Crack the code. Reveal the fact.');
  for (const f of ['og-de.png', 'og-en.png', 'og-fr.png', 'og-it.png']) {
    const png = fs.readFileSync(path.join(root, f));
    assert.equal(png.toString('latin1', 1, 4), 'PNG', f);
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630], f);
    for (const file of ['index.html', 'de/index.html', 'en/index.html', 'fr/index.html', 'it/index.html']) {
      assert.equal(meta(file, 'og:image:width'), '1200'); assert.equal(meta(file, 'og:image:height'), '630');
    }
  }
  assert.notDeepEqual(fs.readFileSync(path.join(root, 'og-de.png')), fs.readFileSync(path.join(root, 'og-en.png')));
});

test('Regelzeile: zwei kurze Zeilen statt abgeschnittenem Text, der Screenreader hört die ganze Regel', async () => {
  const norm = x => x.replace(/\u00a0/g, ' ').trim();
  const rule = async p => [norm(await p.textContent('#ruleShort b')), (await p.$('#ruleShort small')) ? norm(await p.textContent('#ruleShort small')) : null];
  let page = await openPage(env);
  assert.equal(await page.$('#progress'), null, 'Fortschritt steht nur noch auf der Stufe');
  assert.deepEqual(await rule(page), ['A = 1 … Z = 26', null]);
  await page.click('#tab-hard');
  assert.deepEqual(await rule(page), ['A = 1 … Z = 26', 'ohne Trennung']);
  assert.equal(norm(await page.getAttribute('#ruleBtn', 'aria-label')), 'Regel anzeigen: A = 1 … Z = 26, ohne Trennung');
  await page.click('#tab-mirror');
  assert.deepEqual(await rule(page), ['A = 26 … Z = 1', 'rückwärts, ohne Trennung']);
  await page.click('#tab-impossible');
  assert.deepEqual(await rule(page), ['A = ? … Z = ?', 'geheim, ohne Trennung']);
  await page.click('#startBtn');
  await page.click('#revealBtn');
  await page.click('#confirmYes');
  const sh = NF.buildDay(keyOf(4), 'de').shift;
  assert.deepEqual(await rule(page), [`A = ${sh + 1} … Z = ${sh}`, `um ${sh} verschoben`]);
  await page.context().close();
  page = await openPage(env, { locale: 'en-GB' });
  await page.click('#tab-mirror');
  assert.deepEqual(await rule(page), ['A = 26 … Z = 1', 'backwards, no separators']);
  await page.click('#tab-impossible');
  assert.deepEqual(await rule(page), ['A = ? … Z = ?', 'secret, no separators']);
  await page.context().close();
});

/* ------------------------------------------------------------ Links */
test('Links: Nummer und Stufe führen genau zum Rätsel', async () => {
  let page = await openPage(env, { url: '?n=3&m=hard' });
  assert.equal(await issueNumber(page), 3);
  assert.ok(await page.isVisible('#archiveBar'));
  assert.equal(await page.getAttribute('#tab-hard', 'aria-selected'), 'true');
  assert.match(page.url(), /\?n=3&m=hard$/, 'Archiv-Adresse bleibt beim Neuladen erhalten');
  await page.context().close();

  page = await openPage(env, { url: '?n=4&m=mirror' });
  assert.equal(await issueNumber(page), 4);
  assert.equal(await page.isVisible('#archiveBar'), false);
  assert.equal(await page.getAttribute('#tab-mirror', 'aria-selected'), 'true');
  assert.ok(page.url().endsWith('/'), 'heutiges Rätsel: Adresse wird aufgeräumt');
  await page.context().close();
});

test('Links: zukünftige Rätsel werden nicht freigeschaltet, kaputte Links landen bei heute', async () => {
  let page = await openPage(env, { url: '?n=5&m=easy' });
  assert.equal(await issueNumber(page), 4);
  assert.match(await page.textContent('#notice'), /#5 erscheint bei dir in \d\d:\d\d:\d\d/);
  await page.context().close();
  page = await openPage(env, { url: '?n=40' });
  assert.equal(await issueNumber(page), 4);
  assert.match(await page.textContent('#notice'), /#40 erscheint erst am/);
  await page.context().close();
  page = await openPage(env, { url: '?n=abc&m=zzz' });
  assert.equal(await issueNumber(page), 4);
  assert.match(await page.textContent('#notice'), /Link kennen wir nicht/);
  await page.context().close();
});

test('Links: Sprache aus dem Link gilt für den Besuch, gespeicherte Sprache bleibt', async () => {
  let page = await openPage(env, { url: '?lang=en&n=2&m=easy', store: { ...SEEN, lang: 'de' } });
  assert.equal(await page.getAttribute('html', 'lang'), 'en');
  assert.equal(await issueNumber(page), 2);
  assert.equal((await store(page)).lang, 'de');
  assert.match(page.url(), /lang=en/);
  await page.context().close();
  // Neuling über englischen Link: Englisch wird gemerkt, Adresse aufgeräumt
  page = await openPage(env, { url: '?lang=en' });
  assert.equal((await store(page)).lang, 'en');
  assert.ok(page.url().endsWith('/'));
  await page.context().close();
});

test('Sprachseiten de/, en/, fr/, it/: das Spiel direkt in ihrer Sprache, Adresse bleibt, Titel wie im Kopf', async () => {
  const root = path.join(__dirname, '..', '..');
  for (const l of NF.CONFIG.languages) {
    // Gespeicherte Wahl ist eine andere Sprache, Browser auf Englisch: die Adresse gewinnt
    const other = l === 'de' ? 'it' : 'de';
    const page = await openPage(env, { url: `${l}/?n=2&m=hard`, store: { ...SEEN, lang: other }, locale: 'en-US' });
    await page.waitForFunction(x => document.documentElement.lang === x, l);
    assert.equal(await page.evaluate(() => location.pathname + location.search), `/${l}/?n=2&m=hard`, l);
    assert.equal(await issueNumber(page), 2);
    assert.equal(await page.getAttribute('#tab-hard', 'aria-selected'), 'true');
    assert.equal((await store(page)).lang, other, `${l}: gespeicherte Wahl bleibt`);
    noErrors(page);   // auch keine fehlenden Dateien (Schriften, Skripte, Bilder kommen über <base> aus dem Hauptordner)
    // Heutiges Rätsel: Titel im Browser = Titel im Seitenkopf (für Suchmaschinen, die JavaScript ausführen)
    await page.goto(page.url().replace(/\?.*$/, ''));
    const head = fs.readFileSync(path.join(root, l, 'index.html'), 'utf8').match(/<title>([^<]*)<\/title>/)[1];
    assert.equal(await page.title(), head, l);
    assert.equal(await page.evaluate(() => location.pathname + location.search), `/${l}/`);
    await page.context().close();
  }
  // Sprachwechsel auf einer Sprachseite wechselt auch die Adresse
  const page = await openPage(env, { url: 'fr/?n=2&m=easy' });
  await page.click('#settingsBtn');
  await page.click('#settingsBody label:has(input[data-lang="it"])');
  await page.waitForFunction(() => document.documentElement.lang === 'it');
  assert.equal(await page.evaluate(() => location.pathname + location.search), '/it/?n=2&m=easy');
  await page.keyboard.press('Escape');
  await page.reload();
  await page.waitForFunction(() => document.documentElement.lang === 'it');
  noErrors(page);
  await page.context().close();
  // Startseite wählt weiterhin selbst: Browser Englisch → Englisch, Titel passt dazu
  const home = await openPage(env, { store: { ...SEEN }, locale: 'en-GB' });
  assert.equal(await home.getAttribute('html', 'lang'), 'en');
  assert.equal(await home.title(), 'CIPHRO · Daily cipher puzzle: crack the number code, reveal the fact');
  assert.equal(await home.evaluate(() => location.pathname + location.search), '/');
  await home.context().close();
});

test('Suchmaschinen: canonical, hreflang, Beschreibung, lesbarer Text ohne JavaScript, robots.txt, 404, IndexNow', () => {
  const root = path.join(__dirname, '..', '..');
  const read = f => fs.readFileSync(path.join(root, f), 'utf8');
  const SITE = 'https://ciphro.eu/';
  const L = NF.CONFIG.languages;
  const pages = [['index.html', null], ...L.map(l => [`${l}/index.html`, l])];
  const want = [...L.map(l => [l, SITE + l + '/']), ['x-default', SITE]];
  // Die Seiten sind aus index.html erzeugt und aktuell
  const gen = require('../tools/sprachseiten.js').outputs();
  for (const [f, c] of Object.entries(gen)) assert.equal(read(f), c, `${f} veraltet: im Ordner _dev „node tools/sprachseiten.js“ ausführen`);
  for (const [f, l] of pages) {
    const s = read(f);
    const head = s.slice(0, s.indexOf('</head>'));
    assert.match(s, new RegExp(`<html lang="${l || 'de'}"`), f);
    assert.doesNotMatch(head, /name="robots"/, f + ' darf nicht noindex sein');
    assert.deepEqual([...head.matchAll(/<link rel="canonical" href="([^"]+)">/g)].map(m => m[1]), [l ? SITE + l + '/' : SITE], f);
    assert.deepEqual([...head.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)].map(m => [m[1], m[2]]), want, f + ' hreflang');
    const title = head.match(/<title>([^<]+)<\/title>/)[1], desc = head.match(/<meta name="description" content="([^"]+)">/)[1];
    assert.ok(title.length >= 30 && title.length <= 75 && /^CIPHRO · /.test(title), f + ' Titel: ' + title);
    assert.ok(desc.length >= 100 && desc.length <= 170, f + ` Beschreibung ${desc.length} Zeichen`);
    assert.equal(/<base href="\.\.\/">/.test(head), !!l, f + ' <base>');
    // Text für Suchmaschinen ohne JavaScript: Überschrift, Erklärung, Links zu allen Sprachen
    const nojs = s.match(/<div class="nojs" id="nojs">([\s\S]*?)<\/div>/)[1];
    assert.match(nojs, /<h2>[^<]+<\/h2>/, f);
    assert.match(nojs, /A&nbsp;=&nbsp;1/, f);
    for (const [hl, u] of want.slice(0, 4)) assert.ok(nojs.includes(`href="${u}" hreflang="${hl}"`), f + ' Link ' + hl);
    // Links zu Archiv, Fakten, Übersetzer und Büchern, damit Suchmaschinen sie auch ohne JavaScript finden
    assert.match(nojs, /<p class="more">(<a href="https:\/\/ciphro\.eu\/[^"]+\/"( hreflang="de")?>[^<]+<\/a>( · )?){4}<\/p>/, f);
    // Name der Website und wer dahintersteht (Google) nur auf der Startseite
    const ld = [...s.matchAll(/<script type="application\/ld\+json">([^<]+)<\/script>/g)].map(m => JSON.parse(m[1]));
    if (l) assert.equal(ld.length, 0, f);
    else {
      assert.deepEqual([ld.length, ld[0]['@type'], ld[0].name, ld[0].url], [2, 'WebSite', 'CIPHRO', SITE]);
      assert.deepEqual([ld[1]['@type'], ld[1].name, ld[1].logo, ld[1].sameAs], ['Organization', 'CIPHRO', SITE + 'icon-512.png', ['https://www.instagram.com/ciphro.eu/', 'https://www.tiktok.com/@ciphro.eu']]);
    }
    // „Bitte hochkant halten“ schon vor dem Start in der Sprache der Seite
    if (l) assert.match(s, new RegExp(`<strong id="rotateTitle">${require('../tools/sprachseiten.js').T[l].rotate[0]}</strong>`), f);
  }
  // Sprachen sprechen ihre Sprache
  assert.match(read('fr/index.html'), /<title>CIPHRO · Énigme chiffrée du jour/);
  assert.match(read('it/index.html'), /<title>CIPHRO · Enigma del giorno/);
  assert.match(read('en/index.html'), /<title>CIPHRO · Daily cipher puzzle/);
  assert.match(read('de/index.html'), /<title>CIPHRO · Rätsel des Tages/);
  // Sitemap: beginnt mit den fünf Spielseiten (der Rest: tests/seiten.test.js)
  const sm = read('sitemap.xml');
  assert.deepEqual([...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]).slice(0, 5), [SITE, ...L.map(l => SITE + l + '/')]);
  assert.match(read('robots.txt'), /^User-agent: \*$/m);
  assert.match(read('robots.txt'), /^Sitemap: https:\/\/ciphro\.eu\/sitemap\.xml$/m);
  assert.doesNotMatch(read('robots.txt'), /^Disallow: \/$/m);
  // 404-Seite: nicht in den Index, nur absolute Links
  const nf = read('404.html');
  assert.match(nf, /<meta name="robots" content="noindex">/);
  assert.doesNotMatch(nf.replace(/href="\/[^"]*"/g, ''), /href="(?!https?:)/);
  // IndexNow: Schlüsseldatei enthält genau ihren Namen, der Ablauf nutzt denselben Schlüssel
  const key = fs.readdirSync(root).find(f => /^[0-9a-f]{32}\.txt$/.test(f));
  assert.ok(key, 'IndexNow-Schlüsseldatei fehlt');
  assert.equal(read(key), key.slice(0, 32));
  const IN = require('../tools/indexnow.js');
  assert.equal(IN.key(), key.slice(0, 32));
  assert.deepEqual(IN.urlsForFiles(['index.html', 'de/raetsel/3/index.html', '404.html', 'sitemap.xml']), [SITE, SITE + 'de/raetsel/3/']);
  assert.deepEqual(IN.urlsForFiles(['fakten.js']).sort(), want.map(w => w[1]).sort());
  for (const w of ['indexnow.yml', 'archiv.yml']) assert.match(read('.github/workflows/' + w), /node _dev\/tools\/indexnow\.js/, w + ' meldet an IndexNow');
  // Archiv: täglich nach Ende des Tages in UTC−12, schreibt nur die erzeugten Seiten
  const ar = read('.github/workflows/archiv.yml');
  assert.match(ar, /cron: '17 \*\/4 \* \* \*'/, 'mehrmals am Tag, weil GitHub geplante Abläufe verspätet startet oder auslässt');
  assert.match(ar, /node _dev\/tools\/seiten\.js/);
  assert.match(ar, /git add -A -- de en fr it sitemap\.xml/);
  assert.match(ar, /sort -V \| tail -n 1/, 'wartet auf die neueste Tagesseite, nicht auf eine alte');
});

test('Französisch und Italienisch: Einstieg über fr/ und it/, eigene Tastatur, Akzente nur im Fakt, Spielstand je Sprache, Teilen', async () => {
  let page = await openPage(env, { url: 'fr/?n=4&m=easy', clipboard: true });
  await page.waitForFunction(() => document.documentElement.lang === 'fr');
  assert.equal((await store(page)).lang, 'fr');
  assert.equal(await issueNumber(page), 4);
  assert.equal((await page.textContent('#startBtn')).trim(), 'Démarrer');
  // AZERTY wie auf französischen Tastaturen
  const rows = () => page.$$eval('#kb .kr', rs => rs.map(r => [...r.querySelectorAll('.k[data-k]')].map(k => k.dataset.k).join(' ')));
  assert.deepEqual(await rows(), ['A Z E R T Y U I O P', 'Q S D F G H J K L M', 'next W X C V B N back']);
  await page.click('#startBtn');
  for (const w of solution(4, 'fr', 'easy')) await typeWord(page, w);
  await page.waitForSelector('#result:not([hidden])');
  assert.equal((await page.textContent('#result .fact')).trim(), puzzle(4, 'fr', 'easy').fact.t);
  assert.equal((await state(page, K4, 'easy', 'fr')).status, 'solved');
  assert.equal((await store(page)).days[K4], undefined, 'Deutsch bleibt unberührt');
  await page.click('#result [data-act="share"]');
  const lines = (await page.evaluate(() => navigator.clipboard.readText())).split('\n');
  assert.match(lines[0], /^CIPHRO #4 · Easy ⏱ \d+:\d\d,\d\d$/);
  assert.match(lines[2], /^Tu bats mon temps \? http:\/\/127\.0\.0\.1:\d+\/fr\/\?n=4&m=easy$/);
  // Rechtliches auf Französisch
  await page.click('#settingsBtn');
  assert.deepEqual(await page.$$eval('#settingsBody .legal a', as => as.map(a => [a.textContent, a.getAttribute('href')])),
    [['Mentions légales', 'impressum.html#fr'], ['Confidentialité', 'datenschutz.html#fr']]);
  // Sprache wechseln: Italiano, QWERTY, eigener Spielstand, Statistik zählt alle Sprachen
  assert.deepEqual(await page.$$eval('#settingsBody [data-lang]', els => els.map(e => e.dataset.lang)), ['de', 'en', 'fr', 'it']);
  await page.click('#settingsBody label:has(input[data-lang="it"])');
  await page.waitForFunction(() => document.documentElement.lang === 'it');
  assert.equal((await store(page)).lang, 'it');
  await page.keyboard.press('Escape');
  assert.deepEqual(await rows(), ['Q W E R T Y U I O P', 'A S D F G H J K L', 'next Z X C V B N M back']);
  assert.equal((await page.textContent('#startBtn')).trim(), 'Inizia');
  await page.click('#startBtn');
  for (const w of solution(4, 'it', 'easy')) await typeWord(page, w);
  await page.waitForSelector('#result:not([hidden])');
  assert.equal((await page.textContent('#result .fact')).trim(), puzzle(4, 'it', 'easy').fact.t);
  assert.equal((await state(page, K4, 'easy', 'it')).status, 'solved');
  assert.equal((await state(page, K4, 'easy', 'fr')).status, 'solved');
  await page.click('#statsBtn');
  assert.deepEqual(await page.$$eval('#statsBody .stats .n', els => els.map(e => e.textContent)), ['1', '1', '1', '2']);
  noErrors(page);
  await page.context().close();
  // it/ öffnet Nummer und Stufe direkt
  page = await openPage(env, { url: 'it/?n=2&m=hard' });
  await page.waitForFunction(() => document.documentElement.lang === 'it');
  assert.equal(await issueNumber(page), 2);
  assert.equal(await page.getAttribute('#tab-hard', 'aria-selected'), 'true');
  noErrors(page);
  await page.context().close();
});

test('Französisch und Italienisch: Browsersprache entscheidet beim ersten Besuch, sonst Englisch', async () => {
  for (const [locale, lang, title] of [['fr-FR', 'fr', /Déchiffre le code/], ['fr-BE', 'fr', /Déchiffre le code/], ['it-IT', 'it', /Decifra il codice/], ['it-CH', 'it', /Decifra il codice/], ['es-ES', 'en', /Crack the code/], ['de-CH', 'de', /Knacke den Code/]]) {
    const page = await openPage(env, { store: null, locale });
    assert.equal(await page.getAttribute('html', 'lang'), lang, locale);
    assert.match(await page.textContent('#introBody'), title, locale);
    await page.context().close();
  }
  // Übungswort auf Französisch: MER
  const page = await openPage(env, { store: null, locale: 'fr-FR' });
  for (const L of 'MER') await page.keyboard.press(L);
  assert.match(await page.textContent('#introBody'), /Déchiffré/);
  noErrors(page);
  await page.context().close();
});

test('Links: Zeitzonen – derselbe Augenblick ist in Wien schon #5, in New York noch #4', async () => {
  const at = '2026-10-24T23:30:00Z';
  let page = await openPage(env, { time: at, timezone: 'Europe/Vienna' });
  assert.equal(await issueNumber(page), 5);
  await page.context().close();
  page = await openPage(env, { time: at, timezone: 'America/New_York', url: '?n=5&m=easy' });
  assert.equal(await issueNumber(page), 4);
  assert.match(await page.textContent('#notice'), /#5 erscheint/);
  await page.context().close();
});

/* ------------------------------------------------------------ Hilfe und Farben */
test('Farben: aufgedeckter Buchstabe bleibt gelb, auch nach Überschreiben; Zahlen bei Mirror sind gratis und färben nichts', async () => {
  const page = await openPage(env, { clipboard: true });
  await page.click('#tab-mirror');
  await page.click('#startBtn');
  const sol = solution(4, 'de', 'mirror');
  // Tipp auf Wort 1 (mit Nachfrage), dann den aufgedeckten Buchstaben falsch überschreiben und wieder richtig
  await page.click('#hintBtn');
  await page.click('#confirmYes');
  let s = await state(page, K4, 'mirror');
  assert.deepEqual(s.helped, [0]);
  const hinted = s.hints['0'][0];
  await page.click(`.c[data-w="0"][data-i="${hinted}"]`);
  await page.keyboard.type(sol[0][hinted] === 'Q' ? 'X' : 'Q');
  await page.click(`.c[data-w="0"][data-i="${hinted}"]`);
  await page.keyboard.type(sol[0][hinted]);
  await page.click('.c[data-w="0"][data-i="0"]');
  await typeWord(page, sol[0]);
  s = await state(page, K4, 'mirror');
  assert.equal(s.typed[0], sol[0]);
  assert.deepEqual(s.helped, [0], 'Hilfe bleibt nach Überschreiben erhalten');
  // Zahlen bei Mirror: gratis, gespiegelt (A = 26), standardmäßig an. Ausschalten und wieder einschalten kostet keinen Tipp.
  assert.equal(await page.textContent('#kb .k[data-k="A"] i'), '26');
  assert.equal(await page.$('#keyCost'), null, 'kein Preis mehr am Schlüssel');
  await page.click('#keyBtn');
  assert.equal(await page.isVisible('#confirm'), false, 'keine Nachfrage, es kostet nichts');
  assert.equal(await page.textContent('#kb .k[data-k="A"] i'), '');
  await page.click('#keyBtn');
  assert.equal(await page.textContent('#kb .k[data-k="A"] i'), '26');
  s = await state(page, K4, 'mirror');
  assert.equal(s.hintCount, 1);
  await page.click('.c[data-w="1"][data-i="0"]');
  for (const w of sol.slice(1)) await typeWord(page, w);
  s = await state(page, K4, 'mirror');
  assert.equal(s.status, 'solved');
  assert.deepEqual(s.helped, [0], 'mit Zahlen getippte Wörter bleiben grün');
  const squares = '🟨' + '🟩'.repeat(sol.length - 1);
  assert.ok((await page.textContent('#result')).includes(squares));
  assert.match(await page.textContent('#result'), /mit 1 Tipp/);
  assert.doesNotMatch(await page.textContent('#result'), /⭐ ohne Schlüssel/, 'Zahlen waren zu sehen: kein Stern');
  noErrors(page);
  await page.context().close();
});

test('Tipp aus Versehen: Das Spiel fragt erst nach, Abbrechen kostet nichts', async () => {
  const page = await openPage(env);
  await page.click('#tab-mirror');
  await page.click('#startBtn');
  // Versehentlich getippt: nur eine Nachfrage, nichts verbraucht, kein Buchstabe aufgedeckt
  await page.click('#hintBtn');
  assert.ok(await page.isVisible('#confirm'));
  assert.match(await page.textContent('#confirmText'), /^Tipp nutzen\? Ein Buchstabe im markierten Wort wird aufgedeckt\. Das kostet 1 von 3 Tipps/);
  assert.equal((await page.textContent('#confirmYes')).trim(), 'Aufdecken');
  await page.click('#confirmNo');
  let s = await state(page, K4, 'mirror');
  assert.equal(s.hintCount || 0, 0);
  assert.deepEqual(s.helped, []);
  assert.equal(s.typed.join(''), '');
  assert.ok(await page.isVisible('#hintBtn'), 'Werkzeuge wieder da');
  // Reflex: sofort noch einmal an dieselbe Stelle getippt, auch wenn dort jetzt ein Knopf der Nachfrage liegt
  const at = await page.$eval('#hintBtn', el => { const r = el.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  await page.mouse.click(...at);
  await page.mouse.click(...at);
  assert.equal((await state(page, K4, 'mirror')).hintCount || 0, 0, 'Doppeltipp verbraucht nichts');
  if (await page.isVisible('#confirm')) await page.click('#confirmNo');
  // Am Computer: Escape bricht die Nachfrage ab
  await page.click('#hintBtn');
  await page.keyboard.press('Escape');
  assert.equal(await page.isVisible('#confirm'), false);
  assert.equal((await state(page, K4, 'mirror')).hintCount || 0, 0);
  // Bestätigt: genau ein Tipp, ein Buchstabe
  await page.click('#hintBtn');
  await page.click('#confirmYes');
  s = await state(page, K4, 'mirror');
  assert.equal(s.hintCount, 1);
  assert.equal(s.typed[0].replace(/_/g, '').length, 1);
  // Letzter Tipp wird so genannt
  await page.click('#hintBtn'); await page.click('#confirmYes');
  await page.click('#hintBtn');
  assert.match(await page.textContent('#confirmText'), /deinen letzten Tipp/);
  await page.click('#confirmNo');
  assert.equal((await state(page, K4, 'mirror')).hintCount, 2);
  noErrors(page);
  await page.context().close();
});

test('Farben: Easy-Zahlen sind gratis und ändern nichts an Grün', async () => {
  const page = await openPage(env);
  await page.click('#startBtn');
  assert.equal(await page.textContent('#kb .k[data-k="H"] i'), '8', 'Zahlen bei Easy standardmäßig an');
  await page.click('#keyBtn');
  assert.equal(await page.textContent('#kb .k[data-k="H"] i'), '');
  await page.click('#keyBtn');
  for (const w of solution(4, 'de', 'easy')) await typeWord(page, w);
  const s = await state(page, K4, 'easy');
  assert.equal(s.hintCount, 0);
  assert.deepEqual(s.helped, []);
  assert.ok((await page.textContent('#result')).includes('🟩'.repeat(s.typed.length)));
  assert.match(await page.textContent('#result'), /ohne Hilfe/);
  await page.context().close();
});

test('Hard: Zahlen auf der Tastatur gratis und standardmäßig an; eine Einstellung für Easy und Hard, die bleibt', async () => {
  const page = await openPage(env, { clipboard: true });
  await page.click('#tab-hard');
  await page.click('#startBtn');
  assert.equal(await page.textContent('#kb .k[data-k="H"] i'), '8', 'Zahlen bei Hard standardmäßig an');
  assert.equal(await page.$('#keyCost'), null, 'kostet bei Hard keinen Tipp mehr');
  assert.equal(await page.getAttribute('#keyBtn', 'aria-pressed'), 'true');
  let s = await state(page, K4, 'hard');
  assert.equal(s.keySeen, true);
  // Ausschalten: ohne Nachfrage, kostet nichts, gilt auch für Easy und nach dem Neuladen
  await page.click('#keyBtn');
  assert.equal(await page.isVisible('#confirm'), false);
  assert.match(await page.textContent('#toast'), /Zahlen ausgeblendet/);
  assert.equal(await page.textContent('#kb .k[data-k="H"] i'), '');
  assert.equal((await store(page)).easyKey, false);
  const sol = solution(4, 'de', 'hard');
  for (const w of sol) await typeWord(page, w);
  s = await state(page, K4, 'hard');
  assert.equal(s.status, 'solved');
  assert.equal(s.hintCount, 0);
  assert.deepEqual(s.helped, [], 'Zahlen sind keine Hilfe: alles grün');
  // Zahlen waren anfangs zu sehen: kein Stern, und das Ergebnis sagt, warum
  const res = await page.textContent('#result');
  assert.ok(res.includes('🟩'.repeat(sol.length)));
  assert.doesNotMatch(res, /⭐ ohne Schlüssel/);
  assert.match(res, /Kein ⭐: Die Zahlen waren in diesem Rätsel zeitweise eingeblendet\./);
  await page.click('#result [data-act="share"]');
  assert.doesNotMatch(await page.evaluate(() => navigator.clipboard.readText()), /⭐/);
  // Easy übernimmt die Einstellung
  await page.click('#tab-easy');
  await page.click('#startBtn');
  assert.equal(await page.textContent('#kb .k[data-k="H"] i'), '', 'bei Easy jetzt auch aus');
  assert.equal((await state(page, K4, 'easy')).keySeen, false);
  await page.reload();
  await page.waitForFunction(() => document.querySelector('#issue') && document.querySelector('#issue').textContent);
  assert.equal((await store(page)).easyKey, false, 'bleibt nach dem Neuladen aus');
  noErrors(page);
  await page.context().close();
});

test('Stern: Easy und Hard ganz ohne Zahlen gelöst zeigen ⭐ im Ergebnis und beim Teilen; Einblenden fragt vorher', async () => {
  const page = await openPage(env, { clipboard: true, store: { ...SEEN, easyKey: false } });
  const share = async () => { await page.click('#result [data-act="share"]'); return page.evaluate(() => navigator.clipboard.readText()); };
  // Hard ohne Zahlen: Stern
  await page.click('#tab-hard');
  await page.click('#startBtn');
  assert.equal(await page.textContent('#kb .k[data-k="H"] i'), '');
  assert.equal(await page.getAttribute('#keyBtn', 'aria-pressed'), 'false');
  for (const w of solution(4, 'de', 'hard')) await typeWord(page, w);
  let s = await state(page, K4, 'hard');
  assert.deepEqual([s.status, s.keySeen], ['solved', false]);
  assert.match(await page.textContent('#result'), /ohne Hilfe\s*⭐ ohne Schlüssel/);
  assert.doesNotMatch(await page.textContent('#result'), /Kein ⭐/);
  let lines = (await share()).split('\n');
  assert.match(lines[0], /^CIPHRO #4 · Hard ⏱ \d+:\d\d,\d\d ⭐$/);
  assert.match(lines[1], /^(?:🟩)+$/u, 'Kästchen bleiben allein in ihrer Zeile');
  // Easy: Einblenden würde den Stern kosten, deshalb Nachfrage. Abbrechen ändert nichts.
  await page.click('#tab-easy');
  await page.click('#startBtn');
  const easy = solution(4, 'de', 'easy');
  await typeWord(page, easy[0]);
  await page.click('#keyBtn');
  assert.ok(await page.isVisible('#confirm'));
  assert.equal((await page.textContent('#confirmText')).trim(), 'Zahlen einblenden? Dann gibt es für dieses Rätsel keinen ⭐ beim Teilen.');
  assert.equal((await page.textContent('#confirmYes')).trim(), 'Einblenden');
  await page.click('#confirmNo');
  assert.equal(await page.textContent('#kb .k[data-k="H"] i'), '');
  assert.equal((await state(page, K4, 'easy')).keySeen, false);
  assert.equal((await store(page)).easyKey, false);
  // Reflex-Doppeltipp auf dieselbe Stelle blendet nichts ein
  const at = await page.$eval('#keyBtn', el => { const r = el.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  await page.mouse.click(...at);
  await page.mouse.click(...at);
  assert.equal((await state(page, K4, 'easy')).keySeen, false, 'Doppeltipp kostet den Stern nicht');
  if (await page.isVisible('#confirm')) await page.click('#confirmNo');
  // Bestätigt: Zahlen da, Stern für dieses Rätsel weg, kein Tipp verbraucht
  await page.click('#keyBtn');
  await page.click('#confirmYes');
  assert.equal(await page.textContent('#kb .k[data-k="H"] i'), '8');
  assert.match(await page.textContent('#toast'), /wieder da/);
  s = await state(page, K4, 'easy');
  assert.deepEqual([s.keySeen, s.hintCount], [true, 0]);
  // Danach schaltet der Knopf wieder ohne Nachfrage
  await page.click('#keyBtn');
  assert.equal(await page.isVisible('#confirm'), false);
  await page.click('.c[data-w="1"][data-i="0"]');
  for (const w of easy.slice(1)) await typeWord(page, w);
  assert.doesNotMatch(await page.textContent('#result'), /⭐ ohne Schlüssel/);
  lines = (await share()).split('\n');
  assert.equal(lines[0], 'CIPHRO #4');
  assert.match(lines[1], /^Easy ⏱ \d+:\d\d,\d\d$/, 'Easy mit Zahlen: kein Stern');
  assert.match(lines[2], /^(?:🟩)+$/u);
  assert.match(lines[3], /^Hard ⏱ \d+:\d\d,\d\d ⭐$/, 'Hard ohne Zahlen: Stern hinter der Zeit');
  assert.match(lines[4], /^(?:🟩)+$/u);
  // Englisch
  const en = await openPage(env, { clipboard: true, url: '?lang=en', store: { ...SEEN, lang: 'en', easyKey: false } });
  await en.click('#startBtn');
  for (const w of solution(4, 'en', 'easy')) await typeWord(en, w);
  assert.match(await en.textContent('#result'), /⭐ no key/);
  await en.click('#result [data-act="share"]');
  assert.match((await en.evaluate(() => navigator.clipboard.readText())).split('\n')[0], /Easy ⏱ \d+:\d\d\.\d\d ⭐$/);
  noErrors(page); noErrors(en);
  await en.context().close();
  await page.context().close();
});

test('Stern: Einstellung „Zahlen auf der Tastatur“, ältere Spielstände ohne Stern, Mirror mit Stern, Impossible nie', async () => {
  // Schließen und warten, bis das Spiel darauf reagiert hat (sein „close“-Listener ist älter und läuft vor diesem)
  const closeSettings = async pg => {
    await pg.evaluate(() => { window.__closed = new Promise(r => document.getElementById('settingsDlg').addEventListener('close', () => r(), { once: true })); });
    await pg.click('#settingsBody [data-close]');
    await pg.evaluate(() => window.__closed);
  };
  // Vor der Änderung gelöst (kein keySeen): kein Stern, auch wenn die Zahlen jetzt aus sind
  const solvedOld = (mode, extra = {}) => ({ sig: puzzle(4, 'de', mode).sig, typed: solution(4, 'de', mode), hints: {}, hintCount: 0, cuts: [], status: 'solved', elapsed: 61000, given: [], helped: [], doneOn: K4, startedOn: K4, ...extra });
  const page = await openPage(env, { clipboard: true, store: { ...SEEN, easyKey: false, days: { [K4]: { hard: solvedOld('hard'), mirror: solvedOld('mirror', { keySeen: false }), impossible: solvedOld('impossible', { keySeen: false }) } } } });
  await page.click('#tab-hard');
  assert.doesNotMatch(await page.textContent('#result'), /⭐/, 'alter Hard-Stand: kein Stern, keine Erklärung');
  await page.click('#tab-impossible');
  assert.doesNotMatch(await page.textContent('#result'), /⭐/, 'Impossible bekommt nie einen Stern');
  await page.click('#tab-mirror');
  assert.match(await page.textContent('#result'), /⭐ ohne Schlüssel/, 'Mirror ohne Zahlen gelöst: Stern');
  await page.click('#result [data-act="share"]');
  const shared = (await page.evaluate(() => navigator.clipboard.readText())).split('\n');
  assert.deepEqual(shared.filter(l => /⏱/.test(l)).map(l => l.replace(/\d+:\d\d,\d\d/, 'Z')), ['Hard ⏱ Z', 'Mirror ⏱ Z ⭐', 'Impossible ⏱ Z'], 'Stern nur hinter Mirror');
  // Einstellungen: Schalter zeigt den Stand und stellt ihn um
  await page.click('#tab-easy');
  await page.click('#settingsBtn');
  assert.match(await page.textContent('#settingsBody'), /Zahlen auf der Tastatur\s*AnAus\s*Bei Easy, Hard und Mirror\. Wer ein Rätsel ganz ohne sie knackt, bekommt beim Teilen einen ⭐\./);
  assert.equal(await page.isChecked('#keysToggle'), false);
  await page.click('label:has(#keysToggle)');
  assert.equal((await store(page)).easyKey, true);
  await closeSettings(page);
  await page.click('#startBtn');
  assert.equal(await page.textContent('#kb .k[data-k="H"] i'), '8');
  assert.equal((await state(page, K4, 'easy')).keySeen, true);
  // Mitten im Rätsel in den Einstellungen ausschalten: Tastatur ohne Zahlen, Stern gibt es erst beim nächsten Rätsel
  await page.click('#settingsBtn');
  await page.click('label:has(#keysToggleOff)');
  await closeSettings(page);
  assert.equal(await page.textContent('#kb .k[data-k="H"] i'), '');
  assert.equal(await page.getAttribute('#keyBtn', 'aria-pressed'), 'false');
  for (const w of solution(4, 'de', 'easy')) await typeWord(page, w);
  assert.doesNotMatch(await page.textContent('#result'), /⭐ ohne Schlüssel/);
  assert.match(await page.textContent('#result'), /Kein ⭐/);
  // Umgekehrt: ohne Zahlen gestartet, in den Einstellungen eingeschaltet → erst beim Schließen gelten sie als gesehen
  const p2 = await openPage(env, { store: { ...SEEN, easyKey: false } });
  await p2.click('#startBtn');
  await p2.click('#settingsBtn');
  await p2.click('label:has(#keysToggle)');
  assert.equal((await state(p2, K4, 'easy')).keySeen, false, 'solange die Einstellungen offen sind, ist nichts zu sehen');
  await p2.click('label:has(#keysToggleOff)');
  await closeSettings(p2);
  assert.equal((await state(p2, K4, 'easy')).keySeen, false, 'versehentlich an und wieder aus kostet den Stern nicht');
  await p2.click('#settingsBtn');
  await p2.click('label:has(#keysToggle)');
  await closeSettings(p2);
  assert.equal(await p2.textContent('#kb .k[data-k="H"] i'), '8');
  assert.equal((await state(p2, K4, 'easy')).keySeen, true);
  // Impossible: weiterhin kein Schlüssel
  await p2.click('#tab-impossible');
  await p2.click('#startBtn');
  assert.equal(await p2.isDisabled('#keyBtn'), true);
  assert.equal((await state(p2, K4, 'impossible')).keySeen, undefined);
  noErrors(page); noErrors(p2);
  await p2.context().close();
  await page.context().close();
});

test('Fokus: nach einem Mausklick auf Knopf oder Reiter kein doppelter Rahmen beim Weitertippen; Tab und Enter behalten den Fokus', async () => {
  // Gemeldet am 13. November 2026: „Schlüssel“ war manchmal doppelt umrandet (eigener Rahmen plus Fokusrahmen des Browsers)
  const page = await openPage(env, { width: 1100, height: 800 });
  const where = () => page.evaluate(() => { const a = document.activeElement; return [a.id || a.className.split(' ')[0], a.matches(':focus-visible')]; });
  await page.click('#tab-hard');
  await page.click('#startBtn');
  const sol = solution(4, 'de', 'hard');
  for (const sel of ['#keyBtn', '#keyBtn', '#tab-hard', `#kb .k[data-k="${sol[0][0]}"] button`]) {
    await page.click(sel);
    await page.keyboard.press('Q');
    assert.deepEqual((await where())[0], 'w', `nach Klick auf ${sel} liegt der Fokus wieder beim Wort`);
    for (const id of ['keyBtn', 'tab-hard']) assert.equal(await page.$eval('#' + id, el => el.matches(':focus-visible')), false, `${id} ohne Fokusrahmen`);
  }
  // Tipp abgebrochen: Fokus zurück beim Wort
  await page.click('#hintBtn');
  assert.deepEqual((await where())[0], 'confirmNo', 'Nachfrage: Fokus auf „Abbrechen“');
  await page.click('#confirmNo');
  assert.deepEqual((await where())[0], 'w');
  // Tastaturbedienung: Der Fokus bleibt auf dem Knopf, mit sichtbarem Rahmen
  await page.focus('#keyBtn');
  await page.keyboard.press('Enter');
  assert.deepEqual(await where(), ['keyBtn', true]);
  noErrors(page);
  await page.context().close();
});

test('Farben: Trennung bei Impossible ist gelb, Auflösen ist rot', async () => {
  const page = await openPage(env, { clipboard: true });
  await page.click('#tab-impossible');
  await page.click('#startBtn');
  const sol = solution(4, 'de', 'impossible');
  await typeWord(page, sol[0]);
  await page.click('.w[data-w="1"]');
  assert.equal(await page.textContent('#hintLabel'), 'Trennung');
  await page.click('#hintBtn');
  assert.match(await page.textContent('#confirmText'), /Trennung zeigen\?/);
  await page.click('#confirmYes');
  let s = await state(page, K4, 'impossible');
  assert.deepEqual(s.cuts, [1]);
  assert.deepEqual(s.helped, [1]);
  assert.ok(await page.isVisible('.w[data-w="1"] .d.cut'));
  await typeWord(page, sol[1]);
  await page.click('#revealBtn');
  await page.click('#confirmYes');
  s = await state(page, K4, 'impossible');
  assert.equal(s.status, 'revealed');
  const exp = '🟩🟨' + '🟥'.repeat(sol.length - 2);
  assert.ok((await page.textContent('#result')).includes(exp));
  // Im Spiel bleibt das Ergebnis vollständig (oben), geteilt wird eine aufgelöste Stufe aber nicht
  await page.click('#result [data-act="share"]');
  const text = await page.evaluate(() => navigator.clipboard.readText());
  assert.deepEqual(text.split('\n').slice(0, 2), ['CIPHRO #4', 'Heute nicht geknackt 😅']);
  assert.ok(!text.includes(exp) && !/[🟩🟨🟥]/u.test(text));
  assert.match(text.split('\n')[2], /^Schaffst du's\? http:\/\/127\.0\.0\.1:\d+\/\?n=4$/);
  await page.context().close();
});

/* ------------------------------------------------------------ Alte Spielstände */
test('Alte Spielstände (v7) bleiben erhalten und werden behutsam ergänzt', async () => {
  const k2 = keyOf(2), k3 = keyOf(3);
  const e2 = puzzle(2, 'de', 'easy'), m2 = puzzle(2, 'de', 'mirror'), h3 = puzzle(3, 'de', 'hard'), en2 = puzzle(2, 'en', 'easy');
  const old = {
    v: 2, seenHelp: true, lang: 'de', theme: 'light', haptics: false, extra: 'bleibt',
    days: {
      [k2]: {
        easy: { sig: e2.sig, typed: e2.words.map(w => w.plain), hints: { 2: [0] }, hintCount: 1, cuts: [], status: 'solved', elapsed: 123456, given: [], doneOn: k2, startedOn: k2 },
        mirror: { sig: m2.sig, typed: m2.words.map(w => w.plain), hints: {}, hintCount: 0, cuts: [], status: 'revealed', elapsed: 50000, given: [0, 1], doneOn: k2 }
      },
      [k3]: { hard: { sig: h3.sig, typed: h3.words.map((w, i) => i === 0 ? w.plain.slice(0, 2) : ''), hints: {}, hintCount: 0, cuts: [], status: 'playing', elapsed: 42000, given: [] } }
    },
    daysEn: { [k2]: { easy: { sig: en2.sig, typed: en2.words.map(w => w.plain), hints: {}, hintCount: 0, cuts: [], status: 'solved', elapsed: 61000, given: [], doneOn: k2 } } }
  };
  const page = await openPage(env, { store: old, url: '?n=2&m=easy' });
  const res = await page.textContent('#result');
  assert.match(res, /2:03/, 'alte Zeit bleibt');
  const sq = e2.words.map((w, i) => i === 2 ? '🟨' : '🟩').join('');
  assert.ok(res.includes(sq), 'Tipp aus altem Stand wird gelb');
  const s = await store(page);
  assert.equal(s.extra, 'bleibt');
  assert.equal(s.theme, 'light');
  assert.equal(s.haptics, false);
  assert.equal(s.daysEn[k2].easy.elapsed, 61000);
  assert.equal(s.days[k3].hard.elapsed, 42000);
  assert.equal(s.days[k2].mirror.status, 'revealed');
  // Angefangenes Rätsel: Uhr steht, bis man weitermacht
  await page.goto(env.srv.url + '?n=3&m=hard');
  assert.ok(await page.isVisible('#pauseCard'));
  assert.match(await page.textContent('#pauseCard'), /0:42/);
  noErrors(page);
  await page.context().close();
});

test('Kaputter Spielstand wird gesichert statt stillschweigend überschrieben', async () => {
  const ctx = await env.browser.newContext({ locale: 'de-AT', timezoneId: 'Europe/Vienna', serviceWorkers: 'block' });
  await ctx.clock.install({ time: new Date('2026-10-24T10:00:00+02:00') });
  await ctx.addInitScript(() => { if (!localStorage.getItem('numfact.test.seeded')) { localStorage.setItem('numfact.v2', '{kaputt'); localStorage.setItem('numfact.test.seeded', '1'); } });
  const page = await ctx.newPage();
  await page.goto(env.srv.url);
  assert.equal(await page.evaluate(() => localStorage.getItem('numfact.v2.backup')), '{kaputt');
  await ctx.close();
});

/* ------------------------------------------------------------ Zeit */
test('Zeit: Dialoge und Pause halten die Uhr an und verdecken den Code', async () => {
  const page = await openPage(env);
  await page.click('#startBtn');
  await page.clock.runFor(10000);
  assert.equal(await timer(page), '0:10');
  await page.click('#helpBtn');
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('#board .words')).visibility), 'hidden');
  await page.clock.runFor(30000);
  await page.keyboard.press('Escape');
  assert.equal(await timer(page), '0:10');
  await page.clock.runFor(5000);
  assert.equal(await timer(page), '0:15');
  await page.click('#pauseBtn');
  assert.ok(await page.isVisible('#pauseCard'));
  assert.equal(await page.isVisible('#board'), false);
  assert.equal(await page.isVisible('#dock'), false);
  await page.clock.runFor(60000);
  assert.equal(await timer(page), '0:15');
  // Tippen während der Pause bewirkt nichts
  await page.keyboard.type('XYZ');
  assert.equal((await state(page, K4, 'easy')).typed.join(''), '');
  await page.click('#resumeBtn');
  await page.clock.runFor(3000);
  assert.equal(await timer(page), '0:18');
  noErrors(page);
  await page.context().close();
});

test('Zeit: Tab im Hintergrund pausiert, Neuladen behält die Zeit und startet pausiert', async () => {
  const page = await openPage(env);
  await page.click('#startBtn');
  await page.clock.runFor(12000);
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  await page.clock.runFor(120000);
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
  assert.ok(await page.isVisible('#pauseCard'), 'nach der Rückkehr ist der Code verdeckt');
  assert.equal(await timer(page), '0:12');
  await page.click('#resumeBtn');
  await page.clock.runFor(8000);
  await page.reload();
  await page.waitForSelector('#pauseCard:not([hidden])');
  const s = await state(page, K4, 'easy');
  assert.ok(s.elapsed >= 19000 && s.elapsed <= 21000, `gespeichert: ${s.elapsed}`);
  assert.equal(await timer(page), '0:20');
  await page.context().close();
});

test('Zeit: Stufenwechsel stoppt die alte Uhr, Rückkehr läuft weiter', async () => {
  const page = await openPage(env);
  await page.click('#startBtn');
  await page.clock.runFor(10000);
  await page.click('#tab-hard');
  await page.clock.runFor(30000);
  let s = await state(page, K4, 'easy');
  assert.ok(Math.abs(s.elapsed - 10000) < 600, `Easy: ${s.elapsed}`);
  await page.click('#tab-easy');
  assert.equal(await page.isVisible('#pauseCard'), false);
  await page.clock.runFor(5000);
  assert.equal(await timer(page), '0:15');
  await page.context().close();
});

test('Zeit: zweiter Tab übernimmt, der erste pausiert, keine doppelte Zeit', async () => {
  const a = await openPage(env);
  await a.click('#startBtn');
  await a.clock.runFor(5000);
  const b = await openPage(env, { context: a.context() });
  assert.ok(await b.isVisible('#pauseCard'), 'neuer Tab beginnt pausiert');
  await b.click('#resumeBtn');
  await a.waitForSelector('#pauseCard:not([hidden])');
  assert.match(await a.textContent('#pauseCard'), /anderen Tab/);
  await b.clock.runFor(4000);
  await b.click('#pauseBtn');
  const s = await state(b, K4, 'easy');
  assert.ok(s.elapsed >= 8500 && s.elapsed <= 9800, `gesamt: ${s.elapsed}`);
  await a.context().close();
});

test('Zeit: Ergebnis, Stufen-Reiter, Teilen und Statistik zeigen dieselbe Zeit', async () => {
  const page = await openPage(env, { clipboard: true });
  await page.click('#startBtn');
  const sol = solution(4, 'de', 'easy');
  for (const w of sol.slice(0, -1)) await typeWord(page, w);
  await page.clock.runFor(83400);
  await typeWord(page, sol[sol.length - 1]);
  const t = await timer(page);
  assert.match(t, /^1:2\d$/);
  // Ergebnis, Teilen und Statistik auf Hundertstel, Uhr und Reiter in ganzen Sekunden (abgeschnitten, nicht gerundet)
  const exact = (await page.textContent('#result .res-time')).trim();
  assert.match(exact, /^1:2\d,\d\d$/);
  assert.ok(exact.startsWith(t + ','), exact + ' passt zu ' + t);
  const ms = await page.evaluate(() => JSON.parse(localStorage.getItem('numfact.v2')).days[NF.keyOfNumber(4)].easy.elapsed);
  const cs = Math.floor(ms / 10);
  assert.equal(exact, `${Math.floor(cs / 6000)}:${String(Math.floor(cs / 100) % 60).padStart(2, '0')},${String(cs % 100).padStart(2, '0')}`);
  assert.ok((await page.textContent('#tab-easy')).includes(t));
  await page.click('#result [data-act="share"]');
  const text = await page.evaluate(() => navigator.clipboard.readText());
  assert.ok(text.startsWith(`CIPHRO #4 · Easy ⏱ ${exact}\n`), text);
  await page.click('#statsBtn');
  assert.ok((await page.textContent('#statsBody .table')).includes(exact));
  await page.context().close();
});

/* ------------------------------------------------------------ Teilen */
test('Teilen: nur gelöste Stufen, drei Zeilen bei einer, eine Zeile je Stufe bei mehreren, Archiv, Englisch, nie die Lösung', async () => {
  const page = await openPage(env, { clipboard: true });
  const read = async () => { await page.click('#result [data-act="share"]'); return page.evaluate(() => navigator.clipboard.readText()); };
  const noSolution = (text, n) => {
    const words = Object.values(NF.MODES).flatMap(m => solution(n, 'de', m.id)).filter(w => w.length >= 4);
    const upper = ' ' + text.toUpperCase().replace(/[^A-ZÄÖÜß]+/g, ' ') + ' ';
    words.forEach(w => assert.ok(!upper.includes(` ${w} `), `Lösung im Teilen-Text: ${w}`));
  };
  await page.click('#startBtn');
  for (const w of solution(4, 'de', 'easy')) await typeWord(page, w);
  let text = await read();
  let lines = text.split('\n');
  assert.equal(lines.length, 3);
  assert.match(lines[0], /^CIPHRO #4 · Easy ⏱ \d+:\d\d,\d\d$/);
  assert.match(lines[1], /^(🟩|🟨|🟥)+$/u);
  assert.match(lines[2], /^Schlägst du meine Zeit\? http:\/\/127\.0\.0\.1:\d+\/\?n=4&m=easy$/);
  noSolution(text, 4);
  // zweite Stufe gelöst: je Stufe eine Zeile mit der Zeit und darunter die Kästchen allein (kein Umbruch am Handy)
  await page.click('#result [data-act="next"]');
  await page.click('#startBtn');
  for (const w of solution(4, 'de', 'hard')) await typeWord(page, w);
  text = await read();
  lines = text.split('\n');
  assert.equal(lines.length, 6, text);
  assert.equal(lines[0], 'CIPHRO #4');
  assert.match(lines[1], /^Easy ⏱ \d+:\d\d,\d\d$/);
  assert.match(lines[2], /^(🟩|🟨|🟥)+$/u);
  assert.match(lines[3], /^Hard ⏱ \d+:\d\d,\d\d$/);
  assert.match(lines[4], /^(🟩|🟨|🟥)+$/u);
  assert.match(lines[5], /^Schlägst du meine Zeiten\? http:\/\/127\.0\.0\.1:\d+\/\?n=4$/);
  const twoSolved = text;
  // dritte Stufe aufgelöst: taucht im geteilten Text gar nicht auf, das Ergebnis im Spiel zeigt sie aber
  await page.click('#result [data-act="next"]');
  await page.click('#startBtn');
  await page.click('#revealBtn');
  await page.click('#confirmYes');
  assert.ok(await page.isVisible('#result'));
  text = await read();
  assert.equal(text, twoSolved, 'aufgelöste Stufe darf nicht geteilt werden');
  assert.ok(!/Mirror|aufgelöst|🟥🟥🟥/.test(text));
  noSolution(text, 4);
  // Archiv, eine Stufe
  await page.goto(env.srv.url + '?n=2&m=mirror');
  await page.click('#startBtn');
  for (const w of solution(2, 'de', 'mirror')) await typeWord(page, w);
  text = await read();
  assert.match(text.split('\n')[0], /^CIPHRO #2 \(Archiv\) · Mirror ⏱/);
  assert.match(text, /\?n=2&m=mirror$/);
  await page.context().close();
  // nichts gelöst: kurze Herausforderung ohne Kästchen; danach eine gelöste Stufe neben einer aufgelösten: drei Zeilen
  const p2 = await openPage(env, { clipboard: true });
  await p2.click('#startBtn');
  await p2.click('#revealBtn');
  await p2.click('#confirmYes');
  await p2.click('#result [data-act="share"]');
  text = await p2.evaluate(() => navigator.clipboard.readText());
  lines = text.split('\n');
  assert.equal(lines.length, 3, text);
  assert.equal(lines[0], 'CIPHRO #4');
  assert.equal(lines[1], 'Heute nicht geknackt 😅');
  assert.match(lines[2], /^Schaffst du's\? http:\/\/127\.0\.0\.1:\d+\/\?n=4$/);
  assert.ok(!/[🟩🟨🟥]/u.test(text));
  noSolution(text, 4);
  await p2.click('#result [data-act="next"]');
  await p2.click('#startBtn');
  for (const w of solution(4, 'de', 'hard')) await typeWord(p2, w);
  await p2.click('#result [data-act="share"]');
  text = await p2.evaluate(() => navigator.clipboard.readText());
  lines = text.split('\n');
  assert.equal(lines.length, 3, text);
  assert.match(lines[0], /^CIPHRO #4 · Hard ⏱ \d+:\d\d,\d\d$/);
  assert.match(lines[2], /\?n=4&m=hard$/);
  await p2.context().close();
  // Englisch: eine Stufe und nichts gelöst
  const en = await openPage(env, { clipboard: true, locale: 'en-GB' });
  await en.click('#startBtn');
  for (const w of solution(4, 'en', 'easy')) await typeWord(en, w);
  await en.click('#result [data-act="share"]');
  const t2 = await en.evaluate(() => navigator.clipboard.readText());
  assert.match(t2.split('\n')[2], /^Can you beat my time\? http:\/\/127\.0\.0\.1:\d+\/en\/\?n=4&m=easy$/);
  await en.context().close();
  const en2 = await openPage(env, { clipboard: true, locale: 'en-GB' });
  await en2.click('#startBtn');
  await en2.click('#revealBtn');
  await en2.click('#confirmYes');
  await en2.click('#result [data-act="share"]');
  const t3 = (await en2.evaluate(() => navigator.clipboard.readText())).split('\n');
  assert.deepEqual(t3.slice(0, 2), ['CIPHRO #4', 'Not cracked today 😅']);
  assert.match(t3[2], /^Can you crack it\? http:\/\/127\.0\.0\.1:\d+\/en\/\?n=4$/);
  await en2.context().close();
});

test('Teilen: am Handy über das Teilen-Menü des Geräts', async () => {
  const page = await openPage(env, { mobile: true, init: () => { navigator.share = async d => { window.__shared = d; }; } });
  await page.click('#startBtn');
  for (const w of solution(4, 'de', 'easy')) await typeWord(page, w);
  await page.click('#result [data-act="share"]');
  const shared = await page.evaluate(() => window.__shared);
  assert.ok(shared && /^CIPHRO #4 · Easy/.test(shared.text));
  await page.context().close();
});

/* ------------------------------------------------------------ Statistik und Serie */
test('Statistik: Bestzeit nur ohne Hilfe, Archiv zählt nicht für die Serie', async () => {
  const k2 = keyOf(2), k3 = keyOf(3), k4 = keyOf(4);
  const mk = (n, mode, extra) => { const p = puzzle(n, 'de', mode); return { sig: p.sig, typed: p.words.map(w => w.plain), hints: {}, hintCount: 0, cuts: [], status: 'solved', elapsed: 60000, given: [], helped: [], ...extra }; };
  const st = { ...SEEN, days: {
    [k2]: { easy: mk(2, 'easy', { doneOn: k4, startedOn: k4, elapsed: 30000 }) },               // Archiv: zählt nicht für die Serie
    [k3]: { easy: mk(3, 'easy', { doneOn: k3, startedOn: k3, elapsed: 90000 }), hard: mk(3, 'hard', { doneOn: k3, hintCount: 1, helped: [0], hints: { 0: [1] }, elapsed: 10000 }) },
    [k4]: { easy: mk(4, 'easy', { doneOn: k4, startedOn: k4, elapsed: 45000 }) }
  } };
  const page = await openPage(env, { store: st });
  await page.click('#statsBtn');
  const nums = await page.$$eval('#statsBody .stats .n', els => els.map(e => e.textContent));
  assert.deepEqual(nums, ['3', '2', '2', '4']);   // Rätseltage, Serie, beste Serie, Codes
  const table = await page.$$eval('#statsBody .table span', els => els.map(e => e.textContent));
  const row = name => table.slice(table.indexOf(name), table.indexOf(name) + 4);
  assert.deepEqual(row('Easy'), ['Easy', '3', '3', '0:30,00']);
  assert.deepEqual(row('Hard'), ['Hard', '1', '0', '–']);
  await page.context().close();
});

test('Serie: kurz vor Mitternacht angefangen, danach gelöst, zählt noch für den Tag', async () => {
  const page = await openPage(env, { time: '2026-10-24T23:59:40+02:00' });
  await page.click('#startBtn');
  const sol = solution(4, 'de', 'easy');
  for (const w of sol.slice(0, -1)) await typeWord(page, w);
  await page.clock.runFor(30000);
  assert.ok(await page.isVisible('#newday'), 'neuer Tag wird angekündigt');
  await typeWord(page, sol[sol.length - 1]);
  const s = await state(page, K4, 'easy');
  assert.equal(s.doneOn, '2026-10-25');
  await page.click('#statsBtn');
  const nums = await page.$$eval('#statsBody .stats .n', els => els.map(e => e.textContent));
  assert.equal(nums[1], '1');
  await page.keyboard.press('Escape');
  await page.click('#newdayBtn');
  assert.equal(await issueNumber(page), 5);
  await page.context().close();
});

test('Neuer Tag: Wer die Seite vom Vortag wieder öffnet, landet beim neuen Rätsel, außer mitten im Spiel', async () => {
  const back = p => p.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange'));
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange'));
  });
  // Easy gestern gelöst, Seite über Nacht offen gelassen
  let page = await openPage(env, { time: '2026-10-24T23:50:00+02:00' });
  await page.click('#startBtn');
  for (const w of solution(4, 'de', 'easy')) await typeWord(page, w);
  await page.clock.runFor(11 * 60 * 1000);
  await back(page);
  assert.equal(await issueNumber(page), 5, 'neues Rätsel ohne Suchen');
  assert.match(await page.textContent('#toast'), /Neuer Tag, neues Rätsel: #5/);
  assert.equal(await page.isVisible('#newday'), false);
  assert.equal(await page.isVisible('#archiveBar'), false);
  noErrors(page);
  await page.context().close();
  // Mitten im Rätsel: nichts wird weggezogen, der Hinweis bleibt
  page = await openPage(env, { time: '2026-10-24T23:50:00+02:00' });
  await page.click('#startBtn');
  await typeWord(page, solution(4, 'de', 'easy')[0]);
  await page.clock.runFor(11 * 60 * 1000);
  await back(page);
  assert.equal(await issueNumber(page), 4);
  assert.ok(await page.isVisible('#newday'));
  await page.context().close();
  // Archiv: Knopf sagt deutlich, wohin er führt
  page = await openPage(env, { url: '?n=2' });
  assert.equal((await page.textContent('#backToday')).trim(), 'Zum heutigen Rätsel');
  await page.click('#backToday');
  assert.equal(await issueNumber(page), 4);
  await page.context().close();
});

test('Gelöste Wörter zeigen nur noch das Wort, die Zahlen darüber verschwinden', async () => {
  const page = await openPage(env);
  await page.click('#tab-hard');
  await page.click('#startBtn');
  const sol = solution(4, 'de', 'hard');
  await typeWord(page, sol[0]);
  const look = await page.evaluate(() => {
    const vis = sel => getComputedStyle(document.querySelector(sel)).visibility;
    const w = document.querySelector('.w[data-w="0"]'), lr = w.querySelector('.lr').getBoundingClientRect(), r = w.getBoundingClientRect();
    return { solved: vis('.w[data-w="0"] .dr'), open: vis('.w[data-w="1"] .dr'), centred: Math.abs((lr.top + lr.bottom) / 2 - (r.top + r.bottom) / 2) < 2 };
  });
  assert.deepEqual(look, { solved: 'hidden', open: 'visible', centred: true });
  // Auflösen: auch aufgelöste Wörter ohne Zahlen
  await page.click('#revealBtn');
  await page.click('#confirmYes');
  assert.equal(await page.evaluate(() => [...document.querySelectorAll('.w .dr')].every(d => getComputedStyle(d).visibility === 'hidden')), true);
  noErrors(page);
  await page.context().close();
});

test('Gelöste Rätsel öffnen sich ohne Zahlen-Animation, nur frisch gelöste Wörter blenden sanft über', async () => {
  const page = await openPage(env, { motion: true });
  await page.click('#startBtn');
  const sol = solution(4, 'de', 'easy');
  await typeWord(page, sol[0]);
  const fresh = await page.evaluate(() => getComputedStyle(document.querySelector('.w[data-w="0"] .dr')).transitionDuration);
  assert.notEqual(fresh.replace(/0s,?\s*/g, ''), '', 'beim frischen Lösen gibt es einen Übergang');
  for (const w of sol.slice(1)) await typeWord(page, w);
  await page.click('#tab-hard');
  await page.click('#tab-easy');
  const reopened = await page.evaluate(() => [...document.querySelectorAll('.w .dr')].map(d => { const c = getComputedStyle(d); return c.visibility + '/' + c.opacity + '/' + c.transitionDuration; }));
  assert.ok(reopened.every(x => x === 'hidden/0/0s'), reopened.join(' '));
  noErrors(page);
  await page.context().close();
});

test('Schnell tippen: nach einem vollen, falschen Wort geht es im nächsten weiter; Antippen und Überschreiben bleibt', async () => {
  let page = await openPage(env);
  await page.click('#startBtn');
  const typed = async () => (await state(page, K4, 'easy')).typed;
  await page.keyboard.type('EIX');                       // EIN mit Tippfehler: Wort voll und rot
  assert.ok(await page.isVisible('.w[data-w="0"].bad'));
  await page.keyboard.type('ZU');                        // wer weitertippt, meint das nächste Wort
  assert.deepEqual((await typed()).slice(0, 2), ['EIX', 'ZU']);
  assert.ok(await page.isVisible('#coach'), 'Hinweis zum Korrigieren erscheint');
  await page.click('.c[data-w="0"][data-i="2"]');        // Kästchen antippen und überschreiben
  await page.keyboard.type('N');
  assert.equal((await typed())[0], 'EIN');
  assert.equal(await page.isVisible('#coach'), false, 'Hinweis verschwindet, wenn das Wort stimmt');
  assert.equal(await page.getAttribute('.w[data-w="1"]', 'aria-current'), 'true', 'weiter im angefangenen Wort');
  await page.keyboard.type('CKERWUERFEL');
  assert.equal((await typed())[1], 'ZUCKERWUERFEL');
  // Antippen des letzten Kästchens eines vollen, falschen Worts: Überschreiben, nicht springen
  await page.keyboard.type('NEUTRONENSTERX');
  await page.click('.c[data-w="2"][data-i="13"]');
  await page.keyboard.type('Q');
  assert.equal((await typed())[2], 'NEUTRONENSTERQ');
  assert.equal(await page.getAttribute('.w[data-w="2"]', 'aria-current'), 'true');
  await page.context().close();
});

// Playwright kennt keine Umlaut-Tasten: so, wie eine deutsche Tastatur die Taste meldet
const umlautKey = (pg, k) => pg.evaluate(k => (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })), k);

test('Ab #9 nur 26 Buchstaben: Tastatur ohne Ä Ö Ü ß, Sätze ohne Umlaute; das Archiv bis #8 bleibt wie erschienen', async () => {
  const page = await openPage(env, { time: '2026-10-29T10:00:00+01:00' });
  assert.equal(await issueNumber(page), 9);
  const keys = await page.$$eval('#kb .k[data-k]', ks => ks.map(k => k.dataset.k).filter(k => k.length === 1).join(''));
  assert.equal([...keys].sort().join(''), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'genau 26 Buchstabentasten');
  // Kein Umlaut-Hinweis auf der Startkarte, in keiner Stufe
  for (const m of ['easy', 'hard', 'mirror', 'impossible']) {
    await page.click(`#tab-${m}`);
    assert.equal(await page.isVisible('#startCard .note'), false, m);
  }
  // Mirror #9 lösen wie ein Mensch: nur A–Z
  await page.click('#tab-mirror');
  await page.click('#startBtn');
  const sol = solution(9, 'de', 'mirror');
  sol.forEach(w => assert.match(w, /^[A-Z]+$/));
  for (const w of sol) await typeWord(page, w);
  await page.waitForSelector('#result:not([hidden])');
  const s = await state(page, '2026-10-29', 'mirror');
  assert.equal(s.status, 'solved');
  // Anleitung sagt es in einem Satz, deutscher Titel und deutsche Zeile über der Anleitung
  await page.click('#helpBtn');
  const help = (await page.textContent('#helpBody')).replace(/\u00a0/g, ' ');
  assert.match(help, /Es gibt nur die 26 Buchstaben A bis Z, keine Umlaute und kein ß\./);
  assert.doesNotMatch(help, /27/);
  assert.match(await page.textContent('#helpBody .eyebrow'), /^Das tägliche Zahlenrätsel$/, 'deutsche Anleitung ohne englischen Spruch');
  assert.equal(await page.title(), 'CIPHRO · Rätsel des Tages: Zahlencode knacken, Fakt entdecken');
  await page.keyboard.press('Escape');
  noErrors(page);
  await page.context().close();
  // Archiv #8 (KÄNGURUS KÖNNEN …): auch dort nur 26 Tasten, Umlaute wie im Kreuzworträtsel
  const old = await openPage(env, { time: '2026-10-29T10:00:00+01:00', url: '?n=8&m=mirror' });
  assert.equal(await issueNumber(old), 8);
  assert.equal(await old.$$eval('#kb .k[data-k="Ä"], #kb .k[data-k="ß"]', k => k.length), 0, 'keine Umlaut-Tasten, auch im Archiv');
  assert.match((await old.textContent('#startCard .note')).replace(/\u00a0/g, ' '), /wie im Kreuzworträtsel als AE, OE, UE und SS/);
  await old.click('#startBtn');
  await old.keyboard.type('K');
  await umlautKey(old, 'ä');
  await old.keyboard.type('NGURUS');
  const o = await state(old, '2026-10-28', 'mirror');
  assert.equal(o.typed[0], 'KAENGURUS');
  assert.ok(await old.isVisible('.w[data-w="0"].ok'));
  noErrors(old);
  await old.context().close();
});

test('Spielstände von #1–#8 mit Umlauten werden auf A–Z umgeschrieben: gelöst bleibt gelöst, Angefangenes bleibt an seiner Stelle', async () => {
  const k4 = keyOf(4), k8 = keyOf(8);
  const e4 = puzzle(4, 'de', 'easy'), m8 = puzzle(8, 'de', 'mirror');
  assert.equal(e4.words[1].plain, 'ZUCKERWUERFEL');
  // So waren die Stände bis 28.10.2026 gespeichert: Ä, Ö, Ü, ß als eigene Buchstaben
  const oldSig = p => p.words.map(w => NF.symStr(w.show)).join(' ');
  const old8 = NF.symStr(m8.words[0].show);                  // KÄNGURUS
  const store0 = { v: 2, seenHelp: true, lang: 'de', days: {
    [k4]: { easy: { sig: oldSig(e4), typed: oldSig(e4).split(' '), hints: { 1: [8] }, hintCount: 1, cuts: [], status: 'solved', elapsed: 95000, given: [], helped: [1], doneOn: k4 } },
    [k8]: { mirror: { sig: oldSig(m8), typed: [old8.slice(0, 1) + '_' + old8.slice(2, 4)], hints: { 0: [3] }, hintCount: 1, cuts: [], status: 'playing', elapsed: 30000, given: [], helped: [0] } }
  }, daysEn: {} };
  assert.equal(store0.days[k4].easy.typed[1], 'ZUCKERWÜRFEL');
  const page = await openPage(env, { time: '2026-10-29T10:00:00+01:00', store: store0, url: '?n=4&m=easy' });
  assert.match(await page.textContent('#result'), /1:35/, 'gelöstes Rätsel bleibt gelöst, Zeit bleibt');
  let s = await store(page);
  assert.equal(s.days[k4].easy.status, 'solved');
  assert.deepEqual(s.days[k4].easy.typed, Array.from(e4.words, w => w.plain));
  assert.deepEqual(s.days[k4].easy.hints[1], [9], 'Tipp auf dem R nach dem Ü wandert mit');
  // angefangenes #8: K _ N G (Ä leer) → K _ _ N G, Tipp auf dem G wandert mit
  await page.goto(env.srv.url + '?n=8&m=mirror');
  s = await store(page);
  assert.equal(s.days[k8].mirror.sig, m8.sig);
  assert.equal(s.days[k8].mirror.typed[0], 'K__NG');
  assert.deepEqual(s.days[k8].mirror.hints[0], [4]);
  assert.match(await page.textContent('#pauseCard'), /0:30/);
  noErrors(page);
  await page.context().close();
});

test('Archivleiste ist kurz und der Knopf passt daneben; das Ergebnis sagt, dass Archivrätsel nicht für die Serie zählen', async () => {
  let page = await openPage(env, { url: '?n=2&m=easy', width: 412, height: 800 });
  assert.equal((await page.textContent('#archiveText')).trim(), 'Archiv: #2 vom Do., 22. Okt.');
  const h = await page.evaluate(() => Math.round(document.getElementById('archiveBar').getBoundingClientRect().height));
  assert.ok(h <= 52, `Archivleiste ${h} px hoch`);
  await page.click('#startBtn');
  for (const w of solution(2, 'de', 'easy')) await typeWord(page, w);
  assert.match(await page.textContent('#result'), /Archivrätsel zählen nicht für die Serie\./);
  assert.doesNotMatch(await page.textContent('#result'), /Deine Serie/);
  await page.context().close();
  // Rätsel von heute: Serie statt Archiv-Hinweis; Englisch
  page = await openPage(env);
  await page.click('#startBtn');
  for (const w of solution(4, 'de', 'easy')) await typeWord(page, w);
  assert.match(await page.textContent('#result'), /Deine Serie: 1 Tag/);
  assert.doesNotMatch(await page.textContent('#result'), /Archivrätsel/);
  await page.context().close();
  page = await openPage(env, { url: '?n=2&m=easy', locale: 'en-GB' });
  await page.click('#startBtn');
  for (const w of solution(2, 'en', 'easy')) await typeWord(page, w);
  assert.match(await page.textContent('#result'), /Archive puzzles do not count towards your streak\./);
  await page.context().close();
});

test('Einstellungen erklären „System“, Impossible ermuntert zum Ausprobieren', async () => {
  let page = await openPage(env);
  await page.click('#settingsBtn');
  assert.match(await page.textContent('#settingsBody'), /System: hell oder dunkel, je nachdem, wie dein Handy oder Computer eingestellt ist/);
  await page.keyboard.press('Escape');
  await page.click('#tab-impossible');
  assert.match(await page.textContent('#startCard'), /Probier ruhig Buchstaben in den Kästchen aus/);
  await page.context().close();
  page = await openPage(env, { locale: 'en-GB' });
  await page.click('#settingsBtn');
  assert.match(await page.textContent('#settingsBody'), /System: light or dark, matching the setting on your phone or computer/);
  await page.context().close();
});

/* ------------------------------------------------------------ Umzug nach ciphro.eu
   Die alte Adresse (gr3hab.github.io/numfact) schickt den Spielstand im Anker mit: #import=<Base64url von JSON>. */
const packMoved = st => '#import=' + Buffer.from(JSON.stringify(st), 'utf8').toString('base64url');
function solvedState(n, mode, lang = 'de', extra = {}) {
  const p = puzzle(n, lang, mode), k = keyOf(n);
  return { sig: p.sig, typed: p.words.map(w => w.plain), hints: {}, hintCount: 0, cuts: [], status: 'solved', elapsed: 83000, given: [], helped: [], startedOn: k, doneOn: k, ...extra };
}
function playingState(n, mode, lang = 'de') {
  const p = puzzle(n, lang, mode);
  return { sig: p.sig, typed: p.words.map((w, i) => i === 0 ? w.plain.slice(0, 2) : ''), hints: {}, hintCount: 0, cuts: [], status: 'playing', elapsed: 5000, given: [], helped: [], startedOn: keyOf(n) };
}
const oldStore = () => ({
  v: 2, seenHelp: true, lang: 'de', theme: 'dark', haptics: false, easyKey: false, coach: { first: true },
  days: { [keyOf(2)]: { easy: solvedState(2, 'easy') }, [keyOf(3)]: { easy: solvedState(3, 'easy'), hard: solvedState(3, 'hard') }, [K4]: { hard: playingState(4, 'hard') } },
  daysEn: { [keyOf(3)]: { easy: solvedState(3, 'easy', 'en') } }
});

test('Umzug: Spielstand von der alten Adresse kommt mit, Anker verschwindet, einmal ein Hinweis', async () => {
  const page = await openPage(env, { store: null, url: '?n=4&m=hard' + packMoved(oldStore()) });
  assert.equal(await page.evaluate(() => location.hash), '', 'Anker sofort aus der Adresse entfernt');
  assert.equal(await page.evaluate(() => document.getElementById('introDlg').open), false, 'kennt das Spiel schon: kein Einstieg');
  assert.ok(await page.isVisible('#notice'));
  assert.equal((await page.textContent('#noticeText')).trim(), 'NUMIGMA heißt jetzt CIPHRO. Dein Spielstand ist mitgekommen.');
  const s = await store(page);
  assert.equal(s.moved, true);
  assert.equal(s.days[keyOf(3)].hard.status, 'solved');
  assert.equal(s.daysEn[keyOf(3)].easy.status, 'solved');
  assert.deepEqual([s.theme, s.haptics, s.easyKey, s.coach.first], ['dark', false, false, true], 'Einstellungen kommen mit');
  assert.equal(await page.evaluate(() => document.documentElement.getAttribute('data-theme')), 'dark');
  // Angefangenes Hard von #4 geht dort weiter, wo es war
  assert.equal(await page.getAttribute('#tab-hard', 'aria-selected'), 'true');
  assert.equal(s.days[K4].hard.typed[0], solution(4, 'de', 'hard')[0].slice(0, 2));
  // Serie: #2 und #3 gelöst, heute (#4) noch nicht → 2 Tage
  await page.click('#statsBtn');
  const tiles = await page.$$eval('#statsBody .n', ns => ns.map(n => n.nextElementSibling.textContent + '=' + n.textContent));
  assert.ok(tiles.includes('Serie=2'), JSON.stringify(tiles));
  await page.keyboard.press('Escape');
  // Neu laden: kein Hinweis mehr, Stand bleibt
  await page.reload();
  await page.waitForFunction(() => document.querySelector('#issue').textContent);
  assert.equal(await page.isVisible('#notice'), false);
  assert.equal((await store(page)).days[keyOf(3)].hard.status, 'solved');
  noErrors(page);
  await page.context().close();
});

test('Umzug: Wer auf ciphro.eu schon gespielt hat, behält seinen Stand; von alt kommt nur, was fehlt oder weiter ist', async () => {
  const local = {
    v: 2, seenHelp: true, theme: 'light', haptics: true, coach: {},
    days: { [keyOf(3)]: { easy: playingState(3, 'easy') }, [K4]: { hard: solvedState(4, 'hard', 'de', { elapsed: 42000 }) } }, daysEn: {}
  };
  const page = await openPage(env, { store: local, url: packMoved(oldStore()) });
  const s = await store(page);
  assert.equal(s.days[keyOf(3)].easy.status, 'solved', 'alt gelöst schlägt neu angefangen');
  assert.equal(s.days[keyOf(3)].hard.status, 'solved', 'fehlende Stufe kommt dazu');
  assert.equal(s.days[K4].hard.status, 'solved', 'neu gelöst bleibt gelöst');
  assert.equal(s.days[K4].hard.elapsed, 42000, 'neue Zeit bleibt');
  assert.equal(s.days[keyOf(2)].easy.status, 'solved', 'fehlender Tag kommt dazu');
  // „light“ ist eine eigene Wahl und bleibt; Vibration „an“ ist nur der Standard, da gewinnt „aus“ von der alten Adresse
  assert.deepEqual([s.theme, s.haptics, s.easyKey, s.coach.first], ['light', false, false, true], 'eigene Einstellungen bleiben, Standardwerte und fehlende kommen von alt');
  assert.match(await page.textContent('#noticeText'), /Spielstand ist mitgekommen/);
  await page.context().close();
  // Zweites Mal über die alte Adresse (z. B. altes Lesezeichen): nichts geht verloren, kein Hinweis mehr
  const again = await openPage(env, { store: { ...local, moved: true, days: { ...local.days, [keyOf(5)]: { easy: solvedState(5, 'easy') } } }, url: packMoved(oldStore()) });
  const s2 = await store(again);
  assert.equal(s2.days[keyOf(5)].easy.status, 'solved');
  assert.equal(s2.days[keyOf(3)].easy.status, 'solved');
  assert.equal(await again.isVisible('#notice'), false);
  assert.equal(await again.evaluate(() => location.hash), '');
  await again.context().close();
});

test('Umzug: englischer Link, alter Link ohne Spielstand und kaputter Anker', async () => {
  let page = await openPage(env, { store: null, url: 'en/?n=3&m=easy' + packMoved(oldStore()) });
  assert.equal((await page.textContent('#noticeText')).trim(), 'NUMIGMA is now CIPHRO. Your progress came with you.');
  assert.match(await page.textContent('#issue'), /#3\b/, 'Archivlink bleibt erhalten');
  assert.equal(await page.evaluate(() => location.pathname + location.search + location.hash), '/en/?n=3&m=easy');
  await page.context().close();
  // Neu: alter Link, aber dort nie gespielt → Hinweis auf den neuen Namen, normaler Einstieg
  page = await openPage(env, { store: null, url: '#moved' });
  assert.equal((await page.textContent('#noticeText')).trim(), 'NUMIGMA heißt jetzt CIPHRO. Neue Adresse: ciphro.eu');
  assert.equal(await page.evaluate(() => document.getElementById('introDlg').open), true);
  assert.equal(await page.evaluate(() => location.hash), '');
  await page.context().close();
  // Kaputt: nichts überschreiben, ehrlich sagen
  const local = { v: 2, seenHelp: true, days: { [keyOf(3)]: { easy: solvedState(3, 'easy') } }, daysEn: {} };
  page = await openPage(env, { store: local, url: '#import=bm9wZQ' });
  assert.match(await page.textContent('#noticeText'), /ließ sich leider nicht übernehmen/);
  const s = await store(page);
  assert.equal(s.days[keyOf(3)].easy.status, 'solved');
  assert.equal(s.moved, undefined);
  noErrors(page);
  await page.context().close();
});

test('Umzug: ciphro.eu vorher schon geöffnet (nur Standardwerte) – Hell/Dunkel, Vibration und Easy-Zahlen kommen von alt', async () => {
  // So sieht der Speicher aus, wenn jemand ciphro.eu einmal geöffnet hat, ohne etwas einzustellen
  const local = { v: 2, seenHelp: true, theme: 'system', haptics: true, coach: {}, days: {}, daysEn: {} };
  const page = await openPage(env, { store: local, url: packMoved(oldStore()) });
  const s = await store(page);
  assert.deepEqual([s.theme, s.haptics, s.easyKey], ['dark', false, false]);
  assert.equal(await page.evaluate(() => document.documentElement.getAttribute('data-theme')), 'dark');
  assert.equal(s.days[keyOf(3)].hard.status, 'solved');
  await page.context().close();
});

/* ------------------------------------------------------------ Serie beim Teilen */
test('Teilen: Serie ab 2 Tagen in Folge, nicht bei 1 Tag und nicht im Archiv, auch auf Englisch', async () => {
  const days = n => Object.fromEntries(n.map(i => [keyOf(i), { easy: solvedState(i, 'easy') }]));
  const read = async page => { await page.click('#result [data-act="share"]'); return page.evaluate(() => navigator.clipboard.readText()); };
  // #2 und #3 am jeweiligen Tag gelöst, heute #4 gelöst → 3 Tage
  let page = await openPage(env, { clipboard: true, store: { ...SEEN, days: days([2, 3]) } });
  await page.click('#startBtn');
  for (const w of solution(4, 'de', 'easy')) await typeWord(page, w);
  let lines = (await read(page)).split('\n');
  assert.equal(lines.length, 4, lines.join('\n'));
  assert.equal(lines[2], '🔥 Serie: 3 Tage');
  assert.match(lines[3], /^Schlägst du meine Zeit\?/);
  // dasselbe Archivrätsel (#3) geteilt: keine Serie
  await page.goto(env.srv.url + '?n=3&m=easy');
  await page.waitForSelector('#result:not([hidden])');
  lines = (await read(page)).split('\n');
  assert.match(lines[0], /\(Archiv\)/);
  assert.ok(!lines.some(l => l.includes('🔥')), lines.join('\n'));
  await page.context().close();
  // nur heute gelöst: 1 Tag, keine Zeile
  page = await openPage(env, { clipboard: true });
  await page.click('#startBtn');
  for (const w of solution(4, 'de', 'easy')) await typeWord(page, w);
  assert.ok(!(await read(page)).includes('🔥'));
  await page.context().close();
  // Englisch
  page = await openPage(env, { clipboard: true, locale: 'en-GB', store: { ...SEEN, daysEn: Object.fromEntries([2, 3].map(i => [keyOf(i), { easy: solvedState(i, 'easy', 'en') }])) } });
  await page.click('#startBtn');
  for (const w of solution(4, 'en', 'easy')) await typeWord(page, w);
  lines = (await read(page)).split('\n');
  assert.equal(lines[2], '🔥 Streak: 3 days');
  assert.match(lines[0], /^CIPHRO #4 · Easy ⏱ \d+:\d\d\.\d\d$/);
  noErrors(page);
  await page.context().close();
});

/* ------------------------------------------------------------ Spielstand mitnehmen und als App installieren (12.12.2026)
   Ervin wünscht sich Konten und eine richtige App. Ohne Konto und ohne Server: Der Spielstand reist in einem Link (#mit=…),
   den man auf dem anderen Gerät öffnet oder in den Einstellungen einfügt. Die Antwort zum Mitzählen reist nie mit. */
const packMove = st => '#mit=' + Buffer.from(JSON.stringify(st), 'utf8').toString('base64url');
async function moveLinkFrom(page) {
  await page.click('#settingsBtn');
  await page.click('#settingsBody [data-act="moveLink"]');
  await page.waitForFunction(() => document.getElementById('moveMsg').textContent.length > 0);
  return page.evaluate(() => navigator.clipboard.readText());
}

test('Spielstand mitnehmen: Link erstellen, auf dem anderen Gerät öffnen, alles zusammengeführt, Zählen bleibt aus', async () => {
  // Gerät A: #3 gelöst, Einstellungen gewählt, dem Zählen zugestimmt
  const a = { v: 2, seenHelp: true, theme: 'dark', haptics: false, easyKey: false, count: true, countV: 2, coach: { first: true },
    days: { [keyOf(3)]: { easy: solvedState(3, 'easy'), hard: solvedState(3, 'hard') } }, daysFr: { [keyOf(2)]: { easy: solvedState(2, 'easy', 'fr') } } };
  const pa = await openPage(env, { store: a, clipboard: true });
  const link = await moveLinkFrom(pa);
  assert.match(link, /^http:\/\/127\.0\.0\.1:\d+\/#mit=z[A-Za-z0-9_-]+$/, 'gepackter Link auf dieselbe Seite');
  assert.ok(link.length < 3000, `Link ist ${link.length} Zeichen lang`);
  assert.equal((await pa.textContent('#moveMsg')).trim(), 'Link kopiert. Öffne ihn auf dem anderen Gerät.');
  noErrors(pa);
  await pa.context().close();
  // Gerät B: hat #2 gelöst und #3 Easy erst angefangen, Hell/Dunkel nie gewählt, Zählen nie gefragt
  const b = { v: 2, seenHelp: true, theme: 'system', days: { [keyOf(2)]: { easy: solvedState(2, 'easy') }, [keyOf(3)]: { easy: playingState(3, 'easy') } } };
  const pb = await openPage(env, { store: b, url: link.replace(/^http:\/\/127\.0\.0\.1:\d+\//, '') });
  await pb.waitForFunction(() => !document.getElementById('notice').hidden && /übernommen/.test(document.getElementById('noticeText').textContent));
  assert.equal((await pb.textContent('#noticeText')).trim(), 'Spielstand übernommen. Alles ist zusammengeführt.');
  assert.equal(await pb.evaluate(() => location.hash), '', 'Anker verschwindet');
  const s = await store(pb);
  assert.equal(s.days[keyOf(2)].easy.status, 'solved', 'eigener Stand bleibt');
  assert.equal(s.days[keyOf(3)].easy.status, 'solved', 'weiter ist gelöst');
  assert.equal(s.days[keyOf(3)].hard.status, 'solved');
  assert.equal(s.daysFr[keyOf(2)].easy.status, 'solved', 'auch andere Sprachen');
  assert.deepEqual([s.theme, s.haptics, s.easyKey], ['dark', false, false], 'Einstellungen kommen mit, wo hier nichts gewählt war');
  assert.equal(s.count, undefined, 'Zustimmung zum Zählen reist nicht mit');
  assert.equal(s.countV, undefined);
  assert.equal(s.moveNote, undefined, 'Hinweis nur einmal');
  noErrors(pb);
  // Nach dem Neuladen kein zweiter Hinweis
  await pb.reload();
  await pb.waitForFunction(() => document.querySelector('#issue') && document.querySelector('#issue').textContent);
  assert.equal(await pb.isVisible('#notice'), false);
  await pb.context().close();
});

test('Spielstand mitnehmen: Einfügen in den Einstellungen (App am iPhone), kaputte und fremde Links ändern nichts', async () => {
  const src = { v: 2, seenHelp: true, days: { [keyOf(3)]: { easy: solvedState(3, 'easy') } } };
  // Einfügen: die App am Home-Bildschirm hat keine Adresszeile
  let page = await openPage(env, { store: { v: 2, seenHelp: true, days: {} } });
  await page.click('#settingsBtn');
  assert.ok(await page.isVisible('#movePaste'));
  await page.fill('#movePaste', 'Hier mein Stand: https://ciphro.eu/' + packMove(src) + ' (von meinem Handy)');
  await page.click('#settingsBody [data-act="moveTake"]');
  await page.waitForFunction(() => !document.getElementById('notice').hidden && /übernommen/.test(document.getElementById('noticeText').textContent));
  assert.equal((await store(page)).days[keyOf(3)].easy.status, 'solved');
  noErrors(page);
  // Unsinn eingefügt: Meldung, nichts passiert
  await page.click('#settingsBtn');
  await page.fill('#movePaste', 'https://ciphro.eu/#mit=zAAAAAAA');
  await page.click('#settingsBody [data-act="moveTake"]');
  await page.waitForFunction(() => document.getElementById('moveMsg').textContent.length > 0);
  assert.equal((await page.textContent('#moveMsg')).trim(), 'Mit diesem Link ließ sich kein Spielstand übernehmen.');
  await page.context().close();
  // Fremder, präparierter Link: setzt weder die Zustimmung noch unbekannte Felder, kaputte Einträge fallen weg
  const evil = { v: 2, count: true, countV: 2, moved: true, foo: 'bar', theme: '<b>x</b>', easyKey: { a: 1 },
    days: { [keyOf(3)]: { easy: solvedState(3, 'easy'), hard: { status: 'gelöst', typed: 'x' } }, nichtDatum: { easy: solvedState(2, 'easy') } } };
  page = await openPage(env, { store: { v: 2, seenHelp: true, days: {} }, url: packMove(evil) });
  await page.waitForFunction(() => !document.getElementById('notice').hidden && /übernommen/.test(document.getElementById('noticeText').textContent));
  const s = await store(page);
  assert.equal(s.count, undefined);
  assert.equal(s.countV, undefined);
  assert.equal(s.moved, undefined);
  assert.equal(s.foo, undefined);
  assert.notEqual(s.theme, '<b>x</b>');
  assert.notEqual(typeof s.easyKey, 'object');
  assert.equal(s.days[keyOf(3)].easy.status, 'solved');
  assert.equal(s.days[keyOf(3)].hard, undefined, 'kaputter Eintrag fällt weg');
  assert.equal(s.days.nichtDatum, undefined);
  noErrors(page);
  await page.context().close();
  // Kaputter Link direkt geöffnet: Hinweis, Stand unverändert
  page = await openPage(env, { store: src, url: '#mit=zAAAAAAAAA' });
  await page.waitForFunction(() => !document.getElementById('notice').hidden);
  assert.equal((await page.textContent('#noticeText')).trim(), 'Mit diesem Link ließ sich kein Spielstand übernehmen.');
  assert.equal((await store(page)).days[keyOf(3)].easy.status, 'solved');
  await page.context().close();
});

test('Als App installieren: Knopf, wenn der Browser es anbietet, sonst eine Anleitung (iPhone eigens)', async () => {
  // Chromium ohne Angebot: Anleitung fürs Browsermenü
  let page = await openPage(env);
  await page.click('#settingsBtn');
  assert.match(await page.textContent('#settingsBody .set-app'), /Als App installieren[\s\S]*„App installieren“ oder „Zum Startbildschirm hinzufügen“/);
  assert.equal(await page.$('#installBtn'), null);
  // Der Browser bietet die Installation an: Knopf, der das Angebot öffnet und danach verschwindet
  await page.evaluate(() => {
    const e = new Event('beforeinstallprompt');
    e.prompt = () => { window.__prompted = true; };
    e.userChoice = Promise.resolve({ outcome: 'accepted' });
    window.dispatchEvent(e);
  });
  await page.waitForSelector('#installBtn');
  await page.click('#installBtn');
  assert.equal(await page.evaluate(() => window.__prompted), true);
  await page.waitForFunction(() => !document.getElementById('installBtn'));
  noErrors(page);
  await page.context().close();
  // iPhone: Safari kennt kein Angebot, dort steht der Weg über Teilen
  page = await openPage(env, { mobile: true, width: 390, height: 844, ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' });
  await page.click('#settingsBtn');
  assert.match(await page.textContent('#settingsBody .set-app'), /in Safari auf Teilen tippen und dann auf „Zum Home-Bildschirm“/);
  await page.context().close();
  // Englisch
  page = await openPage(env, { locale: 'en-GB' });
  await page.click('#settingsBtn');
  assert.match(await page.textContent('#settingsBody .set-move'), /Take your progress along[\s\S]*never sent to a server/);
  await page.context().close();
});

/* ------------------------------------------------------------ Impressum und Datenschutz */
test('Impressum und Datenschutz: aus den Einstellungen erreichbar, in allen vier Sprachen, ohne fremde Server', async () => {
  let page = await openPage(env);
  // Ständig leicht erreichbar: auf der Startkarte, im Ergebnis und in den Einstellungen
  const legal = sel => page.$$eval(sel + ' .legal a', as => as.map(a => [a.textContent, a.getAttribute('href')]));
  const DE = [['Impressum', 'impressum.html'], ['Datenschutz', 'datenschutz.html']];
  assert.ok(await page.isVisible('#startCard .legal a[href="impressum.html"]'));
  assert.deepEqual(await legal('#startCard'), DE);
  // Darüber unsere Kanäle (einfache Links in einem neuen Tab, ohne mitgeschickte Herkunft) und unsere eigenen Seiten
  const follow = sel => page.$$eval(sel + ' .follow a', as => as.map(a => [a.textContent, a.getAttribute('href'), a.target, a.rel]));
  const FOLLOW = [['Rätselbücher', 'de/buecher/', '', ''], ['Fakten-Archiv', 'de/fakten/', '', ''], ['Alle Lösungen', 'de/raetsel/', '', ''], ['Zahlen in Buchstaben', 'de/zahlen-in-buchstaben/', '', ''],
    ['Instagram', 'https://www.instagram.com/ciphro.eu/', '_blank', 'noopener noreferrer'], ['TikTok', 'https://www.tiktok.com/@ciphro.eu', '_blank', 'noopener noreferrer']];
  for (const [, href] of FOLLOW.slice(0, 4)) assert.ok(fs.existsSync(path.join(__dirname, '..', '..', href, 'index.html')), href);
  assert.deepEqual(await follow('#startCard'), FOLLOW);
  assert.ok(await page.isVisible('#startCard .follow a[href^="https://www.instagram.com/"]'));
  await page.click('#startBtn');
  for (const w of solution(4, 'de', 'easy')) await typeWord(page, w);
  await page.waitForSelector('#result:not([hidden])');
  assert.deepEqual(await legal('#result'), DE);
  assert.deepEqual(await follow('#result'), FOLLOW);
  await page.click('#settingsBtn');
  assert.deepEqual(await legal('#settingsBody'), DE);
  assert.deepEqual(await follow('#settingsBody'), FOLLOW);
  await page.click('#settingsBody .legal a[href="impressum.html"]');
  await page.waitForURL(/impressum\.html$/);
  const imp = (await page.textContent('main')).replace(/\s+/g, ' ');
  for (const t of ['Lukas Greil', 'Hatzenbacher Straße 2a', '2003 Leitzersdorf', 'Ervin Curic', 'Reisenbauer-Ring 6/3/12', '2351 Wiener Neudorf', 'Österreich', 'kontakt@ciphro.eu', '§ 25 Mediengesetz']) assert.ok(imp.includes(t), t);
  assert.equal(await page.locator('#en a[href^="mailto:"]').first().getAttribute('href'), 'mailto:contact@ciphro.eu');
  // Kontaktadresse in der Sprache des Abschnitts, alle landen im selben Postfach
  assert.equal(await page.locator('#fr a[href^="mailto:"]').first().getAttribute('href'), 'mailto:contact@ciphro.eu');
  assert.equal(await page.locator('#it a[href^="mailto:"]').first().getAttribute('href'), 'mailto:contatto@ciphro.eu');
  assert.match(await page.textContent('#fr'), /Mentions légales[\s\S]*Ervin Curic[\s\S]*Autriche/);
  assert.match(await page.textContent('#it'), /Note legali[\s\S]*Ervin Curic[\s\S]*Austria/);
  assert.deepEqual(await page.$$eval('main > .lang a', as => as.map(a => a.getAttribute('href'))), ['#en', '#fr', '#it']);
  await page.click('main a[href="datenschutz.html"]');
  await page.waitForURL(/datenschutz\.html$/);
  const ds = (await page.textContent('main')).replace(/\s+/g, ' ');
  for (const t of ['Spielstand mitnehmen', 'Deine Antwort zum anonymen Zählen ist nicht dabei', 'Links zu Quellen, Instagram, TikTok und Amazon', 'Wir binden nichts davon ein', 'Der Übersetzer rechnet nur in deinem Browser', 'keine Cookies', 'GitHub, Inc.', 'Datenschutzbehörde', 'Websitedaten von ciphro.eu löschen', 'nach dem #-Zeichen', 'Wie lange: bis du sie löschst', 'gemeinsam verantwortlich (Art. 26 DSGVO)', 'Ervin Curic, Reisenbauer-Ring 6/3/12, 2351 Wiener Neudorf', 'Wenn du uns schreibst', 'Cloudflare Email Routing', 'kein Profiling']) assert.ok(ds.includes(t), t);
  assert.equal(await page.locator('#en a[href^="mailto:"]').first().getAttribute('href'), 'mailto:contact@ciphro.eu');
  assert.equal(await page.locator('#fr a[href^="mailto:"]').first().getAttribute('href'), 'mailto:contact@ciphro.eu');
  assert.equal(await page.locator('#it a[href^="mailto:"]').first().getAttribute('href'), 'mailto:contatto@ciphro.eu');
  assert.match(await page.textContent('#fr'), /responsables conjoints[\s\S]*Cloudflare Email Routing[\s\S]*Datenschutzbehörde/);
  assert.match(await page.textContent('#it'), /contitolari del trattamento[\s\S]*Cloudflare Email Routing[\s\S]*Datenschutzbehörde/);
  // Zurück zum Rätsel
  await page.click('.top .back');
  await page.waitForFunction(() => document.querySelector('#issue') && document.querySelector('#issue').textContent);
  noErrors(page);
  await page.context().close();
  page = await openPage(env, { locale: 'en-GB' });
  await page.click('#settingsBtn');
  assert.deepEqual(await page.$$eval('#settingsBody .legal a', as => as.map(a => [a.textContent, a.getAttribute('href')])),
    [['Legal notice', 'impressum.html#en'], ['Privacy', 'datenschutz.html#en']]);
  // Die Bücher gibt es nur auf Deutsch: Das steht dabei. Fakten und Übersetzer in der Sprache des Spiels
  assert.deepEqual(await page.$$eval('#settingsBody .follow a:not([target])', as => as.map(a => [a.textContent, a.getAttribute('href'), a.hreflang])),
    [['Puzzle books (German)', 'de/buecher/', 'de'], ['Fact archive', 'en/facts/', ''], ['All answers', 'en/puzzles/', ''], ['Numbers to letters', 'en/numbers-to-letters/', '']]);
  // Vom Spiel ins Fakten-Archiv und zurück
  await page.click('#settingsBody .follow a[href="en/facts/"]');
  await page.waitForURL(/\/en\/facts\/$/);
  assert.equal((await page.textContent('h1')).trim(), 'Fact archive');
  await page.click('.top .btn');
  await page.waitForFunction(() => document.querySelector('#issue') && document.querySelector('#issue').textContent);
  assert.equal(await page.getAttribute('html', 'lang'), 'en');
  await page.context().close();
  // Kleines Handy, dunkel: nichts ragt seitlich hinaus, Seiten laden ohne Fehler
  for (const f of ['impressum.html', 'datenschutz.html']) {
    const ctx = await env.browser.newContext({ viewport: { width: 320, height: 568 }, colorScheme: 'dark', serviceWorkers: 'block' });
    page = await ctx.newPage(); page.errors = [];
    page.on('pageerror', e => page.errors.push(String(e)));
    page.on('console', m => { if (m.type() === 'error') page.errors.push('console: ' + m.text()); });
    await page.goto(env.srv.url + f);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), f + ' passt in die Breite');
    assert.notEqual(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(242, 244, 247)', f + ' dunkel');
    noErrors(page);
    await page.context().close();
  }
  // Keine Telefonnummer veröffentlichen (Entscheidung vom 5. November 2026)
  for (const f of ['index.html', 'impressum.html', 'datenschutz.html', 'de/index.html', 'en/index.html', 'fr/index.html', 'it/index.html', '404.html']) {
    const src = fs.readFileSync(path.join(__dirname, '..', '..', f), 'utf8');
    assert.ok(!/href="tel:|\+43[\s\u00a0&nbsp;]*\d|\b0664/.test(src), f + ' enthält eine Telefonnummer');
  }
  // Keine Skripte, Stylesheets, Bilder oder Schriften von fremden Servern auf irgendeiner Seite
  const root = path.join(__dirname, '..', '..');
  for (const f of ['index.html', 'de/index.html', 'en/index.html', 'fr/index.html', 'it/index.html', 'impressum.html', 'datenschutz.html', 'recht.css', 'inhalt.css', '404.html']) {
    const src = fs.readFileSync(path.join(root, f), 'utf8');
    const ext = [...src.matchAll(/(?:<script[^>]+src|<link[^>]+href|<img[^>]+src|url\()\s*=?\s*["']?(https?:)?\/\/[^"')\s]*/gi)];
    // Erlaubt: Verweise der Seite auf sich selbst (canonical, Sprachfassungen) – das lädt nichts
    assert.deepEqual(ext.map(m => m[0]).filter(x => !/rel="(canonical|alternate)"[^>]*href="https:\/\/ciphro\.eu\//.test(x)), [], f);
  }
});

/* ------------------------------------------------------------ Vorrat erschöpft */
test('Vorrat erschöpft: Wiederholung wird offen angezeigt', async () => {
  const last = NF.lastPlannedDay(), P = NF.plannedDays();
  const page = await openPage(env, { time: NF.addDays(last, 3) + 'T10:00:00+01:00' });
  assert.equal(await issueNumber(page), P + 3);
  assert.match(await page.textContent('#archiveBar'), /Wiederholung von #3/);
  await page.click('#archiveBtn');
  assert.match(await page.textContent('#archiveBody'), /Wiederholung von #2/);
  await page.context().close();
});

/* ------------------------------------------------------------ Tastatur und Korrektur */
test('Tastatur: Umlaut-Wörter als AE/UE, echte Taste ü tippt UE, Pfeile, Rücktaste, Enter springt weiter', async () => {
  const page = await openPage(env);
  await page.click('#startBtn');
  const sol = solution(4, 'de', 'easy');               // EIN ZUCKERWUERFEL …
  assert.equal(sol[1], 'ZUCKERWUERFEL');
  await typeWord(page, sol[0]);
  await page.keyboard.type('ZUCKERW');
  await umlautKey(page, 'ü');                            // wie die Ü-Taste einer deutschen Tastatur
  await page.keyboard.type('RFEL');
  let s = await state(page, K4, 'easy');
  assert.equal(s.typed[1], 'ZUCKERWUERFEL');
  // falsches Wort: rot und gestrichelt, dann einzelnes Kästchen korrigieren
  await page.keyboard.type('NEUTRONENSTERX');
  assert.ok(await page.isVisible('.w[data-w="2"].bad'));
  assert.ok(await page.isVisible('#coach'), 'Hilfe zum Korrigieren erscheint einmal');
  await page.keyboard.press('Backspace');
  await page.keyboard.type('N');
  s = await state(page, K4, 'easy');
  assert.equal(s.typed[2], 'NEUTRONENSTERN');
  await page.keyboard.type('WIEG');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.type('X');
  s = await state(page, K4, 'easy');
  assert.equal(s.typed[3], 'WIXG');
  await page.keyboard.press('Enter');
  assert.equal(await page.getAttribute('.w[data-w="4"]', 'aria-current'), 'true');
  await page.context().close();
});

test('Antippen: Kästchen wählen, nächstes leeres Kästchen, Tipp-Buchstaben werden übersprungen', async () => {
  const page = await openPage(env);
  await page.click('#startBtn');
  const sol = solution(4, 'de', 'easy');
  await page.click('.c[data-w="1"][data-i="1"]');
  await page.click('#hintBtn');                      // deckt Kästchen 1 von Wort 2 auf
  await page.click('#confirmYes');
  await page.click('.c[data-w="1"][data-i="0"]');
  await page.click(`#kb .k[data-k="${sol[1][0]}"] button`);
  await page.click(`#kb .k[data-k="${sol[1][2]}"] button`);   // springt über das aufgedeckte Kästchen
  const s = await state(page, K4, 'easy');
  assert.equal(s.typed[1].slice(0, 3), sol[1].slice(0, 3));
  await page.context().close();
});

test('iPhone: unsichtbare Haptik-Schalter liegen über den Tasten und leiten jedes Antippen weiter', async () => {
  // Nur auf iPhones liegt über jeder Taste ein unsichtbarer Schalter (Safari gibt nur dort Haptik).
  // Hier wird ein iPhone nachgestellt (Kennung, Touch, Handy-Ansicht), der Browser bleibt Chromium.
  const ua = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
  const page = await openPage(env, { mobile: true, ua, clipboard: true });
  await page.tap('#startBtn');
  const info = await page.evaluate(() => {
    const k = document.querySelector('#kb .k[data-k="A"]'), r = k.getBoundingClientRect();
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return { switches: document.querySelectorAll('#kb .hsw').length, keys: document.querySelectorAll('#kb .k').length,
      topIsSwitch: !!top && top.classList.contains('hsw'), ariaHidden: top && top.getAttribute('aria-hidden'), tab: top && top.tabIndex };
  });
  assert.equal(info.switches, info.keys, 'jede Taste hat einen Schalter');
  assert.ok(info.topIsSwitch, 'der Finger trifft den Schalter, nicht die Taste darunter');
  assert.equal(info.ariaHidden, 'true');
  assert.equal(info.tab, -1);
  // Ganzes Easy-Rätsel nur durch Antippen lösen, mit einem Vertipper und der Rücktaste dazwischen
  const sol = solution(4, 'de', 'easy');
  const wrong = sol[0][0] === 'Q' ? 'X' : 'Q';
  await page.tap(`#kb .k[data-k="${wrong}"]`);
  await page.tap('#kb .k[data-k="back"]');
  for (const w of sol) for (const ch of w) await page.tap(`#kb .k[data-k="${ch}"]`);
  assert.equal((await state(page, K4, 'easy')).status, 'solved');
  assert.ok(await page.isVisible('#result'));
  // Teilen ist grün: Antippen über die Schalter zählt nicht als Hilfe
  await page.tap('#result [data-act="share"]');
  const text = await page.evaluate(() => navigator.clipboard.readText().catch(() => ''));
  if (text) assert.ok(!/🟨|🟥/.test(text.split('\n')[1]), text);
  noErrors(page);
  await page.context().close();
});

/* ------------------------------------------------------------ Barrierefreiheit */
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
async function axe(page, label) {
  await page.addScriptTag({ content: AXE });
  const r = await page.evaluate(async () => (await window.axe.run(document, { resultTypes: ['violations'] })).violations.map(v => ({ id: v.id, impact: v.impact, n: v.nodes.length, t: v.nodes[0] && v.nodes[0].target.join(' ') })));
  const bad = r.filter(v => v.impact === 'serious' || v.impact === 'critical');
  assert.deepEqual(bad, [], `${label}: ${JSON.stringify(bad)}`);
}
test('Barrierefreiheit: keine schweren Mängel (axe) in den wichtigsten Ansichten, hell und dunkel', async () => {
  for (const scheme of ['light', 'dark']) {
    const page = await openPage(env, { scheme });
    await axe(page, scheme + ' Start');
    await page.click('#startBtn');
    await axe(page, scheme + ' Spiel');
    await page.click('#helpBtn');
    await page.click('#helpBody summary');
    await axe(page, scheme + ' Anleitung');
    await page.keyboard.press('Escape');
    for (const w of solution(4, 'de', 'easy')) await typeWord(page, w);
    await axe(page, scheme + ' Ergebnis');
    await page.click('#statsBtn');
    await axe(page, scheme + ' Statistik');
    await page.keyboard.press('Escape');
    await page.click('#archiveBtn');
    await axe(page, scheme + ' Archiv');
    await page.context().close();
  }
  const intro = await openPage(env, { store: null });
  await axe(intro, 'Kurz-Einstieg');
  await intro.context().close();
});

test('Barrierefreiheit: echte Buttons, Ansagen für Screenreader, Reiter mit Pfeiltasten', async () => {
  const page = await openPage(env);
  await page.click('#startBtn');
  assert.equal(await page.$$eval('#kb .k', ks => ks.every(k => k.querySelector('button'))), true);
  assert.equal(await page.$$eval('#board .w', ws => ws.every(w => w.tagName === 'BUTTON')), true);
  assert.match(await page.getAttribute('.w[data-w="0"]', 'aria-label'), /Wort 1 von 7, 3 Buchstaben, Code 5, 9, 14/);
  await typeWord(page, solution(4, 'de', 'easy')[0]);
  await page.waitForFunction(() => /Wort 1 richtig/.test(document.getElementById('live').textContent));
  await page.focus('#tab-easy');
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.getAttribute('#tab-hard', 'aria-selected'), 'true');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'tab-hard');
  await page.context().close();
});

/* ------------------------------------------------------------ Offline */
test('Offline: Nach dem ersten Besuch lädt das Spiel auch ohne Verbindung', async () => {
  const page = await openPage(env, { sw: true });
  await page.evaluate(async () => { await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready; });
  await page.reload();
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  await page.context().setOffline(true);
  await page.reload();
  await page.waitForFunction(() => document.querySelector('#issue') && /#4/.test(document.querySelector('#issue').textContent));
  assert.ok(await page.isVisible('#startBtn'));
  await page.context().setOffline(false);
  await page.context().close();
});

/* ------------------------------------------------------------ Anonymer Zähler */
// Die Seite läuft hier unter https://ciphro.eu (umgeleitet auf den Testserver), Meldungen an den Zähler werden abgefangen.
async function onCiphro(opt = {}) {
  const ctx = await env.browser.newContext({ viewport: { width: opt.width || 390, height: 844 }, locale: 'de-AT', timezoneId: 'Europe/Vienna', serviceWorkers: 'block', reducedMotion: 'reduce', permissions: ['clipboard-read', 'clipboard-write'] });
  await ctx.clock.install({ time: new Date('2026-11-08T10:00:00+01:00') });
  const got = [];
  await ctx.route('https://zaehler.ciphro.eu/**', async r => { got.push({ ...JSON.parse(r.request().postData()), origin: r.request().headers().origin }); await r.fulfill({ status: 204 }); });
  await ctx.route('https://ciphro.eu/**', async r => {
    const u = new URL(r.request().url());
    const res = await fetch(env.srv.url.replace(/\/$/, '') + u.pathname + u.search);
    await r.fulfill({ status: res.status, headers: { 'content-type': res.headers.get('content-type') || 'text/html' }, body: Buffer.from(await res.arrayBuffer()) });
  });
  await ctx.addInitScript(s => { try { if (!localStorage.getItem('numfact.test.seeded')) { localStorage.setItem('numfact.v2', s); localStorage.setItem('numfact.test.seeded', '1'); } } catch (e) { /* egal */ } }, JSON.stringify(opt.store || SEEN));
  if (opt.init) await ctx.addInitScript(opt.init);
  const page = await ctx.newPage();
  await page.goto('https://ciphro.eu/' + (opt.url || ''));
  await page.waitForFunction(() => document.querySelector('#issue') && document.querySelector('#issue').textContent);
  return { page, got };
}
const settle = page => page.waitForTimeout(300);
// Gleichzeitig abgeschickte Meldungen kommen in beliebiger Reihenfolge an: Es zählt, was gemeldet wird, nicht in welcher Folge
const gleicheMeldungen = (ist, soll, text) => { const sorted = x => x.map(y => JSON.stringify(y)).sort(); assert.deepEqual(sorted(ist), sorted(soll), text); };

test('Zähler: ohne Zustimmung keine einzige Anfrage, nach „Ja“ nur Ereignis, Sprache, Stufe, Archiv und grobe Gruppen', async () => {
  const { page, got } = await onCiphro();
  await page.click('#startBtn');
  for (const w of solution(19, 'de', 'easy')) await typeWord(page, w);
  await settle(page);
  assert.deepEqual(got, [], 'vor der Zustimmung geht nichts an den Zähler');
  // Frage im Ergebnis, Ja und Nein gleich gestaltet
  assert.ok(await page.isVisible('#result .consent'));
  assert.match(await page.textContent('#result .consent'), /Dürfen wir anonym mitzählen\?/);
  assert.equal(await page.getAttribute('[data-act="countYes"]', 'class'), await page.getAttribute('[data-act="countNo"]', 'class'));
  await page.click('[data-act="countYes"]');
  assert.equal((await store(page)).count, true);
  assert.equal((await store(page)).countV, 2);
  assert.equal(await page.isVisible('#result .consent'), false, 'nach der Antwort nicht mehr gefragt');
  await settle(page);
  gleicheMeldungen(got.map(g => [g.e, g.l, g.m, g.a, g.w]), [
    ['aufruf', 'de', '', 0, undefined], ['spieler', 'de', '', 0, undefined], ['tage', 'de', '', 0, '1'], ['serie', 'de', '', 0, '1'],
    ['start', 'de', 'easy', 0, undefined], ['geloest', 'de', 'easy', 0, undefined], ['dauer', 'de', 'easy', 0, '<1']
  ], 'das erste fertige Rätsel wird erst nach ausdrücklichem Ja nachgemeldet, Tage, Serie und Dauer nur als Gruppe');
  await page.click('#result [data-act="share"]');
  await page.click('#result [data-act="next"]');
  await page.click('#startBtn');
  await page.reload();
  await page.waitForFunction(() => document.querySelector('#issue') && document.querySelector('#issue').textContent);
  await settle(page);
  gleicheMeldungen(got.map(g => [g.e, g.l, g.m, g.a]).slice(7), [['geteilt', 'de', '', 0], ['start', 'de', 'hard', 0], ['aufruf', 'de', '', 0]],
    'zweite Stufe am selben Tag zählt nicht noch einmal als Spieler (und nicht noch einmal Tage und Serie)');
  got.forEach(g => {
    assert.deepEqual(Object.keys(g).sort(), ['tage', 'serie', 'dauer'].includes(g.e) ? ['a', 'e', 'l', 'm', 'origin', 'w'] : ['a', 'e', 'l', 'm', 'origin']);
    assert.equal(g.origin, 'https://ciphro.eu');
  });
  await page.context().close();
});

test('Zähler: Wiederkommen – Spieltage und Serie beim ersten Start des Tages, Lösungszeit als Gruppe; Archiv ohne Gruppen', async () => {
  // Gestern und vorgestern gelöst: heute dritter Spieltag, Serie 2
  const solved = (n, day) => ({ sig: puzzle(n, 'de', 'easy').sig, typed: solution(n, 'de', 'easy'), hints: {}, hintCount: 0, cuts: [], status: 'solved', elapsed: 200000, given: [], helped: [], startedOn: day, doneOn: day });
  const { page, got } = await onCiphro({ store: { ...SEEN, count: true, countV: 2, days: { '2026-11-06': { easy: solved(17, '2026-11-06') }, '2026-11-07': { easy: solved(18, '2026-11-07') } } } });
  await page.click('#startBtn');
  await page.clock.fastForward(130000);
  for (const w of solution(19, 'de', 'easy')) await typeWord(page, w);
  await settle(page);
  gleicheMeldungen(got.map(g => [g.e, g.m, g.w]), [
    ['aufruf', '', undefined], ['spieler', '', undefined], ['tage', '', '2-3'], ['serie', '', '2-3'], ['start', 'easy', undefined], ['geloest', 'easy', undefined], ['dauer', 'easy', '1-3']
  ]);
  assert.equal(await page.isVisible('#result .consent'), false, 'Version 2 wird nicht noch einmal gefragt');
  // Archivrätsel: Ereignisse wie bisher, aber keine Gruppen
  got.length = 0;
  await page.goto('https://ciphro.eu/?n=5');
  await page.waitForFunction(() => document.querySelector('#issue') && /#5/.test(document.querySelector('#issue').textContent));
  await page.click('#startBtn');
  for (const w of solution(5, 'de', 'easy')) await typeWord(page, w);
  await settle(page);
  gleicheMeldungen(got.map(g => [g.e, g.a]), [['aufruf', 1], ['spieler', 1], ['start', 1], ['geloest', 1]]);
  await page.context().close();
});

test('Zähler: Wer früher Ja gesagt hat, wird einmal neu gefragt; bis dahin nur die alten Ereignisse', async () => {
  const a = await onCiphro({ store: { ...SEEN, count: true } });
  await a.page.click('#startBtn');
  for (const w of solution(19, 'de', 'easy')) await typeWord(a.page, w);
  await settle(a.page);
  gleicheMeldungen(a.got.map(g => g.e), ['aufruf', 'spieler', 'start', 'geloest'], 'altes Ja gilt weiter, aber ohne Gruppen');
  assert.ok(await a.page.isVisible('#result .consent'), 'einmal neu gefragt');
  assert.match(await a.page.textContent('#result .consent'), /wie lange und an wie vielen Tagen/);
  await a.page.click('[data-act="countYes"]');
  await settle(a.page);
  gleicheMeldungen(a.got.map(g => [g.e, g.w]).slice(4), [['tage', '1'], ['serie', '1'], ['dauer', '<1']], 'nur die Gruppen nachgemeldet, nichts doppelt');
  assert.equal((await store(a.page)).countV, 2);
  assert.equal(await a.page.isVisible('#result .consent'), false);
  await a.page.context().close();
  // „Nein“ zur neuen Fassung: dann gar nichts mehr
  const b = await onCiphro({ store: { ...SEEN, count: true } });
  await b.page.click('#startBtn');
  for (const w of solution(19, 'de', 'easy')) await typeWord(b.page, w);
  await b.page.click('[data-act="countNo"]');
  const st = await store(b.page);
  assert.equal(st.count, false);
  assert.equal(st.countV, undefined);
  b.got.length = 0;
  await b.page.click('#result [data-act="share"]');
  await settle(b.page);
  assert.deepEqual(b.got, []);
  // Schalter in den Einstellungen setzt die neue Fassung
  await b.page.click('#settingsBtn');
  assert.match(await b.page.textContent('#settingsBody'), /wie viele spielen und wiederkommen/);
  await b.page.click('label:has(#countToggle)');
  assert.deepEqual([(await store(b.page)).count, (await store(b.page)).countV], [true, 2]);
  await b.page.context().close();
});

test('Zähler: „Nein“, Einstellungen, Global Privacy Control und andere Adressen', async () => {
  // Nein: keine Frage mehr, nichts gemeldet, Schalter aus; später in den Einstellungen einschalten geht
  const a = await onCiphro();
  await a.page.click('#startBtn');
  for (const w of solution(19, 'de', 'easy')) await typeWord(a.page, w);
  await a.page.click('[data-act="countNo"]');
  assert.equal((await store(a.page)).count, false);
  assert.equal(await a.page.isVisible('#result .consent'), false);
  await a.page.click('#result [data-act="share"]');
  await settle(a.page);
  assert.deepEqual(a.got, []);
  await a.page.click('#settingsBtn');
  assert.equal(await a.page.isChecked('#countToggle'), false);
  await a.page.click('label:has(#countToggle)');
  assert.equal((await store(a.page)).count, true);
  await a.page.click('#settingsDlg [data-close]');
  await a.page.click('#result [data-act="share"]');
  await settle(a.page);
  gleicheMeldungen(a.got.map(g => g.e), ['geteilt']);
  await a.page.click('#settingsBtn');
  await a.page.click('label:has(#countToggleOff)');
  assert.equal((await store(a.page)).count, false, 'Widerruf im Browser gespeichert');
  await a.page.click('#settingsDlg [data-close]');
  await a.page.click('#result [data-act="share"]');
  await settle(a.page);
  gleicheMeldungen(a.got.map(g => g.e), ['geteilt'], 'nach Widerruf keine weiteren Meldungen');
  await a.page.context().close();
  // Global Privacy Control: keine Frage, Schalter gesperrt, nichts gemeldet (auch nicht mit früherem Ja)
  const b = await onCiphro({ store: { ...SEEN, count: true }, init: () => Object.defineProperty(Navigator.prototype, 'globalPrivacyControl', { get: () => true }) });
  await b.page.click('#startBtn');
  for (const w of solution(19, 'de', 'easy')) await typeWord(b.page, w);
  await settle(b.page);
  assert.equal(await b.page.isVisible('#result .consent'), false);
  assert.deepEqual(b.got, []);
  await b.page.click('#settingsBtn');
  assert.equal(await b.page.isDisabled('#countToggle'), true);
  assert.equal(await b.page.isDisabled('#countToggleOff'), true);
  assert.equal(await b.page.isChecked('#countToggleOff'), true);
  assert.match(await b.page.textContent('#settingsBody'), /Global Privacy Control oder „Do Not Track“/);
  await b.page.context().close();
  // Do Not Track ebenso: auch ein altes Ja im Browser wird von der Browsereinstellung überstimmt.
  const dnt = await onCiphro({ store: { ...SEEN, count: true }, init: () => Object.defineProperty(Navigator.prototype, 'doNotTrack', { get: () => '1' }) });
  await dnt.page.click('#startBtn');
  for (const w of solution(19, 'de', 'easy')) await typeWord(dnt.page, w);
  await settle(dnt.page);
  assert.equal(await dnt.page.isVisible('#result .consent'), false);
  assert.deepEqual(dnt.got, []);
  await dnt.page.context().close();
  // Testserver (nicht ciphro.eu): nie eine Frage und nie eine Anfrage, auch mit Ja im Speicher
  const page = await openPage(env, { time: '2026-11-08T10:00:00+01:00', store: { ...SEEN, count: true } });
  const sent = [];
  page.on('request', r => { if (/zaehler/.test(r.url())) sent.push(r.url()); });
  await page.click('#startBtn');
  for (const w of solution(19, 'de', 'easy')) await typeWord(page, w);
  await settle(page);
  assert.equal(await page.isVisible('#result .consent'), false);
  assert.deepEqual(sent, []);
  noErrors(page);
  await page.context().close();
});

test('Zähler: Frage im Ergebnis passt auf kleine Handys, in allen Sprachen', async () => {
  for (const [l, url] of [['de', ''], ['en', 'en/'], ['fr', 'fr/'], ['it', 'it/']]) {
    const { page } = await onCiphro({ url, width: 320 });
    await page.click('#startBtn');
    for (const w of solution(19, l, 'easy')) await typeWord(page, w);
    const box = await page.$eval('#result .consent', el => { const r = el.getBoundingClientRect(); return { left: r.left, right: r.right, sw: document.documentElement.scrollWidth }; });
    assert.ok(box.left >= 0 && box.right <= 320 && box.sw <= 320, `${l}: ${JSON.stringify(box)}`);
    const btns = await page.$$eval('#result .consent .btn', bs => bs.map(b => { const r = b.getBoundingClientRect(); return [r.width, r.height, b.scrollWidth <= b.clientWidth]; }));
    btns.forEach(([w, h, fits]) => assert.ok(h >= 44 && fits, `${l}: Knopf ${w}×${h}`));
    await page.context().close();
  }
});

test('Große Schrift am Handy (Seitenzoom 130–150 %): Kopf, Werkzeuge, Sprachwahl, Statistik und Archiv überlappen nicht', async () => {
  const overlap = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
  for (const width of [214, 246, 277]) {
    const page = await openPage(env, { store: null, width, height: Math.round(width * 2.05), mobile: true });
    // Sprachwahl im Kurz-Einstieg: jeder Name passt in sein Feld
    const segs = await page.$$eval('#introBody .seg.four label', ls => ls.map(l => [l.textContent.trim(), l.scrollWidth <= l.clientWidth + 1]));
    segs.forEach(([n, fits]) => assert.ok(fits, `${width}px: Sprache ${n} abgeschnitten`));
    await page.click('#introBody [data-close]');
    await page.click('#startBtn');
    const box = sel => page.$eval(sel, e => { const r = e.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom }; });
    const brandKids = await page.$$eval('.brand > *', es => es.map(e => { const r = e.getBoundingClientRect(); return { left: r.left, right: r.left + e.scrollWidth, top: r.top, bottom: r.bottom }; }));
    const icons = await page.$$eval('#menu .ib', es => es.map(e => { const r = e.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom }; }));
    assert.equal(icons.length, 4);
    brandKids.forEach(b => icons.forEach(i => assert.ok(!overlap(b, i), `${width}px: Titel oder Datum unter den Symbolen`)));
    const tools = await page.$$eval('#tools > .tool', ts => ts.filter(t => t.offsetParent).map(t => { const r = t.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, fits: t.scrollWidth <= t.clientWidth + 1, id: t.id }; }));
    tools.forEach(t => assert.ok(t.fits, `${width}px: ${t.id} abgeschnitten`));
    for (let i = 0; i < tools.length; i++) for (let j = i + 1; j < tools.length; j++) assert.ok(!overlap(tools[i], tools[j]), `${width}px: ${tools[i].id} überlappt ${tools[j].id}`);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true, `${width}px: Seite breiter als der Bildschirm`);
    await page.click('#statsBtn');
    const stats = await page.$$eval('#statsBody .stats > *, .stats > *', es => es.map(e => { const r = e.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, fits: e.scrollWidth <= e.clientWidth + 1 }; }));
    for (let i = 0; i < stats.length; i++) { assert.ok(stats[i].fits, `${width}px: Statistikzahl abgeschnitten`); for (let j = i + 1; j < stats.length; j++) assert.ok(!overlap(stats[i], stats[j]), `${width}px: Statistik überlappt`); }
    await page.keyboard.press('Escape');
    await page.click('#archiveBtn');
    const day = await page.$eval('.day', d => { const t = d.querySelector('.t').getBoundingClientRect(), m = d.querySelector('.marks').getBoundingClientRect(); return { t: { left: t.left, right: t.left + d.querySelector('.t').scrollWidth, top: t.top, bottom: t.bottom }, m: { left: m.left, right: m.right, top: m.top, bottom: m.bottom } }; });
    assert.ok(!overlap(day.t, day.m), `${width}px: Archiv-Datum unter den Stufen`);
    noErrors(page);
    await page.context().close();
  }
});
