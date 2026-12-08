const { test } = require("node:test");
const assert = require("node:assert");
const { createDb } = require("../src/db");
const { createApp } = require("../src/app");

// ───────── Outils ─────────

// Démarre un vrai serveur sur un port libre (0 = "choisis pour moi"),
// avec une base en mémoire neuve. Il est arrêté tout seul à la fin du test.
async function demarrer(t, db = createDb()) {
  const app = createApp(db);
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  t.after(() => {
    server.close();
    server.closeAllConnections(); // ferme les connexions gardées ouvertes par fetch
  });
  return `http://localhost:${server.address().port}`;
}

// Envoie une requête et renvoie { status, body }.
// corps : un objet (envoyé en JSON) ou une chaîne (envoyée telle quelle,
// pratique pour tester un JSON mal formé). Sans corps, rien n'est envoyé.
async function requete(base, methode, chemin, corps) {
  const options = { method: methode, headers: {} };
  if (corps !== undefined) {
    options.headers["Content-Type"] = "application/json";
    options.body = typeof corps === "string" ? corps : JSON.stringify(corps);
  }
  const reponse = await fetch(base + chemin, options);
  const texte = await reponse.text();
  return {
    status: reponse.status,
    body: texte === "" ? null : JSON.parse(texte),
  };
}

// ───────── GET /media ─────────

test("GET /media renvoie 200 et un tableau vide au départ", async (t) => {
  const base = await demarrer(t);
  const { status, body } = await requete(base, "GET", "/media");

  assert.strictEqual(status, 200);
  assert.deepStrictEqual(body, []);
});

test("GET /media?type=film filtre par type", async (t) => {
  const base = await demarrer(t);
  await requete(base, "POST", "/media", { title: "Dune", type: "film" });
  await requete(base, "POST", "/media", { title: "Affiche", type: "image" });

  const { status, body } = await requete(base, "GET", "/media?type=film");

  assert.strictEqual(status, 200);
  assert.strictEqual(body.length, 1);
  assert.strictEqual(body[0].title, "Dune");
});

test("GET /media?type=blabla renvoie 400", async (t) => {
  const base = await demarrer(t);
  const { status, body } = await requete(base, "GET", "/media?type=blabla");

  assert.strictEqual(status, 400);
  assert.strictEqual(typeof body.error, "string");
});

// ───────── GET /media/:id ─────────

test("GET /media/:id renvoie 200 et le média", async (t) => {
  const base = await demarrer(t);
  const cree = (
    await requete(base, "POST", "/media", { title: "Dune", type: "film" })
  ).body;

  const { status, body } = await requete(base, "GET", `/media/${cree.id}`);

  assert.strictEqual(status, 200);
  assert.deepStrictEqual(body, cree);
});

test("GET /media/abc renvoie 400", async (t) => {
  const base = await demarrer(t);
  const { status } = await requete(base, "GET", "/media/abc");

  assert.strictEqual(status, 400);
});

test("GET /media/12abc renvoie 400 (refusé, pas nettoyé)", async (t) => {
  const base = await demarrer(t);
  const { status } = await requete(base, "GET", "/media/12abc");

  assert.strictEqual(status, 400);
});

test("GET /media/9999 renvoie 404", async (t) => {
  const base = await demarrer(t);
  const { status, body } = await requete(base, "GET", "/media/9999");

  assert.strictEqual(status, 404);
  assert.strictEqual(typeof body.error, "string");
});

// ───────── POST /media ─────────

test("POST /media valide renvoie 201 et le média créé", async (t) => {
  const base = await demarrer(t);
  const { status, body } = await requete(base, "POST", "/media", {
    title: "  Dune  ",
    type: "film",
    years: 1965,
  });

  assert.strictEqual(status, 201);
  assert.strictEqual(body.id, 1);
  assert.strictEqual(body.title, "Dune"); // nettoyé par Zod
  assert.strictEqual(body.years, 1965);
});

test("POST /media sans titre renvoie 400 et ne sauvegarde rien", async (t) => {
  const base = await demarrer(t);
  const { status, body } = await requete(base, "POST", "/media", {
    type: "film",
  });

  assert.strictEqual(status, 400);
  assert.strictEqual(typeof body.error, "string");
  // Vérifier que rien n'a été enregistré
  assert.deepStrictEqual((await requete(base, "GET", "/media")).body, []);
});

test("POST /media avec un type inconnu renvoie 400", async (t) => {
  const base = await demarrer(t);
  const { status } = await requete(base, "POST", "/media", {
    title: "Dune",
    type: "audio",
  });

  assert.strictEqual(status, 400);
});

test("POST /media avec une année décimale renvoie 400", async (t) => {
  const base = await demarrer(t);
  const { status } = await requete(base, "POST", "/media", {
    title: "Dune",
    type: "film",
    years: 19.5,
  });

  assert.strictEqual(status, 400);
});

test("POST /media sans corps renvoie 400", async (t) => {
  const base = await demarrer(t);
  const { status } = await requete(base, "POST", "/media");

  assert.strictEqual(status, 400);
});

test("POST /media avec un JSON mal formé renvoie 400", async (t) => {
  const base = await demarrer(t);
  const { status, body } = await requete(base, "POST", "/media", "{pas du json");

  assert.strictEqual(status, 400);
  assert.strictEqual(body.error, "Corps JSON invalide");
});

// ───────── PATCH /media/:id ─────────

test("PATCH /media/:id ne modifie que le champ envoyé", async (t) => {
  const base = await demarrer(t);
  const cree = (
    await requete(base, "POST", "/media", {
      title: "Dune",
      type: "film",
      years: 1965,
    })
  ).body;

  const { status, body } = await requete(base, "PATCH", `/media/${cree.id}`, {
    title: "Dune 2",
  });

  assert.strictEqual(status, 200);
  assert.deepStrictEqual(body, { ...cree, title: "Dune 2" });
});

test("PATCH /media/:id avec {} renvoie 400", async (t) => {
  const base = await demarrer(t);
  const cree = (
    await requete(base, "POST", "/media", { title: "Dune", type: "film" })
  ).body;

  const { status } = await requete(base, "PATCH", `/media/${cree.id}`, {});

  assert.strictEqual(status, 400);
});

test("PATCH /media/:id avec un champ inconnu renvoie 400", async (t) => {
  const base = await demarrer(t);
  const cree = (
    await requete(base, "POST", "/media", { title: "Dune", type: "film" })
  ).body;

  const { status } = await requete(base, "PATCH", `/media/${cree.id}`, {
    hack: 1,
  });

  assert.strictEqual(status, 400);
});

test("PATCH /media/abc renvoie 400", async (t) => {
  const base = await demarrer(t);
  const { status } = await requete(base, "PATCH", "/media/abc", {
    title: "X",
  });

  assert.strictEqual(status, 400);
});

test("PATCH /media/9999 renvoie 404", async (t) => {
  const base = await demarrer(t);
  const { status } = await requete(base, "PATCH", "/media/9999", {
    title: "X",
  });

  assert.strictEqual(status, 404);
});

// ───────── DELETE /media/:id ─────────

test("DELETE /media/:id renvoie 204 sans corps, puis 404 au GET", async (t) => {
  const base = await demarrer(t);
  const cree = (
    await requete(base, "POST", "/media", { title: "Dune", type: "film" })
  ).body;

  const suppression = await requete(base, "DELETE", `/media/${cree.id}`);
  assert.strictEqual(suppression.status, 204);
  assert.strictEqual(suppression.body, null);

  const relecture = await requete(base, "GET", `/media/${cree.id}`);
  assert.strictEqual(relecture.status, 404);
});

test("DELETE /media/9999 renvoie 404", async (t) => {
  const base = await demarrer(t);
  const { status } = await requete(base, "DELETE", "/media/9999");

  assert.strictEqual(status, 404);
});

test("DELETE /media/abc renvoie 400", async (t) => {
  const base = await demarrer(t);
  const { status } = await requete(base, "DELETE", "/media/abc");

  assert.strictEqual(status, 400);
});

// ───────── Routes inconnues et erreurs internes ─────────

test("une route inconnue renvoie 404 en JSON", async (t) => {
  const base = await demarrer(t);
  const { status, body } = await requete(base, "GET", "/nimporte-quoi");

  assert.strictEqual(status, 404);
  assert.strictEqual(typeof body.error, "string");
});

test("une erreur interne renvoie 500 sans révéler le détail", async (t) => {
  // On coupe le console.error du gestionnaire pour ne pas polluer l'affichage
  t.mock.method(console, "error", () => {});

  // Fausse base qui plante : simule un bug inattendu côté serveur
  const dbCassee = {
    listMedia() {
      throw new Error("secret interne : mot de passe de la base");
    },
  };
  const base = await demarrer(t, dbCassee);

  const { status, body } = await requete(base, "GET", "/media");

  assert.strictEqual(status, 500);
  assert.strictEqual(body.error, "Erreur Interne du serveur");
  assert.ok(!JSON.stringify(body).includes("secret"));
});