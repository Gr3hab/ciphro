/* Misst, ob alles spiegelgleich um die Mittelachse liegt (Wunsch von Lukas, 25. Dezember 2026: „alles soll perfekt symmetrisch sein“).
   Läuft in der Seite (page.evaluate(schief, '#settingsDlg')). Gibt Texte zurück, was mehr als 1 Pixel danebenliegt.
   Nicht gemessen: Rätselwörter auf dem Blatt (am Karo ausgerichtet), Zeilen im Archiv-Fenster und die aufklappbare Anleitung
   (Text links, Zeichen rechts, gleiche Ränder). */
'use strict';

function schief(rootSel) {
  const root = document.querySelector(rootSel), R = root.getBoundingClientRect(), axis = (R.left + R.right) / 2, out = [];
  const name = el => `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${el.className && typeof el.className === 'string' ? '.' + el.className.trim().replace(/\s+/g, '.') : ''} „${(el.textContent || '').trim().slice(0, 24)}“`;
  const vis = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !el.closest('.sr') && getComputedStyle(el).visibility !== 'hidden'; };
  const mid = (l, r, what) => { const d = (l + r) / 2 - axis; if (Math.abs(d) > 1) out.push(`${what}: ${d.toFixed(1)} px neben der Mitte`); };
  const all = sel => [...root.querySelectorAll(sel)].filter(vis);
  // Elemente zeilenweise: [[Rechteck, …], …]
  const rows = (els, tol) => { const o = []; els.forEach(e => { const r = e.getBoundingClientRect(), y = (r.top + r.bottom) / 2; const k = o.find(x => Math.abs(x.y - y) < tol); if (k) k.r.push(r); else o.push({ y, r: [r] }); }); return o.map(x => x.r); };

  // 1. Text: jede Zeile mittig. Geteilte Spalten (Bücher, Kacheln, Felder) zählen um die Mitte ihrer Spalte
  all('h1, h2, h3, p, legend, .lbl, .eyebrow, .res-label, .res-time, .sc-mode, .sc-meta, .set > label, dt, dd, main li').forEach(el => {
    if (el.closest('.more-list, .code, .az, .week, .day, .crumbs') || el.querySelector('p, li, h2')) return;
    const col = el.closest('.book, .topics-list li'), c = col ? (() => { const r = col.getBoundingClientRect(); return (r.left + r.right) / 2; })() : axis;
    const rg = document.createRange(); rg.selectNodeContents(el);
    const lines = [];
    [...rg.getClientRects()].filter(r => r.width > 1).forEach(r => { const y = (r.top + r.bottom) / 2, k = lines.find(x => Math.abs(x.y - y) < 9); if (k) { k.l = Math.min(k.l, r.left); k.r = Math.max(k.r, r.right); } else lines.push({ y, l: r.left, r: r.right }); });
    lines.forEach(x => { const d = (x.l + x.r) / 2 - c; if (Math.abs(d) > 1) out.push(`${name(el)}: ${d.toFixed(1)} px neben der Mitte`); });
  });
  // 2. Gruppen: links und rechts gleich viel Platz
  all('main, .top, .brand, .modes, .rulechip, .tools, .kb, .dock > *, .seg, .actions-row, .actions-col, .actions, .links, .stats, .week, .table, .days, .day, .more-list, .demo2, .demo-keys, .intro-foot, input[type=url], textarea, select, details, summary, .out, .set > .btn, .dlg > .btn, .top > .btn, .cta-row, .books, .pager, .puzzle, .tool:not(button), .foot, .foot > *, #startBtn, #ub-kopieren')
    .forEach(el => { const r = el.getBoundingClientRect(); mid(r.left, r.right, name(el)); });
  // 3. Felder und Knöpfe in einer Gruppe sind gleich breit
  all('.seg, .actions-row, .actions, .modes, .tools, .cta-row.two, .topics-list').forEach(el => { const w = [...el.children].filter(vis).map(c => c.getBoundingClientRect().width); if (w.length && Math.max(...w) - Math.min(...w) > 1) out.push(`${name(el)}: ungleich breit ${w.map(x => x.toFixed(1)).join(' / ')}`); });
  // 4. Zeilen mit mehreren Dingen: das erste liegt links so weit außen wie das letzte rechts, das zweite wie das vorletzte …
  const mirror = (els, what, same) => { const rs = rows(els, 12); rs.forEach(r => { const c = r.map(x => (x.left + x.right) / 2).sort((a, b) => a - b); c.forEach((x, i) => { if (same) mid(x, c[c.length - 1 - i], what); }); mid(Math.min(...r.map(x => x.left)), Math.max(...r.map(x => x.right)), what); }); return rs; };
  all('.az, .code, .crumbs ol, .topics-list, .kbrow').forEach(el => mirror([...el.children].filter(vis), name(el), false));
  all('.links, .foot .grid, .foot .langs').forEach(el => {
    // Felder statt Wörter messen: Jedes Wort sitzt in der Mitte seines gleich breiten Felds
    const rs = mirrorCells(el); rs.forEach(n => { if (n !== rs[0]) out.push(`${name(el)}: ungleich viele Links je Zeile (${rs.join(', ')})`); });
  });
  function mirrorCells(el) {
    const links = [...el.querySelectorAll('a, strong')], rs = rows(links, 14);
    rs.forEach(r => { const c = r.map(x => (x.left + x.right) / 2).sort((a, b) => a - b); c.forEach((x, i) => mid(x, c[c.length - 1 - i], name(el))); });
    return rs.map(r => r.length);
  }
  // 5. Kopf im Spiel: zwei Symbole links, zwei rechts, spiegelgleich
  const icons = [...root.querySelectorAll('.top .ib')].filter(vis);
  if (icons.length) { const r = icons.map(i => i.getBoundingClientRect()).sort((a, b) => a.left - b.left); if (r.length !== 4) out.push('Kopf: nicht vier Symbole'); mid(r[0].left, r[3].right, 'Kopf außen'); mid(r[1].left, r[2].right, 'Kopf innen'); }
  return out;
}

module.exports = { schief };
