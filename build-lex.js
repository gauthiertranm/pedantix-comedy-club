// node build-lex.js lookup.json [index.html]
// Génère la table FORMS (forme → lemme) de nyt.html à partir de la table de lemmes spaCy (fr_lemma_lookup,
// extraite de spacy-lookups-data). Ne garde que les formes des lemmes présents dans le texte de la page.
const fs = require('fs');
const [lookPath, htmlPath = 'index.html'] = process.argv.slice(2);
const look = JSON.parse(fs.readFileSync(lookPath, 'utf8'));
let html = fs.readFileSync(htmlPath, 'utf8');
const page = new Function('TODAY', 'return ' + html.match(/var PAGE = (\{[\s\S]*?\n  \});/)[1])('Lundi 1 janvier 2026');   // TODAY : date du jour, fournie à l'exécution
const block = html.split('/*LEMMA-BEGIN*/')[1].split('/*LEMMA-END*/')[0];
const L = new Function('FORMS', block + '; return {lemmaFor, norm, stem, IRREG};')({});
const { norm, stem, IRREG } = L;
const pre = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return i; };
// Une entrée de la table est acceptée si la forme et le lemme se ressemblent (évite elles → lui).
const accept = (f, l) => pre(norm(f), norm(l)) >= 2 && !IRREG[norm(f)];
// Mots du texte
const words = [];
Object.keys(page).filter(k => typeof page[k] === 'string').forEach(k => {
  const t = page[k].replace(/<[^>]+>/g, ' ').replace(/\{([^|}]+)\|([^}]+)\}/g, '$2');
  (t.match(/[\p{L}\p{N}]+/gu) || []).forEach(w => words.push(w.toLowerCase()));
});
const keyOf = f => { const l = look[f]; return stem(IRREG[norm(f)] || (l && accept(f, l) ? norm(l) : norm(f))); };
const keys = new Set(words.map(keyOf));
const FORMS = {};
for (const [f, l] of Object.entries(look)) {
  if (!accept(f, l)) continue;
  const nf = norm(f), nl = norm(l);
  if (!nf || !nl || IRREG[nf] || FORMS[nf]) continue;
  if (keys.has(stem(nl)) && stem(nf) !== stem(nl)) FORMS[nf] = nl;
}
const out = '/*FORMS-BEGIN*/var FORMS = ' + JSON.stringify(FORMS) + ';/*FORMS-END*/';
html = html.replace(/\/\*FORMS-BEGIN\*\/[\s\S]*?\/\*FORMS-END\*\//, () => out);
fs.writeFileSync(htmlPath, html);
console.log(Object.keys(FORMS).length + ' formes, ' + keys.size + ' lemmes dans le texte, ' + out.length + ' octets');
