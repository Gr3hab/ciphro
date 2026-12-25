/* CIPHRO · Texte für die erzeugten Seiten (Archiv, Fakten, Übersetzer, Bücher) in allen vier Sprachen.
   Wird von _dev/tools/seiten.js gelesen. Nach jeder Änderung im Ordner _dev „node tools/seiten.js“ ausführen.
   Adressen (Ordnernamen) nicht ändern, wenn die Seiten schon online sind: Suchmaschinen und Links zeigen darauf. */
'use strict';

// Ordnernamen je Sprache: /de/raetsel/54/, /de/fakten/tiere/, /de/zahlen-in-buchstaben/
// Muss zu PAGES in index.html passen (Links im Spiel, ein Test prüft das).
const SLUG = {
  de: { days: 'raetsel', facts: 'fakten', tool: 'zahlen-in-buchstaben' },
  en: { days: 'puzzles', facts: 'facts', tool: 'numbers-to-letters' },
  fr: { days: 'enigmes', facts: 'faits', tool: 'alphabet-en-chiffres' },
  it: { days: 'enigmi', facts: 'fatti', tool: 'alfabeto-numerico' }
};
const BOOKS = 'de/buecher';   // Bücher gibt es bisher nur auf Deutsch

const TOPIC = {
  tiere:        { slug: { de: 'tiere', en: 'animals', fr: 'animaux', it: 'animali' },
                  head: { de: 'Fakten über Tiere', en: 'Animal facts', fr: 'Faits sur les animaux', it: 'Curiosità sugli animali' } },
  pflanzen:     { slug: { de: 'pflanzen-essen', en: 'plants-food', fr: 'plantes-cuisine', it: 'piante-cibo' },
                  head: { de: 'Fakten über Pflanzen und Essen', en: 'Facts about plants and food', fr: 'Faits sur les plantes et la cuisine', it: 'Curiosità su piante e cibo' } },
  weltall:      { slug: { de: 'weltall', en: 'space', fr: 'espace', it: 'spazio' },
                  head: { de: 'Fakten über das Weltall', en: 'Space facts', fr: 'Faits sur l’espace', it: 'Curiosità sullo spazio' } },
  wissenschaft: { slug: { de: 'wissenschaft', en: 'science', fr: 'science', it: 'scienza' },
                  head: { de: 'Fakten aus der Wissenschaft', en: 'Science facts', fr: 'Faits scientifiques', it: 'Curiosità scientifiche' } },
  koerper:      { slug: { de: 'koerper', en: 'human-body', fr: 'corps-humain', it: 'corpo-umano' },
                  head: { de: 'Fakten über den menschlichen Körper', en: 'Facts about the human body', fr: 'Faits sur le corps humain', it: 'Curiosità sul corpo umano' } },
  geschichte:   { slug: { de: 'geschichte', en: 'history', fr: 'histoire', it: 'storia' },
                  head: { de: 'Fakten aus der Geschichte', en: 'History facts', fr: 'Faits historiques', it: 'Curiosità storiche' } },
  geografie:    { slug: { de: 'geografie', en: 'geography', fr: 'geographie', it: 'geografia' },
                  head: { de: 'Fakten aus der Geografie', en: 'Geography facts', fr: 'Faits de géographie', it: 'Curiosità geografiche' } },
  technik:      { slug: { de: 'technik', en: 'technology', fr: 'technologie', it: 'tecnologia' },
                  head: { de: 'Fakten über Technik', en: 'Technology facts', fr: 'Faits sur la technologie', it: 'Curiosità sulla tecnologia' } },
  kultur:       { slug: { de: 'kultur-sprache', en: 'culture-language', fr: 'culture-langue', it: 'cultura-lingua' },
                  head: { de: 'Fakten über Kultur und Sprache', en: 'Facts about culture and language', fr: 'Faits sur la culture et la langue', it: 'Curiosità su cultura e lingua' } },
  oesterreich:  { slug: { de: 'oesterreich', en: 'austria', fr: 'autriche', it: 'austria' },
                  head: { de: 'Fakten über Österreich', en: 'Facts about Austria', fr: 'Faits sur l’Autriche', it: 'Curiosità sull’Austria' } }
};

const T = {
  de: {
    name: 'Deutsch', locale: 'de-AT', og: 'og-de.png?v=3', ogLocale: 'de_AT', legalHash: '',
    play: 'Heute spielen', brandLabel: 'CIPHRO, zum heutigen Rätsel', crumbsLabel: 'Pfad', langsLabel: 'Diese Seite auf',
    nav: { today: 'Heutiges Rätsel', days: 'Alle Rätsel', solutions: 'Alle Lösungen', facts: 'Fakten-Archiv', tool: 'Zahlen in Buchstaben', books: 'Rätselbücher', imprint: 'Impressum', privacy: 'Datenschutz' },
    levels: {
      easy: 'Jede Zahl ist ein Buchstabe: A = 1, B = 2 … Z = 26.',
      hard: 'Dieselben Zahlen wie bei Easy, aber ohne Trennung: 11 kann K sein oder AA.',
      mirror: 'Das Alphabet läuft rückwärts: A = 26, B = 25 … Z = 1. Ohne Trennung.',
      impossible: 'Das Alphabet ist um eine geheime Zahl verschoben. Ohne Trennung.'
    },
    shift: s => `Verschoben um ${s}: A = ${s + 1}, B = ${s + 2} … Z = ${s}.`,
    letters: n => n === 1 ? '1 Buchstabe' : `${n} Buchstaben`,
    // Tagesseite
    dayTitle: (n, d) => `CIPHRO #${n} vom ${d}: Lösungen und Fakten`,
    dayDesc: (n, topics) => `Die vier Zahlencodes von CIPHRO #${n} mit Lösung, Erklärung und Quelle. Themen: ${list(topics, 'und')}.`,
    dayCrumb: n => `Rätsel #${n}`,
    dayLead: 'Die vier Codes dieses Tages. Die Lösungen sind zugeklappt, damit du selbst knacken kannst.',
    playDay: n => `Rätsel #${n} im Spiel lösen`,
    show: 'Lösung zeigen', source: 'Quelle', sources: 'Quellen', playLevel: 'Im Spiel lösen',
    prev: n => `← Rätsel #${n}`, next: n => `Rätsel #${n} →`, newest: 'Heutiges Rätsel →',
    // Alle Rätsel
    daysTitle: 'Alle Rätsel mit Lösungen und Fakten · CIPHRO',
    daysDesc: 'Das Archiv des täglichen Zahlenrätsels CIPHRO: alle bisherigen Zahlencodes mit Lösung, Erklärung und Quelle. Jeden Tag kommt ein neues Rätsel dazu.',
    daysH1: 'Alle Rätsel mit Lösungen',
    daysLead: 'Jeden Tag gibt es bei CIPHRO vier neue Zahlencodes. Sobald ein Tag vorbei ist, stehen hier seine Codes mit Lösung, Erklärung und Quelle.',
    daysFacts: 'Alle Fakten nach Themen',
    // Fakten
    factsTitle: 'Fakten-Archiv: kurze, wahre Fakten mit Quelle · CIPHRO',
    factsDesc: n => `${n} kurze, wahre Fakten aus dem täglichen Zahlenrätsel CIPHRO, sortiert nach Themen: Tiere, Weltall, Geschichte, Österreich und mehr. Jeder mit Quelle.`,
    factsH1: 'Fakten-Archiv',
    factsLead: 'Hinter jedem Code von CIPHRO steckt ein wahrer Fakt. Hier sind alle, die schon geknackt werden konnten, nach Themen sortiert und jeder mit Quelle.',
    latest: n => `Zuletzt aufgedeckt (Rätsel #${n})`,
    byTopic: 'Nach Themen', byDay: 'Alle Rätsel nach Tagen',
    count: n => n === 1 ? '1 Fakt' : `${n} Fakten`,
    topicTitle: head => `${head}: kurz, wahr, mit Quelle · CIPHRO`,
    topicDesc: (head, n) => `${head}: ${n} kurze, wahre Fakten aus dem täglichen Zahlenrätsel CIPHRO, jeder mit Erklärung und Quelle. Jeden Tag kommen neue dazu.`,
    topicLead: 'Jeder dieser Fakten war einmal ein Zahlencode bei CIPHRO. Die neuesten stehen oben.',
    fromDay: (n, level) => `Rätsel #${n}, ${level}`,
    otherTopics: 'Weitere Themen',
    // Übersetzer
    tool: {
      title: 'Zahlen in Buchstaben umwandeln: A1Z26-Übersetzer · CIPHRO',
      desc: 'Zahlen in Buchstaben und Buchstaben in Zahlen übersetzen: A = 1, B = 2 … Z = 26. Mit Spiegel-Alphabet, Verschiebung und Lesarten für Ziffern ohne Trennung.',
      h1: 'Zahlen in Buchstaben umwandeln',
      lead: 'A = 1, B = 2 … Z = 26: Tippe Zahlen ein und lies sofort die Buchstaben, oder umgekehrt. Alles passiert in deinem Browser, es wird nichts gesendet.',
      dirNum: 'Zahlen → Buchstaben', dirTxt: 'Buchstaben → Zahlen', dirLabel: 'Richtung',
      inNum: 'Deine Zahlen', inTxt: 'Dein Text', out: 'Ergebnis', copy: 'Kopieren', copied: 'Kopiert ✓',
      hintNum: 'Zahlen mit Leerzeichen, Komma oder Bindestrich trennen. Wörter mit / trennen, oder mit Leerzeichen, wenn du Bindestriche verwendest.',
      hintTxt: 'Ä, Ö, Ü und ß werden wie im Kreuzworträtsel zu AE, OE, UE und SS, Akzente fallen weg.',
      opts: 'Einstellungen', alpha: 'Alphabet', alphaN: 'normal: A = 1 … Z = 26', alphaM: 'gespiegelt: A = 26 … Z = 1',
      shift: 'Verschiebung', shiftHelp: '0 = keine. Bei 3 ist A = 4.',
      sep: 'Trennung im Ergebnis', sepNone: 'ohne Trennung (wie bei Hard)',
      readings: 'Ohne Trennung geschrieben, mögliche Lesarten:', more: n => `und ${n} weitere`, tooMany: 'zu viele Möglichkeiten, bitte Zahlen trennen',
      invalid: 'keine Zahl von 1 bis 26', noJs: 'Der Übersetzer braucht JavaScript.',
      example: '3 9 16 8 18 15',
      tableH2: 'Die Tabelle: A = 1 bis Z = 26', legend: 'Buchstabe, Zahl, darunter klein die Zahl im gespiegelten Alphabet',
      howH2: 'So funktioniert der Zahlencode',
      how: ['Beim A1Z26-Code bekommt jeder Buchstabe seine Stelle im Alphabet: A ist 1, B ist 2, Z ist 26. Aus HUND wird 8-21-14-4. Ä, Ö, Ü und ß gibt es dabei nicht, sie werden wie im Kreuzworträtsel zu AE, OE, UE und SS.',
        'Ohne Trennung wird es knifflig: 11 kann K sein oder AA. Der Übersetzer zeigt dann alle Lesarten, die mit Zahlen von 1 bis 26 möglich sind.'],
      faqH2: 'Häufige Fragen',
      faq: [
        ['Wie heißt dieser Code?', 'Meist A1Z26, weil A zu 1 und Z zu 26 wird. Man sagt auch Zahlen-Alphabet oder Buchstaben-Zahlen-Code. Er ist eine der einfachsten Geheimschriften und beliebt bei Schnitzeljagden, Escape-Rätseln und im Unterricht.'],
        ['Was ist das Spiegel-Alphabet?', 'Das Alphabet läuft rückwärts: A = 26, B = 25 … Z = 1. Bei CIPHRO ist das die Stufe Mirror. Aus HUND wird dann 19-6-13-23.'],
        ['Und die Verschiebung?', 'Jede Zahl wird um denselben Wert weitergezählt, nach 26 geht es wieder bei 1 los. Bei einer Verschiebung um 3 ist A = 4 und X = 1. Das ist die Caesar-Verschlüsselung mit Zahlen und die Idee hinter der Stufe Impossible.'],
        ['Wird mein Text gespeichert oder gesendet?', 'Nein. Der Übersetzer rechnet nur in deinem Browser. Es wird nichts gespeichert und nichts übertragen.']
      ],
      ctaH2: 'Jeden Tag ein neuer Code',
      cta: 'Bei CIPHRO wartet jeden Tag ein Zahlencode in vier Stufen. Wer ihn knackt, entdeckt einen wahren Fakt.',
      ctaBtn: 'Heutiges Rätsel spielen'
    },
    books: 'Rätselbücher'
  },

  en: {
    name: 'English', locale: 'en-GB', og: 'og-en.png?v=3', ogLocale: 'en_GB', legalHash: '#en',
    play: 'Play today', brandLabel: 'CIPHRO, to today’s puzzle', crumbsLabel: 'Breadcrumb', langsLabel: 'This page in',
    nav: { today: 'Today’s puzzle', days: 'All puzzles', solutions: 'All answers', facts: 'Fact archive', tool: 'Numbers to letters', books: 'Puzzle books (German)', imprint: 'Legal notice', privacy: 'Privacy' },
    levels: {
      easy: 'Each number is a letter: A = 1, B = 2 … Z = 26.',
      hard: 'The same numbers as Easy, but with no separators: 11 could be K or AA.',
      mirror: 'The alphabet runs backwards: A = 26, B = 25 … Z = 1. No separators.',
      impossible: 'The alphabet is shifted by a secret number. No separators.'
    },
    shift: s => `Shifted by ${s}: A = ${s + 1}, B = ${s + 2} … Z = ${s}.`,
    letters: n => n === 1 ? '1 letter' : `${n} letters`,
    dayTitle: (n, d) => `CIPHRO #${n}, ${d}: answers and facts`,
    dayDesc: (n, topics) => `The four number codes of CIPHRO #${n} with answer, explanation and source. Topics: ${list(topics, 'and')}.`,
    dayCrumb: n => `Puzzle #${n}`,
    dayLead: 'This day’s four codes. The answers are folded away so you can crack them yourself.',
    playDay: n => `Solve puzzle #${n} in the game`,
    show: 'Show answer', source: 'Source', sources: 'Sources', playLevel: 'Solve in the game',
    prev: n => `← Puzzle #${n}`, next: n => `Puzzle #${n} →`, newest: 'Today’s puzzle →',
    daysTitle: 'All puzzles with answers and facts · CIPHRO',
    daysDesc: 'The archive of CIPHRO, the daily number puzzle: every code so far with its answer, explanation and source. A new puzzle is added every day.',
    daysH1: 'All puzzles with answers',
    daysLead: 'CIPHRO has four new number codes every day. Once a day is over, its codes appear here with answer, explanation and source.',
    daysFacts: 'All facts by topic',
    factsTitle: 'Fact archive: short, true facts with sources · CIPHRO',
    factsDesc: n => `${n} short, true facts from CIPHRO, the daily number puzzle, sorted by topic: animals, space, history, Austria and more. Each one with its source.`,
    factsH1: 'Fact archive',
    factsLead: 'Every CIPHRO code hides a true fact. Here are all the ones that could already be cracked, sorted by topic and each with its source.',
    latest: n => `Latest facts (puzzle #${n})`,
    byTopic: 'By topic', byDay: 'All puzzles by day',
    count: n => n === 1 ? '1 fact' : `${n} facts`,
    topicTitle: head => `${head}: short, true, with sources · CIPHRO`,
    topicDesc: (head, n) => `${head}: ${n} short, true facts from CIPHRO, the daily number puzzle, each with explanation and source. New ones are added every day.`,
    topicLead: 'Each of these facts was once a CIPHRO number code. The newest are at the top.',
    fromDay: (n, level) => `Puzzle #${n}, ${level}`,
    otherTopics: 'More topics',
    tool: {
      title: 'Numbers to letters: A1Z26 cipher decoder · CIPHRO',
      desc: 'Convert numbers to letters and letters to numbers: A = 1, B = 2 … Z = 26. With reversed alphabet, shift and all readings of digits without separators.',
      h1: 'Numbers to letters converter',
      lead: 'A = 1, B = 2 … Z = 26: type numbers and read the letters straight away, or the other way round. Everything happens in your browser, nothing is sent.',
      dirNum: 'Numbers → letters', dirTxt: 'Letters → numbers', dirLabel: 'Direction',
      inNum: 'Your numbers', inTxt: 'Your text', out: 'Result', copy: 'Copy', copied: 'Copied ✓',
      hintNum: 'Separate numbers with spaces, commas or dashes. Separate words with a slash /, or with a space if you use dashes.',
      hintTxt: 'Accents are dropped (É becomes E), Ä, Ö and Ü become AE, OE and UE.',
      opts: 'Settings', alpha: 'Alphabet', alphaN: 'normal: A = 1 … Z = 26', alphaM: 'reversed: A = 26 … Z = 1',
      shift: 'Shift', shiftHelp: '0 = none. With 3, A = 4.',
      sep: 'Separators in the result', sepNone: 'no separators (like Hard)',
      readings: 'Written without separators, possible readings:', more: n => `and ${n} more`, tooMany: 'too many possibilities, please separate the numbers',
      invalid: 'not a number from 1 to 26', noJs: 'The converter needs JavaScript.',
      example: '3 9 16 8 18 15',
      tableH2: 'The table: A = 1 to Z = 26', legend: 'Letter, number, and below in small print the number in the reversed alphabet',
      howH2: 'How the number code works',
      how: ['In the A1Z26 code every letter gets its place in the alphabet: A is 1, B is 2, Z is 26. CAT becomes 3-1-20. Accents are dropped, so É becomes E.',
        'Without separators it gets tricky: 11 could be K or AA. The converter then shows every reading that works with numbers from 1 to 26.'],
      faqH2: 'Frequently asked questions',
      faq: [
        ['What is this code called?', 'Usually A1Z26, because A becomes 1 and Z becomes 26. It is also called the number alphabet or letter-number code. It is one of the simplest secret codes and popular for treasure hunts, escape rooms and in class.'],
        ['What is the reversed alphabet?', 'The alphabet runs backwards: A = 26, B = 25 … Z = 1. In CIPHRO this is the Mirror level. CAT becomes 24-26-7.'],
        ['And the shift?', 'Every number moves on by the same amount, and after 26 it starts again at 1. With a shift of 3, A = 4 and X = 1. It is the Caesar cipher with numbers, the idea behind the Impossible level.'],
        ['Is my text stored or sent?', 'No. The converter only runs in your browser. Nothing is stored and nothing is sent.']
      ],
      ctaH2: 'A new code every day',
      cta: 'CIPHRO has a new number code every day in four levels. Crack it and discover a true fact.',
      ctaBtn: 'Play today’s puzzle'
    },
    books: 'Puzzle books (German)'
  },

  fr: {
    name: 'Français', locale: 'fr-FR', og: 'og-fr.png?v=1', ogLocale: 'fr_FR', legalHash: '#fr',
    play: 'Jouer', brandLabel: 'CIPHRO, vers l’énigme du jour', crumbsLabel: 'Fil d’Ariane', langsLabel: 'Cette page en',
    nav: { today: 'Énigme du jour', days: 'Toutes les énigmes', solutions: 'Toutes les solutions', facts: 'Archive des faits', tool: 'Alphabet en chiffres', books: 'Livres d’énigmes (en allemand)', imprint: 'Mentions légales', privacy: 'Confidentialité' },
    levels: {
      easy: 'Chaque nombre est une lettre : A = 1, B = 2 … Z = 26.',
      hard: 'Les mêmes nombres qu’en Easy, mais sans séparation : 11 peut être K ou AA.',
      mirror: 'L’alphabet est à l’envers : A = 26, B = 25 … Z = 1. Sans séparation.',
      impossible: 'L’alphabet est décalé d’un nombre secret. Sans séparation.'
    },
    shift: s => `Décalé de ${s} : A = ${s + 1}, B = ${s + 2} … Z = ${s}.`,
    letters: n => n === 1 ? '1 lettre' : `${n} lettres`,
    dayTitle: (n, d) => `CIPHRO #${n} du ${d} : solutions et faits`,
    dayDesc: (n, topics) => `Les quatre codes chiffrés de CIPHRO #${n} avec solution, explication et source. Thèmes : ${list(topics, 'et')}.`,
    dayCrumb: n => `Énigme #${n}`,
    dayLead: 'Les quatre codes de ce jour. Les solutions sont repliées pour que tu puisses les déchiffrer toi-même.',
    playDay: n => `Résoudre l’énigme #${n} dans le jeu`,
    show: 'Voir la solution', source: 'Source', sources: 'Sources', playLevel: 'Résoudre dans le jeu',
    prev: n => `← Énigme #${n}`, next: n => `Énigme #${n} →`, newest: 'Énigme du jour →',
    daysTitle: 'Toutes les énigmes avec solutions et faits · CIPHRO',
    daysDesc: 'L’archive de CIPHRO, l’énigme chiffrée du jour : tous les codes déjà parus avec solution, explication et source. Une nouvelle énigme s’ajoute chaque jour.',
    daysH1: 'Toutes les énigmes avec solutions',
    daysLead: 'Chaque jour, CIPHRO propose quatre nouveaux codes chiffrés. Une fois la journée terminée, ses codes apparaissent ici avec solution, explication et source.',
    daysFacts: 'Tous les faits par thème',
    factsTitle: 'Archive des faits : courts, vrais, avec sources · CIPHRO',
    factsDesc: n => `${n} faits courts et vrais tirés de CIPHRO, l’énigme chiffrée du jour, classés par thème : animaux, espace, histoire, Autriche et plus. Chacun avec sa source.`,
    factsH1: 'Archive des faits',
    factsLead: 'Derrière chaque code de CIPHRO se cache un fait vrai. Voici tous ceux qui ont déjà pu être déchiffrés, classés par thème et chacun avec sa source.',
    latest: n => `Derniers faits (énigme #${n})`,
    byTopic: 'Par thème', byDay: 'Toutes les énigmes par jour',
    count: n => n === 1 ? '1 fait' : `${n} faits`,
    topicTitle: head => `${head} : courts, vrais, avec sources · CIPHRO`,
    topicDesc: (head, n) => `${head} : ${n} faits courts et vrais tirés de CIPHRO, l’énigme chiffrée du jour, chacun avec explication et source. De nouveaux chaque jour.`,
    topicLead: 'Chacun de ces faits a été un code chiffré de CIPHRO. Les plus récents sont en haut.',
    fromDay: (n, level) => `Énigme #${n}, ${level}`,
    otherTopics: 'Autres thèmes',
    tool: {
      title: 'Alphabet en chiffres : décodeur A1Z26 (A = 1, B = 2…) · CIPHRO',
      desc: 'Convertir des nombres en lettres et des lettres en nombres : A = 1, B = 2 … Z = 26. Avec alphabet inversé, décalage et lectures des chiffres sans séparation.',
      h1: 'Alphabet en chiffres : décodeur A1Z26',
      lead: 'A = 1, B = 2 … Z = 26 : tape des nombres et lis aussitôt les lettres, ou l’inverse. Tout se passe dans ton navigateur, rien n’est envoyé.',
      dirNum: 'Nombres → lettres', dirTxt: 'Lettres → nombres', dirLabel: 'Sens',
      inNum: 'Tes nombres', inTxt: 'Ton texte', out: 'Résultat', copy: 'Copier', copied: 'Copié ✓',
      hintNum: 'Sépare les nombres par des espaces, des virgules ou des tirets. Sépare les mots par une barre /, ou par un espace si tu utilises des tirets.',
      hintTxt: 'Les accents disparaissent comme dans les mots croisés : É devient E, Œ devient OE.',
      opts: 'Réglages', alpha: 'Alphabet', alphaN: 'normal : A = 1 … Z = 26', alphaM: 'inversé : A = 26 … Z = 1',
      shift: 'Décalage', shiftHelp: '0 = aucun. Avec 3, A = 4.',
      sep: 'Séparation dans le résultat', sepNone: 'sans séparation (comme en Hard)',
      readings: 'Écrit sans séparation, lectures possibles :', more: n => `et ${n} autres`, tooMany: 'trop de possibilités, sépare les nombres',
      invalid: 'pas un nombre de 1 à 26', noJs: 'Le décodeur a besoin de JavaScript.',
      example: '3 9 16 8 18 15',
      tableH2: 'Le tableau : A = 1 à Z = 26', legend: 'Lettre, nombre, et en petit dessous le nombre dans l’alphabet inversé',
      howH2: 'Comment fonctionne le code',
      how: ['Dans le code A1Z26, chaque lettre prend sa place dans l’alphabet : A vaut 1, B vaut 2, Z vaut 26. CHAT devient 3-8-1-20. Les accents disparaissent comme dans les mots croisés : É devient E.',
        'Sans séparation, ça se corse : 11 peut être K ou AA. Le décodeur affiche alors toutes les lectures possibles avec des nombres de 1 à 26.'],
      faqH2: 'Questions fréquentes',
      faq: [
        ['Comment s’appelle ce code ?', 'Le plus souvent A1Z26, car A devient 1 et Z devient 26. On parle aussi d’alphabet numérique. C’est l’un des codes secrets les plus simples, très apprécié pour les chasses au trésor, les escape games et en classe.'],
        ['Qu’est-ce que l’alphabet inversé ?', 'L’alphabet se lit à l’envers : A = 26, B = 25 … Z = 1. Chez CIPHRO, c’est le niveau Mirror. CHAT devient alors 24-19-26-7.'],
        ['Et le décalage ?', 'Chaque nombre avance de la même valeur, et après 26 on repart à 1. Avec un décalage de 3, A = 4 et X = 1. C’est le chiffre de César avec des nombres, l’idée du niveau Impossible.'],
        ['Mon texte est-il enregistré ou envoyé ?', 'Non. Le décodeur calcule uniquement dans ton navigateur. Rien n’est enregistré ni transmis.']
      ],
      ctaH2: 'Un nouveau code chaque jour',
      cta: 'Chez CIPHRO, un code chiffré t’attend chaque jour en quatre niveaux. Déchiffre-le et découvre un fait vrai.',
      ctaBtn: 'Jouer à l’énigme du jour'
    },
    books: 'Livres d’énigmes (en allemand)'
  },

  it: {
    name: 'Italiano', locale: 'it-IT', og: 'og-it.png?v=1', ogLocale: 'it_IT', legalHash: '#it',
    play: 'Gioca oggi', brandLabel: 'CIPHRO, all’enigma di oggi', crumbsLabel: 'Percorso', langsLabel: 'Questa pagina in',
    nav: { today: 'Enigma di oggi', days: 'Tutti gli enigmi', solutions: 'Tutte le soluzioni', facts: 'Archivio delle curiosità', tool: 'Alfabeto numerico', books: 'Libri di enigmi (in tedesco)', imprint: 'Note legali', privacy: 'Privacy' },
    levels: {
      easy: 'Ogni numero è una lettera: A = 1, B = 2 … Z = 26.',
      hard: 'Gli stessi numeri di Easy, ma senza divisione: 11 può essere K o AA.',
      mirror: 'L’alfabeto va al contrario: A = 26, B = 25 … Z = 1. Senza divisione.',
      impossible: 'L’alfabeto è spostato di un numero segreto. Senza divisione.'
    },
    shift: s => `Spostato di ${s}: A = ${s + 1}, B = ${s + 2} … Z = ${s}.`,
    letters: n => n === 1 ? '1 lettera' : `${n} lettere`,
    dayTitle: (n, d) => `CIPHRO #${n} del ${d}: soluzioni e curiosità`,
    dayDesc: (n, topics) => `I quattro codici numerici di CIPHRO #${n} con soluzione, spiegazione e fonte. Temi: ${list(topics, 'e')}.`,
    dayCrumb: n => `Enigma #${n}`,
    dayLead: 'I quattro codici di questo giorno. Le soluzioni sono nascoste, così puoi decifrarle da solo.',
    playDay: n => `Risolvi l’enigma #${n} nel gioco`,
    show: 'Mostra la soluzione', source: 'Fonte', sources: 'Fonti', playLevel: 'Risolvi nel gioco',
    prev: n => `← Enigma #${n}`, next: n => `Enigma #${n} →`, newest: 'Enigma di oggi →',
    daysTitle: 'Tutti gli enigmi con soluzioni e curiosità · CIPHRO',
    daysDesc: 'L’archivio di CIPHRO, l’enigma numerico del giorno: tutti i codici usciti finora con soluzione, spiegazione e fonte. Ogni giorno se ne aggiunge uno nuovo.',
    daysH1: 'Tutti gli enigmi con soluzioni',
    daysLead: 'Ogni giorno CIPHRO propone quattro nuovi codici numerici. Quando il giorno è finito, i suoi codici compaiono qui con soluzione, spiegazione e fonte.',
    daysFacts: 'Tutte le curiosità per tema',
    factsTitle: 'Archivio delle curiosità: brevi, vere, con fonti · CIPHRO',
    factsDesc: n => `${n} curiosità brevi e vere da CIPHRO, l’enigma numerico del giorno, ordinate per tema: animali, spazio, storia, Austria e altro. Ognuna con la sua fonte.`,
    factsH1: 'Archivio delle curiosità',
    factsLead: 'Dietro ogni codice di CIPHRO si nasconde un fatto vero. Qui ci sono tutti quelli già decifrabili, ordinati per tema e ognuno con la sua fonte.',
    latest: n => `Ultime curiosità (enigma #${n})`,
    byTopic: 'Per tema', byDay: 'Tutti gli enigmi per giorno',
    count: n => n === 1 ? '1 curiosità' : `${n} curiosità`,
    topicTitle: head => `${head}: brevi, vere, con fonti · CIPHRO`,
    topicDesc: (head, n) => `${head}: ${n} fatti brevi e veri da CIPHRO, l’enigma numerico del giorno, ognuno con spiegazione e fonte. Ogni giorno se ne aggiungono di nuovi.`,
    topicLead: 'Ognuno di questi fatti è stato un codice numerico di CIPHRO. I più recenti sono in alto.',
    fromDay: (n, level) => `Enigma #${n}, ${level}`,
    otherTopics: 'Altri temi',
    tool: {
      title: 'Alfabeto numerico: decodificatore A1Z26 (A = 1, B = 2…) · CIPHRO',
      desc: 'Converti numeri in lettere e lettere in numeri: A = 1, B = 2 … Z = 26. Con alfabeto inverso, spostamento e tutte le letture delle cifre senza divisione.',
      h1: 'Alfabeto numerico: decodificatore A1Z26',
      lead: 'A = 1, B = 2 … Z = 26: scrivi dei numeri e leggi subito le lettere, o il contrario. Tutto avviene nel tuo browser, non viene inviato nulla.',
      dirNum: 'Numeri → lettere', dirTxt: 'Lettere → numeri', dirLabel: 'Direzione',
      inNum: 'I tuoi numeri', inTxt: 'Il tuo testo', out: 'Risultato', copy: 'Copia', copied: 'Copiato ✓',
      hintNum: 'Separa i numeri con spazi, virgole o trattini. Separa le parole con una barra /, oppure con uno spazio se usi i trattini.',
      hintTxt: 'Gli accenti spariscono come nelle parole crociate: È diventa E.',
      opts: 'Impostazioni', alpha: 'Alfabeto', alphaN: 'normale: A = 1 … Z = 26', alphaM: 'inverso: A = 26 … Z = 1',
      shift: 'Spostamento', shiftHelp: '0 = nessuno. Con 3, A = 4.',
      sep: 'Divisione nel risultato', sepNone: 'senza divisione (come in Hard)',
      readings: 'Scritto senza divisione, letture possibili:', more: n => `e altre ${n}`, tooMany: 'troppe possibilità, separa i numeri',
      invalid: 'non è un numero da 1 a 26', noJs: 'Il decodificatore ha bisogno di JavaScript.',
      example: '3 9 16 8 18 15',
      tableH2: 'La tabella: da A = 1 a Z = 26', legend: 'Lettera, numero e, in piccolo sotto, il numero nell’alfabeto inverso',
      howH2: 'Come funziona il codice',
      how: ['Nel codice A1Z26 ogni lettera prende il suo posto nell’alfabeto: A vale 1, B vale 2, Z vale 26. CANE diventa 3-1-14-5. Gli accenti spariscono come nelle parole crociate: È diventa E.',
        'Senza divisione diventa difficile: 11 può essere K o AA. Il decodificatore mostra allora tutte le letture possibili con numeri da 1 a 26.'],
      faqH2: 'Domande frequenti',
      faq: [
        ['Come si chiama questo codice?', 'Di solito A1Z26, perché A diventa 1 e Z diventa 26. Si chiama anche alfabeto numerico. È uno dei codici segreti più semplici, amato per cacce al tesoro, escape room e a scuola.'],
        ['Che cos’è l’alfabeto inverso?', 'L’alfabeto va al contrario: A = 26, B = 25 … Z = 1. In CIPHRO è il livello Mirror. CANE diventa 24-26-13-22.'],
        ['E lo spostamento?', 'Ogni numero avanza dello stesso valore, e dopo 26 si riparte da 1. Con uno spostamento di 3, A = 4 e X = 1. È il cifrario di Cesare con i numeri, l’idea del livello Impossible.'],
        ['Il mio testo viene salvato o inviato?', 'No. Il decodificatore calcola solo nel tuo browser. Non viene salvato né trasmesso nulla.']
      ],
      ctaH2: 'Ogni giorno un nuovo codice',
      cta: 'Su CIPHRO ti aspetta ogni giorno un codice numerico in quattro livelli. Decifralo e scopri un fatto vero.',
      ctaBtn: 'Gioca all’enigma di oggi'
    },
    books: 'Libri di enigmi (in tedesco)'
  }
};

// „A, B und C“
function list(items, and) {
  return items.length < 2 ? items.join('') : items.slice(0, -1).join(', ') + ' ' + and + ' ' + items[items.length - 1];
}

// Bücherseite (nur Deutsch). Angaben wie auf Amazon, nichts erfinden. Neues Buch: hier eintragen, Bild nach bilder/.
const BOOK_PAGE = {
  title: 'Rätselbücher von CIPHRO: Zahlencodes zum Mitnehmen',
  desc: 'Die Rätselbücher zum täglichen Zahlenrätsel CIPHRO: der Adventskalender mit 24 Weihnachtsfakten und bald das Tierreich mit 50 Tierrätseln. Zum Knacken mit Stift.',
  h1: 'CIPHRO Rätselbücher',
  lead: 'Das Zahlenrätsel zum Mitnehmen: Jede Zahl ist ein Buchstabe, hinter jedem Code steckt ein wahrer Fakt. Zum Knacken mit Stift und Papier, allein oder gegeneinander.',
  onlineH2: 'Lieber gleich am Handy?',
  online: 'Online gibt es jeden Tag vier neue Codes, kostenlos und ohne Anmeldung.',
  list: [
    {
      id: 'adventskalender', name: 'CIPHRO Adventskalender', badge: 'Jetzt erhältlich',
      fullName: 'CIPHRO Adventskalender: 24 Zahlencodes knacken, 24 wahre Weihnachtsfakten entdecken – das Rätselbuch für die ganze Familie',
      sub: '24 Zahlencodes knacken, 24 wahre Weihnachtsfakten entdecken – das Rätselbuch für die ganze Familie',
      img: 'bilder/ciphro-adventskalender.jpg', imgW: 480, imgH: 622, alt: 'Cover des CIPHRO Adventskalenders: 24 Türchen mit den Zahlen 1 bis 24 und ihren Buchstaben',
      text: ['Hinter den 24 Türchen warten keine Schokolade und kein Spielzeug, sondern Zahlencodes. Wer einen Code knackt, entdeckt einen überraschenden Fakt rund um Weihnachten, vom ersten gedruckten Adventskalender bis zu Weihnachtsfakten im Weltall.',
        'Für jedes Türchen gibt es eine Seite für die Zeitmessung: Findet heraus, wer von euch die Codes am schnellsten knackt. Die Regel und der Schlüssel stehen auf der zweiten Seite.'],
      facts: [['Autoren', 'Ervin Curic, Lukas Greil'], ['Format', 'Taschenbuch, 51 Seiten'], ['Sprache', 'Deutsch']],
      authors: ['Ervin Curic', 'Lukas Greil'], pages: 51,
      url: 'https://amzn.eu/d/0ij969YA', button: 'Bei Amazon ansehen'
    },
    {
      id: 'tierreich', name: 'CIPHRO Tierreich', badge: 'Erscheint demnächst', button: 'Bald bei Amazon',   // sobald erhältlich: url eintragen, badge und button ändern
      sub: 'Das Zahlencode-Rätselbuch',
      img: 'bilder/ciphro-tierreich.jpg', imgW: 480, imgH: 621, alt: 'Cover von CIPHRO Tierreich: Pfotenabdrücke und drei Zahlencodes mit der Frage „Welche Tiere verstecken sich hier?“',
      text: ['50 Rätsel, 50 verblüffende Tierfakten, vier Schwierigkeitsgrade: 30 × Easy, 15 × Hard, 4 × Mirror und 1 × Impossible. Welche Tiere verstecken sich hinter den Codes?',
        'Sobald das Buch erhältlich ist, steht der Link hier.'],
      facts: [['Rätsel', '50, in vier Stufen'], ['Format', 'Großformat 21,6 × 27,9 cm'], ['Sprache', 'Deutsch']]
    }
  ]
};

module.exports = { SLUG, BOOKS, TOPIC, T, BOOK_PAGE, list };
