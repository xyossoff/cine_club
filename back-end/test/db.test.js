const { test } = require("node:test");
const assert = require("node:assert");
const { createDb } = require("../src/db");
const { NotFoundError, ValidationError } = require("../src/errors");

// Règle : CHAQUE test crée sa propre base en mémoire (createDb() sans argument).
// Aucun état n'est partagé : l'ordre des tests n'a pas d'importance.

// ───────── addMedia ─────────

test("addMedia renvoie l'objet créé avec son id", () => {
  const db = createDb();
  const media = db.addMedia({ title: "Dune", type: "film", years: 1965 });

  assert.deepStrictEqual(media, {
    id: 1,
    title: "Dune",
    type: "film",
    years: 1965,
    description: null,
  });
});

test("addMedia met null pour les champs optionnels absents", () => {
  const db = createDb();
  const media = db.addMedia({ title: "Alien", type: "film" });

  assert.strictEqual(media.years, null);
  assert.strictEqual(media.description, null);
});

test("addMedia enlève les espaces autour du titre", () => {
  const db = createDb();
  const media = db.addMedia({ title: "  Dune  ", type: "film" });

  assert.strictEqual(media.title, "Dune");
});

test("addMedia donne des ids qui augmentent", () => {
  const db = createDb();
  const a = db.addMedia({ title: "A", type: "film" });
  const b = db.addMedia({ title: "B", type: "image" });

  assert.strictEqual(a.id, 1);
  assert.strictEqual(b.id, 2);
});

test("addMedia refuse un titre vide et ne sauvegarde rien", () => {
  const db = createDb();

  assert.throws(
    () => db.addMedia({ title: "   ", type: "film" }),
    ValidationError,
  );
  assert.deepStrictEqual(db.listMedia(), []);
});

test("addMedia refuse un type inconnu et ne sauvegarde rien", () => {
  const db = createDb();

  assert.throws(
    () => db.addMedia({ title: "Dune", type: "audio" }),
    ValidationError,
  );
  assert.deepStrictEqual(db.listMedia(), []);
});

test("addMedia stocke du SQL comme du simple texte (pas d'injection)", () => {
  const db = createDb();
  const piege = "x'); DROP TABLE media; --";
  const media = db.addMedia({ title: piege, type: "film" });

  assert.strictEqual(media.title, piege);
  // La table existe toujours et fonctionne
  assert.strictEqual(db.listMedia().length, 1);
});

// ───────── listMedia ─────────

test("listMedia renvoie un tableau vide sur une base neuve", () => {
  const db = createDb();

  assert.deepStrictEqual(db.listMedia(), []);
});

test("listMedia trie par titre", () => {
  const db = createDb();
  db.addMedia({ title: "Zorro", type: "film" });
  db.addMedia({ title: "Alien", type: "film" });
  db.addMedia({ title: "Matrix", type: "film" });

  const titres = db.listMedia().map((m) => m.title);
  assert.deepStrictEqual(titres, ["Alien", "Matrix", "Zorro"]);
});

test("listMedia filtre par type", () => {
  const db = createDb();
  db.addMedia({ title: "Dune", type: "film" });
  db.addMedia({ title: "Affiche", type: "image" });
  db.addMedia({ title: "Alien", type: "film" });

  const films = db.listMedia("film");
  assert.strictEqual(films.length, 2);
  assert.ok(films.every((m) => m.type === "film"));
  assert.deepStrictEqual(db.listMedia("video"), []);
});

// ───────── getMedia ─────────

test("getMedia renvoie le média demandé", () => {
  const db = createDb();
  const cree = db.addMedia({ title: "Dune", type: "film", years: 1965 });

  assert.deepStrictEqual(db.getMedia(cree.id), cree);
});

test("getMedia lance NotFoundError si l'id n'existe pas", () => {
  const db = createDb();

  assert.throws(() => db.getMedia(999), NotFoundError);
});

// ───────── updateMedia ─────────

test("updateMedia ne change que les champs fournis", () => {
  const db = createDb();
  const { id } = db.addMedia({
    title: "Dune",
    type: "film",
    years: 1965,
    description: "SF",
  });

  const modifie = db.updateMedia(id, { years: 1984 });

  assert.deepStrictEqual(modifie, {
    id,
    title: "Dune",
    type: "film",
    years: 1984,
    description: "SF",
  });
});

test("updateMedia enlève les espaces autour du titre", () => {
  const db = createDb();
  const { id } = db.addMedia({ title: "Dune", type: "film" });

  assert.strictEqual(db.updateMedia(id, { title: "  Alien  " }).title, "Alien");
});

test("updateMedia ne peut pas changer l'id (liste blanche)", () => {
  const db = createDb();
  const { id } = db.addMedia({ title: "Dune", type: "film" });

  const modifie = db.updateMedia(id, { id: 99, title: "Alien" });

  assert.strictEqual(modifie.id, id);
  assert.strictEqual(modifie.title, "Alien");
});

test("updateMedia lance NotFoundError si l'id n'existe pas", () => {
  const db = createDb();

  assert.throws(() => db.updateMedia(999, { title: "X" }), NotFoundError);
});

test("updateMedia refuse un objet sans champ valide et ne change rien", () => {
  const db = createDb();
  const cree = db.addMedia({ title: "Dune", type: "film" });

  assert.throws(() => db.updateMedia(cree.id, {}), ValidationError);
  assert.throws(() => db.updateMedia(cree.id, { hack: 1 }), ValidationError);
  assert.deepStrictEqual(db.getMedia(cree.id), cree);
});

test("updateMedia refuse un type invalide et ne change rien", () => {
  const db = createDb();
  const cree = db.addMedia({ title: "Dune", type: "film" });

  assert.throws(
    () => db.updateMedia(cree.id, { type: "audio" }),
    ValidationError,
  );
  assert.deepStrictEqual(db.getMedia(cree.id), cree);
});

// ───────── deleteMedia ─────────

test("deleteMedia supprime le média", () => {
  const db = createDb();
  const { id } = db.addMedia({ title: "Dune", type: "film" });

  db.deleteMedia(id);

  assert.throws(() => db.getMedia(id), NotFoundError);
  assert.deepStrictEqual(db.listMedia(), []);
});

test("deleteMedia lance NotFoundError si l'id n'existe pas", () => {
  const db = createDb();
  db.addMedia({ title: "Dune", type: "film" });

  assert.throws(() => db.deleteMedia(999), NotFoundError);
  // Rien n'a été perdu
  assert.strictEqual(db.listMedia().length, 1);
});