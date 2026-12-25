/* CIPHRO · Übersetzer Zahlen ↔ Buchstaben. Läuft nur im Browser, speichert und sendet nichts.
   Wird von _dev/tools/seiten.js in die Übersetzer-Seiten eingesetzt (die Texte kommen aus <script id="ub-tx">).
   Regeln wie im Spiel (kern.js): A = 1 … Z = 26, gespiegelt A = 26 … Z = 1, Verschiebung nach 26 wieder bei 1,
   Ä → AE, Ö → OE, Ü → UE, ß → SS, Akzente fallen weg. */
(function () {
  'use strict';
  var TX = JSON.parse(document.getElementById('ub-tx').textContent);
  var form = document.getElementById('ub');
  var inp = document.getElementById('ub-ein'), out = document.getElementById('ub-aus'), reads = document.getElementById('ub-lesarten');
  var label = document.getElementById('ub-label'), hint = document.getElementById('ub-hinweis'), copyBtn = document.getElementById('ub-kopieren');
  var shiftEl = document.getElementById('ub-verschiebung'), sepBox = document.getElementById('ub-trennung');
  var MAX_READINGS = 400, SHOW_READINGS = 24;

  function val(name) { var el = form.querySelector('input[name="' + name + '"]:checked'); return el ? el.value : ''; }
  function shift() { var v = parseInt(shiftEl.value, 10); return isNaN(v) ? 0 : ((v % 26) + 26) % 26; }
  function mirror() { return val('alpha') === 'm'; }
  // Buchstabe (1–26) → Zahl im Code, und zurück
  function enc(n) { if (mirror()) n = 27 - n; return ((n - 1 + shift()) % 26) + 1; }
  function dec(c) { var n = (((c - 1 - shift()) % 26) + 26) % 26 + 1; if (mirror()) n = 27 - n; return String.fromCharCode(64 + n); }

  function plain(s) {
    return s.normalize('NFC').toUpperCase().replace(/ẞ/g, 'SS').replace(/Ä/g, 'AE').replace(/Ö/g, 'OE').replace(/Ü/g, 'UE')
      .replace(/Œ/g, 'OE').replace(/Æ/g, 'AE').normalize('NFD').replace(/[̀-ͯ]/g, '');
  }

  // Alle Zerlegungen einer Ziffernfolge in Zahlen von 1 bis 26 (ohne führende Null). Zuerst zählen, dann aufzählen.
  function countSplits(s) {
    var n = s.length, ways = new Array(n + 1).fill(0);
    ways[n] = 1;
    for (var i = n - 1; i >= 0; i--) {
      if (s[i] === '0') continue;
      ways[i] = ways[i + 1];
      if (i + 1 < n && +s.substr(i, 2) <= 26) ways[i] += ways[i + 2];
    }
    return ways[0];
  }
  function splits(s) {
    var res = [];
    (function go(i, acc) {
      if (i === s.length) { res.push(acc.slice()); return; }
      if (s[i] === '0') return;
      acc.push(+s[i]); go(i + 1, acc); acc.pop();
      if (i + 1 < s.length && +s.substr(i, 2) <= 26) { acc.push(+s.substr(i, 2)); go(i + 2, acc); acc.pop(); }
    })(0, []);
    return res;
  }

  // Trennen Leerzeichen Wörter (sonst Buchstaben)? Ja, wenn Bindestrich, Komma, Punkt oder Strichpunkt zwischen Ziffern
  // die Buchstaben trennt, oder wenn Ziffern ohne Trennung dastehen (wie bei Hard: „821144 812119“ sind zwei Wörter)
  function spacesSplitWords(line) {
    return /\d[-–.,;]\d/.test(line) || line.split(/[\s\/|]+/).some(function (t) {
      return /^\d+$/.test(t) && !(t.length <= 2 && +t >= 1 && +t <= 26);
    });
  }

  function decode(text) {
    var lines = text.split('\n'), result = [], runs = [];
    lines.forEach(function (line) {
      // Leerzeichen um Komma, Strichpunkt, Bindestrich oder Punkt zählen nicht: „8, 1, 21“ ist dasselbe wie „8,1,21“
      line = line.replace(/\s*([-–.,;])\s*/g, '$1');
      var compact = spacesSplitWords(line);
      var words = compact ? line.split(/\s*[\/|]\s*|\s+/) : line.split(/\s*[\/|]\s*|\s{2,}/);
      var outWords = [];
      words.forEach(function (w) {
        var tokens = w.split(compact ? /[-–.,;]+/ : /[\s,;.\-–]+/).filter(function (t) { return t !== ''; });
        if (!tokens.length) return;
        // Ein Wort aus nur einer Ziffernfolge ist ohne Trennung geschrieben: „11“ kann K sein oder AA
        var alone = tokens.length === 1;
        var letters = tokens.map(function (t) {
          if (!/^\d+$/.test(t)) return '?';
          var v = +t, single = t.length <= 2 && v >= 1 && v <= 26;
          var count = single && !alone ? 1 : countSplits(t);
          if (count > 1) runs.push({ digits: t, count: count });
          if (single) return dec(v);
          if (count === 0) return '?';
          if (count === 1) return splits(t)[0].map(dec).join('');
          return '[' + t + ']';
        });
        outWords.push(letters.join(''));
      });
      result.push(outWords.join(' '));
    });
    return { text: result.join('\n').trim(), runs: runs };
  }

  function encode(text) {
    var style = (form.querySelector('select[name="sep"]') || {}).value || 'dash';
    var join = { dash: ['-', ' '], space: [' ', ' / '], comma: [', ', ' / '], none: ['', ' '] }[style] || ['-', ' '];
    return text.split('\n').map(function (line) {
      var words = plain(line).split(/\s+/).map(function (w) { return w.replace(/[^A-Z]/g, ''); }).filter(Boolean);
      var codes = words.map(function (w) { return w.split('').map(function (c) { return enc(c.charCodeAt(0) - 64); }).join(join[0]); });
      // Wäre das Leerzeichen zurückübersetzt eine Buchstabentrennung („1 2 3“ hieße ABC, „11 12“ hieße KL),
      // trennt / die Wörter: „1 / 2 / 3“ = A B C
      var sep = join[1] === ' ' && words.length > 1 && !spacesSplitWords(codes.join(' ')) ? ' / ' : join[1];
      return codes.join(sep);
    }).join('\n').trim();
  }

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  var curDir = null, lastOut = '';
  function update() {
    var dir = val('dir');
    // Richtung gewechselt: Das Ergebnis wird zur neuen Eingabe (wenn es eindeutig war)
    if (curDir && dir !== curDir && lastOut && !/[\[?]/.test(lastOut)) inp.value = lastOut;
    curDir = dir;
    var toLetters = dir === 'num';
    label.textContent = toLetters ? TX.inNum : TX.inTxt;
    hint.textContent = toLetters ? TX.hintNum : TX.hintTxt;
    sepBox.hidden = toLetters;
    copyBtn.textContent = TX.copy;
    grow();
    if (!toLetters) { out.textContent = lastOut = encode(inp.value); reads.innerHTML = ''; return; }
    var r = decode(inp.value);
    out.textContent = lastOut = r.text;
    reads.innerHTML = r.runs.slice(0, 6).map(function (run) {
      if (run.count > MAX_READINGS) return '<p><b>' + esc(run.digits) + '</b>: ' + esc(TX.tooMany) + '</p>';
      var all = splits(run.digits).map(function (p) { return p.map(dec).join(''); });
      all.sort(function (a, b) { return a.length - b.length || (a < b ? -1 : 1); });
      var shown = all.slice(0, SHOW_READINGS).join(' · ');
      return '<p><b>' + esc(run.digits) + '</b>: ' + esc(shown) + (all.length > SHOW_READINGS ? ' ' + esc(TX.more(all.length - SHOW_READINGS)) : '') + '</p>';
    }).join('');
    if (r.runs.length) reads.insertAdjacentHTML('afterbegin', '<p>' + esc(TX.readings) + '</p>');
  }
  TX.more = (function (tpl) { return function (n) { return tpl.replace('{n}', n); }; })(TX.more);

  // Das Eingabefeld wächst mit dem Text (kein Rollbalken, der den Text zur Seite schiebt)
  function grow() { inp.style.height = 'auto'; inp.style.height = (inp.scrollHeight + inp.offsetHeight - inp.clientHeight) + 'px'; }
  window.addEventListener('resize', grow);
  form.addEventListener('input', update);
  form.addEventListener('change', update);
  form.addEventListener('submit', function (e) { e.preventDefault(); });
  copyBtn.addEventListener('click', function () {
    var text = out.textContent;
    if (!text) return;
    var done = function () { copyBtn.textContent = TX.copied; setTimeout(function () { copyBtn.textContent = TX.copy; }, 1600); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback);
    else fallback();
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (err) { /* nichts */ }
      document.body.removeChild(ta);
    }
  });
  document.getElementById('ub-werkzeuge').hidden = false;
  update();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(grow);
})();
