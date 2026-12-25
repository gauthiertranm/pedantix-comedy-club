// node tests-nyt.js  (Playwright + Chromium requis ; nyt.html n'a aucune dépendance)
// Page testée : Wikipédia FR « Comedy club ».
const { chromium } = require('playwright');
const path = require('path');
let fails = 0;
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) { fails++; console.log('FAIL', m, '→', JSON.stringify(a), '≠', JSON.stringify(b)); } else console.log('ok  ', m); };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  await p.route(/fonts\.g/, r => r.abort());
  await p.goto('file://' + path.resolve(__dirname, 'index.html'));
  const P = (fn, ...a) => p.evaluate(([f, a]) => eval('(' + f + ')')(window.Pedantix, ...a), [fn.toString(), a]);
  const same = async (x, y) => eq(await P((P, x, y) => P.lemmaFor(x) === P.lemmaFor(y), x, y), true, `${x} = ${y}`);
  const diff = async (x, y) => eq(await P((P, x, y) => P.lemmaFor(x) === P.lemmaFor(y), x, y), false, `${x} ≠ ${y}`);
  // --- Règles de formes : pluriel/singulier, féminin/masculin, infinitif/conjugué, irréguliers
  for (const [x, y] of [
    ['comiques','comique'],['humoristes','humoriste'],['américains','américain'],['américaine','américain'],['établissements','établissement'],
    ['clubs','club'],['bars','bar'],['célèbres','célèbre'],['années','année'],['cafés','café'],['exemples','exemple'],
    ['commencé','commencer'],['commencer','commencent'],['révélés','révéler'],['révélé','révèle'],['accueillait','accueillir'],['accueillir','accueille'],
    ['proposant','proposer'],['proposer','propose'],['disposant','disposer'],['trouve','trouver'],['citer','cite'],['existe','exister'],['apparait','apparaître'],['apparaît','apparaître'],
    ['consacré','consacrer'],['consacrée','consacrer'],['basée','baser'],['comparables','comparable'],['généralement','généralement'],
    ['est','sont'],['être','est'],['est','était'],['ont','avoir'],['a','ont'],['peut','pouvoir'],['peut','pourrait'],['va','aller'],['fait','faire'],['dit','dire'],
    ['les','le'],['la','le'],['des','des'],['une','un'],['aux','aux'],['Comedy','comedy'],['NEW','new']]) await same(x, y);
  await diff('à', 'a'); await diff('dans', 'dan'); await diff('comme', 'comment'); await diff('bar', 'bal'); await diff('club', 'clue');
  eq(await P(P => P.guessLemma("l'humour") === P.lemmaFor('humour')), true, "l'humour → humour");
  eq(await P(P => P.guessLemma("d’établissement") === P.lemmaFor('établissement')), true, "d’établissement → établissement");
  // --- Texte exact de la page, tout caché
  const total = await p.$$eval('.w', e => e.filter(x => !x.dataset.tied).length);
  eq(total > 500 && total <= 800, true, 'nombre de mots cachés : ' + total);
  eq(await p.$$eval('.hid', e => e.length) >= total, true, 'tout est caché au départ');
  eq(await p.$$eval('.headline .w', e => e.map(x => x.dataset.orig).join(' ')), 'Comedy club', 'le titre caché est « Comedy club »');
  eq(await p.$$eval('.w', e => e.filter(x => x.textContent === 's').length), 0, 'pas de bloc « s »');
  eq(await p.$$eval('.w[data-tied]', e => e.length > 3), true, "élisions (l', d') cachées et non comptées");
  // --- Mise en page visible d'emblée, sans mot de contenu du texte caché
  const chrome = await p.evaluate(() => { const P = window.Pedantix;
    const hid = new Set([...document.querySelectorAll('.w')].map(x => x.dataset.lemma));
    const words = [...document.querySelectorAll('[data-show],.chrome')].flatMap(e => e.textContent.match(/[\p{L}\p{N}]+/gu) || []);
    return { words: words.length, clash: words.filter(w => w.length > 4 && !/^(plus|news|janvier|février|mars|avril|juin|juillet|août|septembre|octobre|novembre|décembre)$/i.test(w) && hid.has(P.lemmaFor(w))) }; });
  eq(chrome.words > 20, true, 'mots de mise en page visibles : ' + chrome.words);
  eq(chrome.clash, [], 'aucun mot de contenu de la mise en page ne figure dans le texte caché');
  const today = await p.evaluate(() => { const d = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); return d[0].toUpperCase() + d.slice(1); });
  eq(await p.$eval('.dateline [data-zone=date]', e => e.textContent), today, 'date du jour : ' + today);
  eq(await p.$eval('.byline', e => e.textContent.includes(new Date().getFullYear().toString())), true, 'signature datée');
  eq(await p.$eval('.logo', e => e.textContent), "Santa's news", 'nom du journal visible');
  // --- Date du jour dans le bandeau et la signature, titre de la page
  const full = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  eq(await p.$eval('[data-zone=date]', e => e.textContent.toLowerCase()), full.toLowerCase(), 'bandeau : date du jour = ' + full);
  eq(await p.$eval('[data-zone=byline]', e => e.textContent.includes(String(new Date().getFullYear()))), true, 'signature : année du jour');
  eq(await p.title(), "Santa's news : devine la page", 'titre de la page');
  // --- Jeu : une forme révèle toutes les formes présentes dans le texte
  const shown = async re => p.$$eval('.w:not(.hid)', (e, r) => e.map(x => x.dataset.orig.toLowerCase()).filter(t => new RegExp(r).test(t)), re.source);
  const sub = (g) => P((P, g) => P.submit(g), g);
  for (const [guess, re, min] of [
      ['humoriste', /^humoristes?$/, 1], ['comique', /^comiques?$/, 1], ['établissements', /^établissements?$/, 3], ['américain', /^américains?$/, 1],
      ['commencer', /^commencé$/, 1], ['révéler', /^révélés$/, 1], ['citer', /^citer$/, 1], ['proposer', /^proposant$/, 1], ['disposer', /^disposant$/, 1],
      ['accueillir', /^accueillait$/, 1], ['apparaître', /^apparait$/, 1], ['trouver', /^trouve$/, 1], ['exister', /^existe$/, 1],
      ['année', /^années$/, 1], ['célèbre', /^célèbres$/, 1], ['être', /^(est)$/, 1], ['avoir', /^(ont)$/, 1], ['pouvoir', /^(peut)$/, 1],
      ['le', /^(le|la|les)$/, 4], ['un', /^(un|une)$/, 2]]) {
    await sub(guess);
    const got = await shown(re);
    eq(got.length >= min, true, `« ${guess} » révèle ${got.length} forme(s) : ${[...new Set(got)].join(', ')}`);
  }
  await p.reload();
  await sub('clubs');
  eq((await shown(/^clubs?$/)).length >= 6, true, 'pluriel tapé → singulier et pluriel du texte');
  eq(await P(P => P.submit('club')), 'seen', 'club = clubs : pas recompté');
  // --- Gris : mot proche
  await sub('humours');
  await p.reload();
  await sub('restau');
  eq(await p.$$eval('.w.near', e => e.some(x => x.dataset.orig.toLowerCase() === 'restaurant' && x.textContent === 'restau')), true, 'mot proche (trop loin pour une faute) : boîte « restaurant » grisée');
  await sub('cabaret');
  eq(await p.$$eval('.w.near', e => e.some(x => x.dataset.orig.toLowerCase() === 'bar' && x.textContent === 'cabaret')), true, 'voisin de sens : cabaret grise bar');
  await sub('restaurant');
  eq(await p.$$eval('.w.near', e => e.some(x => x.dataset.orig.toLowerCase() === 'restaurant')), false, 'trouvé → plus de gris');
  // --- Longueur au clic
  await p.click('.w.hid');
  eq(await p.$eval('.w.peek', e => e.textContent === String(e.dataset.orig.length)), true, 'clic : longueur du mot');
  await p.waitForTimeout(2200);
  eq(await p.$$eval('.w.peek', e => e.length), 0, 'longueur masquée après 2 s');
  // --- Fautes de frappe et saisies tolérées
  const fresh = async () => { await p.reload(); };
  for (const [typo, re, what] of [
      ['restaurnat', /^restaurant$/, 'transposition'], ['restaurrant', /^restaurant$/, 'lettre en trop'], ['restaurat', /^restaurant$/, 'lettre manquante'],
      ['restaurent', /^restaurant$/, 'lettre fausse'], ['humoristte', /^humoristes$/, 'doublon'], ['americian', /^américains$/, 'transposition'],
      ['établisement', /^établissements?$/, 'lettre manquante (13 lettres)'], ['etablissment', /^établissements?$/, 'lettre manquante, sans accent'],
      ['comdey', /^comedy$/, 'titre : transposition'], ['sienfeld', /^seinfeld$/, 'nom propre'], ['CHAPPELE', /^chappelle$/, 'majuscules + faute'],
      ['montpelier', /^montpellier$/, 'nom de ville'], ['cannnes', /^cannes$/, 'lettre en trop']]) {
    await fresh(); await sub(typo);
    const got = await shown(re);
    eq(got.length >= 1, true, `faute « ${typo} » (${what}) → révèle ${[...new Set(got)].join(', ') || 'rien'}`);
  }
  // Pas de faute tolérée sur les mots courts, ni de devinette ambiguë
  await fresh(); await sub('bra');
  eq((await shown(/^bar$/)).length, 0, '« bra » ne révèle pas « bar » (mot court)');
  await fresh(); await sub('barz');
  eq((await shown(/^bar$/)).length, 0, '« barz » : 4 lettres, pas de tolérance');
  await fresh();
  eq(await P(P => P.typoFix('zzzzzzz')), null, 'mot sans rapport : aucune correction');
  eq(await P(P => P.damerau('comedy', 'comdey')), 1, 'transposition = 1 faute');
  // Une faute n'est pas recomptée si le mot a déjà été trouvé
  await sub('restaurant'); const t1 = await P(P => P.state.tries); await sub('restaurnat');
  eq(await P(P => P.state.tries) >= t1, true, 'faute sur un mot déjà trouvé : pas de plantage');
  // Plusieurs mots d'un coup, tirets, apostrophes, majuscules, accents
  await fresh(); await sub('New York');
  eq((await shown(/^(new|york)$/)).length >= 6, true, '« New York » : deux mots d’un coup');
  eq(await P(P => P.state.tries), 2, '« New York » = 2 essais');
  await fresh(); await sub('Etats-Unis');
  eq(new Set(await shown(/^(états|unis)$/)).size, 2, '« Etats-Unis » révèle « États » et « Unis »');
  await fresh(); await sub("l'établissement");
  eq((await shown(/^établissements?$/)).length >= 3, true, "« l'établissement » → établissement");
  await fresh(); await sub('  ÉTABLISSEMENTS  ');
  eq((await shown(/^établissements?$/)).length >= 3, true, 'majuscules, accents et espaces ignorés');
  await fresh(); await sub('café-théâtre');
  eq((await shown(/^(café|théâtre)s?$/)).length >= 2, true, '« café-théâtre » révèle café et théâtre');
  eq(await P(P => P.submit('   ')), 'empty', 'saisie vide ignorée');
  eq(await P(P => P.submit('???')), 'empty', 'ponctuation seule ignorée');
  // --- Victoire : titre « Comedy club » trouvé → toute la page apparaît
  await p.reload();
  await sub('comedy');
  eq(await p.$eval('#end', e => e.hidden), true, 'titre incomplet : pas de victoire');
  eq(await p.$$eval('.hid', e => e.length) > 100, true, 'le reste est caché tant que le titre manque');
  await sub('club');
  eq(await p.$eval('#end', e => e.firstChild.textContent), '✦ 2 ✦', 'victoire : tampon');
  eq(await p.$$eval('.hid', e => e.length), 0, 'titre trouvé : tous les mots apparaissent');
  eq(await P(P => P.submit('test')), 'over', 'partie terminée');
  // --- Cadeau : caché, puis disponible en fin de page après la victoire
  await p.reload();
  eq(await p.$eval('#gift', e => e.hidden), true, 'cadeau : caché au départ');
  await sub('comedy');
  eq(await p.$eval('#gift', e => e.hidden), true, 'cadeau : caché tant que le titre manque');
  await sub('club');
  eq(await p.$eval('#gift', e => e.hidden), false, 'cadeau : section visible après la victoire');
  eq(await p.$eval('#giftBtn', e => e.textContent), '🎁 Ouvrir mon cadeau', 'cadeau : bouton');
  eq(await p.$eval('#giftCard', e => e.hidden), true, 'cadeau : contenu caché avant le clic');
  eq(await p.$eval('#gift', e => { const r = e.getBoundingClientRect(); return r.top > document.querySelector('.front').getBoundingClientRect().bottom - 1; }), true, 'cadeau : en fin de page, après l’article');
  await p.click('#giftBtn');
  eq(await p.$eval('#giftCard', e => e.hidden), false, 'cadeau : contenu affiché après le clic');
  eq((await p.$eval('#giftTitle', e => e.textContent)).length > 0, true, 'cadeau : titre affiché');
  eq(await p.$eval('#giftBon', e => !e.hidden && /Alix et Victor/.test(e.textContent) && /Speaker Comedy Club, Lyon/.test(e.textContent)), true, 'bon cadeau : Alix et Victor, Speaker Comedy Club, Lyon');
  eq(await p.$eval('#giftLink', e => getComputedStyle(e).display), 'none', 'cadeau : pas de lien vide affiché');
  eq(await p.$$eval('#end .to-gift', e => e.length), 1, 'cadeau : raccourci dans le tampon');
  eq(await p.$eval('#giftCard', e => { const r = e.getBoundingClientRect(), g = document.querySelector('.game').getBoundingClientRect(); return r.bottom <= g.top + 1 || r.top < g.top; }), true, 'cadeau : la barre de jeu ne cache pas la carte');
  // ✕ : pas de cadeau
  await p.reload(); await P(P => P.giveUp());
  eq(await p.$eval('#gift', e => e.hidden), true, 'cadeau : pas de cadeau si on abandonne (✕)');
  // --- ✕ : tout révéler sans victoire
  await p.reload();
  await P(P => P.giveUp());
  eq(await p.$$eval('.hid', e => e.length), 0, '✕ révèle tout');
  eq(await p.$eval('#end', e => e.textContent), '✕', 'tampon ✕');
  await b.close();
  console.log(fails ? fails + ' échec(s)' : 'tous les tests passent'); process.exit(fails ? 1 : 0);
})();
