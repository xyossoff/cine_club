// path : outil intégré à Node pour construire des chemins de fichiers
const path = require("node:path");
const { createDb } = require("./db");
const { createApp } = require("./app");

// Port d'écoute : celui de l'environnement s'il existe, sinon 3000
const PORT = process.env.PORT ?? 3000;

// Chemin ABSOLU vers la base : back/cineclub.db.
// Avec un chemin relatif ("cineclub.db"), le fichier serait créé à l'endroit
// d'où tu lances la commande, donc potentiellement au mauvais endroit.
// __dirname = le dossier de ce fichier (back/src), ".." remonte dans back/.
const db = createDb(path.join(__dirname, "..", "cineclub.db"));

// On donne la base à l'application
const app = createApp(db);

// Allume le serveur et affiche l'adresse pour savoir qu'il tourne
app.listen(PORT, () => {
  console.log(`Serveur lancé sur http://localhost:${PORT}`);
});