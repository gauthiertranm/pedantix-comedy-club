# Santa's news : devine la page

Jeu façon Pedantix sur la page Wikipédia « Comedy club ». Un seul fichier, `index.html`, sans dépendance.

- Toute la page est cachée. Tape des mots : chaque mot trouvé révèle toutes ses occurrences.
- Formes conjuguées, pluriels, féminins, fautes de frappe et saisies à plusieurs mots sont acceptés.
- Un mot proche s'affiche en gris dans sa boîte. Touche une boîte noire pour voir la longueur du mot.
- Trouve le titre (« Comedy club ») : la page entière apparaît.

## Tests
`NODE_PATH=$(npm root -g) node tests.js` (Playwright et Chromium requis).

## Changer de texte
Modifier l'objet `PAGE` dans `index.html`, puis régénérer la table de formes :
`node build-lex.js fr_lemma_lookup.json index.html` (table de lemmes spaCy, `spacy-lookups-data`).

Texte : Wikipédia (CC BY-SA 4.0), page « Comedy club ».
