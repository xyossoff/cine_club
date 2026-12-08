// ───────── Imports ─────────
// SQLite intégré à Node (aucun npm install nécessaire)
const { DatabaseSync } = require("node:sqlite");
// Tes deux classes d'erreur (errors.js, même dossier)
const { NotFoundError, ValidationError } = require("./errors");

// ───────── Constantes ─────────
// Types autorisés (même liste que dans app.js)
const TYPES = ["film", "video", "image"];

// LISTE BLANCHE : seules ces colonnes peuvent être modifiées.
// Elle protège le SQL construit dans updateMedia.
const COLONNES_MODIFIABLES = ["title", "type", "years", "description"];

// ───────── createDb ─────────
// chemin = ":memory:" par défaut (tests), "cineclub.db" depuis server.js.
function createDb(chemin = ":memory:") {
  // La connexion reste PRIVÉE : elle n'est pas dans l'objet renvoyé
  const db = new DatabaseSync(chemin);

  // Crée la table si elle n'existe pas encore
  db.exec(`
    CREATE TABLE IF NOT EXISTS media (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      title       TEXT NOT NULL,
      type        TEXT NOT NULL CHECK (type IN ('film', 'video', 'image')),
      years       INTEGER,
      description TEXT
    )
  `);

  // ---------- Outil interne : vérifier les champs ----------
  // creation = true  : title et type sont OBLIGATOIRES (addMedia)
  // creation = false : on ne vérifie que ceux qui sont fournis (updateMedia)
  function verifier({ title, type }, creation) {
    if (
      (creation || title !== undefined) &&
      (typeof title !== "string" || title.trim() === "")
    ) {
      throw new ValidationError("Titre invalide");
    }
    if ((creation || type !== undefined) && !TYPES.includes(type)) {
      throw new ValidationError("Type invalide");
    }
  }

  // ---------- getMedia(id) ----------
  // .get() renvoie undefined si rien ne correspond → NotFoundError.
  // { ...media } : node:sqlite renvoie des objets "sans prototype" ;
  // on les copie en objet normal, sinon deepStrictEqual échoue dans les tests.
  function getMedia(id) {
    const media = db.prepare("SELECT * FROM media WHERE id = ?").get(id);
    if (media === undefined) {
      throw new NotFoundError("Média introuvable");
    }
    return { ...media };
  }

  // ---------- addMedia ----------
  // years et description peuvent être undefined : SQLite refuse undefined,
  // on les transforme en null avec ??
  function addMedia({ title, type, years, description }) {
    verifier({ title, type }, true);

    const resultat = db
      .prepare(
        "INSERT INTO media (title, type, years, description) VALUES (?, ?, ?, ?)",
      )
      .run(title.trim(), type, years ?? null, description ?? null);

    // On renvoie l'objet créé, avec son id
    return getMedia(Number(resultat.lastInsertRowid));
  }

  // ---------- listMedia(type) ----------
  // type undefined → tout ; sinon → seulement ce type. Trié par titre.
  function listMedia(type) {
    const lignes =
      type === undefined
        ? db.prepare("SELECT * FROM media ORDER BY title").all()
        : db
            .prepare("SELECT * FROM media WHERE type = ? ORDER BY title")
            .all(type);

    return lignes.map((ligne) => ({ ...ligne }));
  }

  // ---------- updateMedia(id, champs) ----------
  function updateMedia(id, champs) {
    // 1. Vérifier AVANT de modifier : lance NotFoundError si l'id n'existe pas
    getMedia(id);

    // 2. Ne garder que les colonnes autorisées (liste blanche),
    //    et ignorer celles dont la valeur est undefined
    const cles = Object.keys(champs).filter(
      (cle) =>
        COLONNES_MODIFIABLES.includes(cle) && champs[cle] !== undefined,
    );
    if (cles.length === 0) {
      throw new ValidationError("Aucun champ à modifier");
    }

    // 3. Vérifier les valeurs fournies
    verifier(champs, false);

    // 4. Construire "title = ?, years = ?" : les NOMS viennent de la liste
    //    blanche (sûr), les VALEURS passent toujours par les ?
    const set = cles.map((cle) => `${cle} = ?`).join(", ");
    const valeurs = cles.map((cle) => {
      const valeur = champs[cle] ?? null;
      // verifier() a déjà garanti que title est un texte non vide
      return cle === "title" ? valeur.trim() : valeur;
    });

    db.prepare(`UPDATE media SET ${set} WHERE id = ?`).run(...valeurs, id);

    return getMedia(id);
  }

  // ---------- deleteMedia(id) ----------
  // changes === 0 → aucune ligne supprimée → l'id n'existait pas
  function deleteMedia(id) {
    const resultat = db.prepare("DELETE FROM media WHERE id = ?").run(id);
    if (resultat.changes === 0) {
      throw new NotFoundError("Média introuvable");
    }
  }

  return { addMedia, listMedia, getMedia, updateMedia, deleteMedia };
}

module.exports = { createDb };