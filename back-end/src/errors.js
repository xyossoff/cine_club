// Deux types d'erreur "métier". Chacune étend Error (elle a donc un message
// et une pile), mais le gestionnaire d'erreurs de app.js les reconnaît
// avec instanceof pour choisir le bon statut HTTP.

// Donnée invalide ou manquante → l'API répondra 400
class ValidationError extends Error {
  constructor(message) {
    super(message); // transmet le message à Error
    this.name = "ValidationError"; // affiché dans les logs
  }
}

// Ressource inexistante (id inconnu, route inconnue) → l'API répondra 404
class NotFoundError extends Error {
  constructor(message) {
    super(message);
    this.name = "NotFoundError";
  }
}

// Les rend disponibles pour db.js et app.js
module.exports = { ValidationError, NotFoundError };