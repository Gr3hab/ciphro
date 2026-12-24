/* CIPHRO · Geänderte Adressen an IndexNow melden
   IndexNow sagt Bing (und damit Yahoo, DuckDuckGo, Ecosia) sowie Yandex, Seznam und Naver Bescheid, dass sich Seiten
   geändert haben. Google nimmt nicht teil, dafür gibt es sitemap.xml und die Search Console.
   Der Schlüssel ist öffentlich (Datei <schlüssel>.txt im Hauptordner), das ist so vorgesehen.

   Aufruf (aus dem Hauptordner oder aus _dev):
     node _dev/tools/indexnow.js --alle               alle Adressen aus sitemap.xml
     node _dev/tools/indexnow.js --dateien liste.txt  Adressen zu geänderten Dateien (eine pro Zeile, z. B. aus git diff)
     node _dev/tools/indexnow.js --urls liste.txt     fertige Adressen (eine pro Zeile, z. B. von tools/seiten.js --urls)
     dazu --trocken: nur anzeigen, nichts schicken
   Gemeldet wird nur, was auch in sitemap.xml steht (keine 404-Seite, kein Impressum). */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const HOST = 'ciphro.eu';
const SITE = `https://${HOST}/`;

function key() {
  const f = fs.readdirSync(ROOT).find(x => /^[0-9a-f]{32}\.txt$/.test(x));
  if (!f) throw new Error('IndexNow-Schlüsseldatei fehlt im Hauptordner');
  return f.slice(0, 32);
}
function sitemapUrls() {
  const sm = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
  return [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
}
// Datei im Repository → Adresse. Spiellogik oder Fakten geändert: die Spielseiten
function urlsForFiles(files) {
  const out = new Set();
  for (const f of files.map(x => x.trim()).filter(Boolean)) {
    if (f === 'fakten.js' || f === 'kern.js') ['', 'de/', 'en/', 'fr/', 'it/'].forEach(x => out.add(SITE + x));
    else if (f === 'index.html') out.add(SITE);
    else if (/(^|\/)index\.html$/.test(f)) out.add(SITE + f.replace(/index\.html$/, ''));
  }
  return [...out];
}

async function main() {
  const args = process.argv.slice(2);
  const arg = name => args.includes(name) ? args[args.indexOf(name) + 1] : null;
  const lines = file => fs.readFileSync(file, 'utf8').split('\n').map(s => s.trim()).filter(Boolean);
  const known = new Set(sitemapUrls());
  let urls;
  if (args.includes('--alle')) urls = [...known];
  else if (arg('--dateien')) urls = urlsForFiles(lines(arg('--dateien')));
  else if (arg('--urls')) urls = lines(arg('--urls'));
  else { console.error('Aufruf: --alle | --dateien liste.txt | --urls liste.txt [--trocken]'); process.exit(2); }
  urls = [...new Set(urls)].filter(u => known.has(u)).slice(0, 10000);
  if (!urls.length) { console.log('Nichts zu melden.'); return; }
  const k = key();
  const body = { host: HOST, key: k, keyLocation: `${SITE}${k}.txt`, urlList: urls };
  if (args.includes('--trocken')) { console.log(JSON.stringify(body, null, 1)); return; }
  const res = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: JSON.stringify(body)
  });
  console.log(`IndexNow: ${urls.length} Adressen gemeldet, Antwort ${res.status}`);
  if (res.status !== 200 && res.status !== 202) { console.error(await res.text()); process.exit(1); }
}

if (require.main === module) main().catch(e => { console.error(e); process.exit(1); });
module.exports = { urlsForFiles, sitemapUrls, key };
