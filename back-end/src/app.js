const express = require("express");
const { z } = require("zod");
const { NotFoundError, ValidationError } = require("./errors");
const path = require("node:path");

const TYPES = [
    "film", 
    "video", 
    "image",
]

const mediaSchema = z.object({
    title: z.string().trim().min(1),
    type: z.enum(TYPES),
    years: z.number().int().optional(),
    description: z.string().trim().optional(),
});


const updateSchema = mediaSchema.partial().strict();

function formatErrorMessage(error) {
  return error.issues
    .map((issue) => `${issue.path.join(".")} : ${issue.message}`)
    .join(", ");
}

function validate(schema, source) {
    return (req, res, next) => {

        if (req[source] === undefined) {
            throw new ValidationError("Données manquantes");
        }

        const result = schema.safeParse(req[source]);

        if (result.success === false) {
            const error = formatErrorMessage(result.error);
            throw new ValidationError(`Données invalides : ${error}`);
        }

        req[source] = result.data;

        next();
    };
}

function parseId(req) {
    const id = req.params.id 
    if (!/^\d+$/.test(id)) {
    throw new ValidationError("Id Invalide");
    }
    else {
        return Number(id)
    }
}


function createApp(db) {
  const app = express();

  app.use(express.json());

  app.use(express.static(path.join(__dirname, "..", "..", "front-end")));

  app.get("/media", (req, res) => {
    const type = req.query.type;
    if (type !== undefined && !TYPES.includes(type)) {
        throw new ValidationError("Type invalide");
    }
    res.json(db.listMedia(type));
  });

/*  GET /media/:id
    - id = parseId(req)
    - réponse : 200 + db.getMedia(id)
    - si l'id n'existe pas, c'est db qui lance NotFoundError */
  app.get("/media/:id", (req, res) => {
    const id = parseId(req)
    res.status(200).json(db.getMedia(id))
  });

/*  POST /media
    - validate(mediaSchema, "body") AVANT ton gestionnaire
      (app.post(chemin, validate(...), fn))
    - réponse : 201 (Créé) + l'objet renvoyé par db.addMedia(req.body)*/
  app.post("/media", validate(mediaSchema, "body"), (req, res) => {
    res.status(201).json(db.addMedia(req.body))
  }); 

/*  PATCH /media/:id
    - id = parseId(req)
    - validate(updateSchema, "body") avant ton gestionnaire
    - bonus : si le corps est vide ({}), rien à modifier → ValidationError
    - réponse : 200 + l'objet renvoyé par db.updateMedia(id, req.body)*/
  app.patch("/media/:id", validate(updateSchema, "body"), (req, res) => {
    const id = parseId(req);
    if (Object.keys(req.body).length === 0) {
        throw new ValidationError("champs vide")
    }
    res.status(200).json(db.updateMedia(id, req.body));
  });

  // DELETE /media/:id
  //   - id = parseId(req)
  //   - db.deleteMedia(id)
  //   - réponse : 204 (Pas de contenu) SANS corps
  //   - indice : res.status(204).end()
  app.delete("/media/:id", (req, res) => {
    const id = parseId(req)
    db.deleteMedia(id);
    res.status(204).end();
  });

  // ---------- Route "introuvable" (APRÈS toutes les routes) ----------
  // Si aucune route n'a répondu, l'URL n'existe pas.
  // Sans ça, Express renvoie une page HTML par défaut, pas du JSON.
  // Crée une NotFoundError et la passe à next(err)
  // (ou renvoie directement un 404 JSON).
  app.use((req, res, next) => {
    const err = new NotFoundError("Route Introuvable")
    next(err)
  });

/*
  Gestionnaire d'erreur 
  - err.type == status 400 --> json invalide
  - ValidationError == status 400 --> err.message
  - NotFoundError == status 404 --> err.message
  - others == status 500 --> "Erreur Interne du serveur"
*/
//eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err.type === "entity.parse.failed") {
      return res.status(400).json({ error: "Corps JSON invalide" });
    }
    else if (err instanceof ValidationError) {
        return res.status(400).json({error : err.message})
    }
    else if (err instanceof NotFoundError) {
        return res.status(404).json({error: err.message})
    }
    else {
        console.error(err)
        res.status(500).json({error: "Erreur Interne du serveur"})
    }    
  });


  return app;
}


module.exports = { createApp };