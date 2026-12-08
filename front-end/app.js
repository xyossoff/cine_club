// récupération des éléments de pages
const list = document.querySelector("#liste");
const error = document.querySelector("#erreur")


function DisplayError(message) {
    error.textContent = message;
}


function DisplayMedia(medias) {
  list.replaceChildren();

  for (const media of medias) {
    const li = document.createElement("li");

    let texte = `${media.title} (${media.type})`;
    if (media.years !== null) {
      texte += ` ${media.years}`;
    }
    // textContent AVANT d'ajouter le bouton : il efface le contenu du li
    li.textContent = texte;

    const bouton = document.createElement("button");
    bouton.textContent = "Supprimer";

    // Le try/catch est ICI, dans l'écouteur : il ne s'exécute qu'au clic
    bouton.addEventListener("click", async () => {
      try {
        await removeMedia(media.id);
        DisplayError("");
        await downloadMedias();
      } catch (err) {
        console.error(err);
        DisplayError(err.message);
      }
    });

    li.append(bouton);
    list.append(li);
  }
}

// ───────── downloadMedias() ─────────

async function downloadMedias() {
    try {
        const reponse = await fetch("/media")

        if (!reponse.ok) {
            throw new Error("Erreur lors de la récupération des media")
        }

        const medias = await reponse.json()
        DisplayError("")
        DisplayMedia(medias)

    } catch {
        DisplayError("Une erreur est survenue lors du chargement des médias. Veuillez réessayer ultérieurement.")
    }
}

// ───────── Éléments du formulaire ─────────
// TODO : form (#formulaire), puis les 4 champs : #title, #type, #years, #description
const form = document.querySelector("#formulaire");
const titleInput = document.querySelector("#title");
const typeSelect = document.querySelector("#type");
const yearsInput = document.querySelector("#years");
const descriptionInput = document.querySelector("#description");

// ───────── addMedia(data) ─────────
// async. Envoie data à l'API :
//   1. fetch("/media", { method: "POST", headers: {...}, body: ... })
//        - headers : "Content-Type": "application/json"
//        - body : JSON.stringify(data)
//   2. si reponse.ok est faux :
//        - l'API renvoie { error: "message" } : lis-le avec await reponse.json()
//        - throw new Error(corps.error)   → ton try/catch l'affichera
//   Pas besoin de renvoyer quoi que ce soit : on recharge la liste après.
async function addMedia(data) {
  const reponse = await fetch("/media", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });

  if (!reponse.ok) {
    const corps = await reponse.json().catch(() => null);
    throw new Error(corps?.error ?? `Erreur HTTP : ${reponse.status}`);
  }

  return reponse.json();
}

form.addEventListener("submit", async (event) => {
  // 1. Pas de rechargement de la page
  event.preventDefault();

  // 2. L'objet à envoyer : title et type sont toujours là
  const data = {
    title: titleInput.value,
    type: typeSelect.value,
  };

  // L'année est optionnelle. .value donne du TEXTE, même pour type="number" :
  // si le champ n'est pas vide, il faut la convertir en nombre
  if (yearsInput.value !== "") {
    data.years = Number(yearsInput.value);
  }

  // La description est optionnelle : on ne l'ajoute que si elle contient
  // autre chose que des espaces (indice : .trim())
  if (descriptionInput.value.trim() !== "") {
    data.description = descriptionInput.value;
  }

  try {
    // 3. Envoyer. Si l'API refuse, addMedia lance une erreur
    //    et on saute directement au catch
    await addMedia(data);

    // 4. Nettoyer : vider le formulaire et effacer l'ancienne erreur
    form.reset(); 
    DisplayError("");

    // 5. Recharger la liste
    await downloadMedias();
  } catch (err) {
    // 6. Afficher le message de l'API dans la page
    console.error(err);
    DisplayError(err.message);
  }
});

downloadMedias();

async function removeMedia(id) {
    const reponse = await fetch(`/media/${id}`, { method: "DELETE" })

    if (!reponse.ok) {
        const corps = await reponse.json().catch(() => null);
        throw new Error(corps?.error ?? `Erreur HTTP : ${reponse.status}`);
    }
}