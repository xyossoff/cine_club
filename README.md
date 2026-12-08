CinéClub

CI

Petite médiathèque web pour un ciné-club : on y liste les films, les vidéos et les images de l'association, et on peut les ajouter, les corriger ou les supprimer depuis le navigateur.

Projet d'apprentissage de JavaScript côté serveur et côté navigateur, construit étape par étape : base de données, API REST, interface web, puis dépôt de fichiers et comptes utilisateurs.

Fonctionnalités
[x] Base de données SQLite
[x] API REST complète sur /media (lire, créer, modifier, supprimer)
[x] Validation des données côté serveur (Zod) et gestion d'erreurs centralisée
[x] Tests automatiques et intégration continue (GitHub Actions)
[x] Interface web : liste, ajout et suppression des médias
[ ] Interface web : filtre par type et édition d'un média
[ ] Dépôt de fichiers (films, vidéos, images)
[ ] Comptes utilisateurs et connexion
Technologies
Rôle	Outil
Serveur	Node.js et Express
Base de données	SQLite (module intégré node:sqlite)
Validation	Zod
Tests	node:test et node:assert
Qualité du code	ESLint
Interface	HTML, CSS et JavaScript, sans framework
CI	GitHub Actions
Prérequis
Node.js 22.13 ou plus récent (le module node:sqlite est intégré à Node). La CI utilise Node 24.
Git
Installation et lancement
bash
git clone https://github.com/xyossoff/cine_club.git
cd cine_club/back-end
npm install
npm run dev

Puis ouvre http://localhost:3000/ dans ton navigateur.

Le serveur Express sert à la fois l'API et l'interface (dossier front-end/) : une seule adresse, sans réglage CORS. Le fichier de base back-end/cineclub.db est créé automatiquement au premier lancement.

Le port peut être changé avec la variable d'environnement PORT (3000 par défaut).

Scripts (à lancer dans back-end/)
Commande	Effet
npm start	Lance le serveur
npm run dev	Lance le serveur et le relance à chaque modification
npm test	Lance les tests
npm run lint	Vérifie le code avec ESLint
API

Un média a les champs suivants :

Champ	Type	Obligatoire
title	texte non vide	oui
type	film, video ou image	oui
years	nombre entier	non
description	texte	non
Méthode	Route	Rôle	Réponses
GET	/media	Liste les médias, triés par titre. Filtre optionnel : /media?type=film	200, 400 si le type est inconnu
GET	/media/:id	Lit un média	200, 400 (id invalide), 404
POST	/media	Crée un média	201, 400
PATCH	/media/:id	Modifie un ou plusieurs champs	200, 400, 404
DELETE	/media/:id	Supprime un média	204, 400, 404

Les erreurs sont renvoyées en JSON, sous la forme { "error": "message" }. Une erreur interne renvoie un message générique (500), sans détail technique.

Exemple de corps pour POST /media :

json
{ "title": "Dune", "type": "film", "years": 1965, "description": "Science-fiction" }
Structure du projet
cine_club/
├── .github/workflows/ci.yml   # intégration continue
├── back-end/
│   ├── src/
│   │   ├── server.js          # démarre le serveur
│   │   ├── app.js             # routes, validation, erreurs (createApp)
│   │   ├── db.js              # accès SQLite (createDb)
│   │   └── errors.js          # ValidationError, NotFoundError
│   ├── test/
│   │   ├── db.test.js         # tests de la base
│   │   └── api.test.js        # tests de l'API
│   ├── eslint.config.js
│   └── package.json
├── front-end/
│   ├── index.html
│   ├── style.css
│   └── app.js                 # fetch + manipulation du DOM
└── README.md
Choix de conception
createApp(db) et createDb(chemin) sont des fonctions qui reçoivent leurs dépendances. Les tests utilisent une base en mémoire (:memory:) sur un port libre : aucun fichier réel n'est touché.
Requêtes préparées (?) pour toutes les valeurs envoyées à SQLite, et liste blanche des colonnes modifiables : pas d'injection SQL.
Le serveur ne fait pas confiance au front : toute donnée est validée avec Zod avant d'atteindre la base, et db.js revérifie ses entrées.
Affichage avec textContent, jamais innerHTML, pour éviter les failles XSS.
Tests
bash
cd back-end
npm test

Les tests couvrent la base (db.test.js) et l'API de bout en bout (api.test.js) : cas normaux, validation, ids invalides, ressources introuvables, JSON mal formé et erreurs internes. Ils tournent aussi à chaque push via GitHub Actions.
