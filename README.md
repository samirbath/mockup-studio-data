# Mockup Studio — données en ligne

Ce dépôt est lu automatiquement par le plugin Mockup Studio (Photoshop / Illustrator).
Quand vous modifiez `catalog.json`, tous les utilisateurs voient les nouveautés à l'ouverture du panneau,
sans réinstaller le plugin.

## Organisation

```
catalog.json            <- LE fichier lu par le plugin (modèles, fonds, décors, icônes)
previews/               <- aperçus des modèles (JPG, ~1200 px de large)
backgrounds/            <- fonds (PNG)  +  backgrounds/_thumbs/ (vignettes JPG, facultatif)
objects/                <- décors (PNG transparents)  +  objects/_thumbs/ (facultatif)
exemples/               <- exemple complet d'un modèle avec textes, images, personnages, effets
outils/Preparer_Modele.jsx  <- script Photoshop : crée l'aperçu + un brouillon JSON depuis un PSD
```

Les **PSD** ne sont PAS dans le dépôt (trop lourds) : ils sont dans la *Release* de tag `data`
(Releases > data > Edit > glisser les fichiers).

## Ajouter un nouveau modèle (4 étapes)

1. Dans Photoshop, ouvrez le PSD puis lancez `outils/Preparer_Modele.jsx`
   (Fichier > Scripts > Parcourir). Il crée `apercu_<nom>.jpg` et `brouillon_<nom>.json`.
2. Mettez l'aperçu dans `previews/` (GitHub : Add file > Upload files).
3. Dans la Release `data`, ajoutez le PSD (Edit > glisser le fichier > Update release).
4. Ouvrez le brouillon, gardez seulement ce qui doit être modifiable, puis collez-le dans la liste
   `"templates"` de `catalog.json` (GitHub : crayon ✎ > coller > Commit changes).
   Pour remplacer un PSD existant : refaites l'étape 3 et augmentez `"rev"` de ce modèle.

## Que contient une entrée de modèle ?

| Champ | Rôle |
|---|---|
| `preview` | aperçu affiché dans le plugin (chemin dans ce dépôt) |
| `psd` | nom exact du fichier dans la Release `data` |
| `texts[]` | champs texte / numéro : `layer` = chemin du calque texte, `default` = texte actuel, `multiline`, `type: "number"`, `maxLength` |
| `texts[].so` | si le texte est DANS un objet dynamique (ex. texte 3D) : chemin de cet objet |
| `images[]` | emplacements d'images / logo (objets dynamiques) : `layer`, `kind` (`image` ou `logo`), `also` |
| `characters` | personnages : `items[]` avec `layer` (groupe ou calque) ; l'utilisateur choisit combien en garder |
| `effects[]` | interrupteurs (ombre 3D, grain, lumière...) : `layers` = liste de chemins, `default` |
| `fonts[]` | polices utilisées : le plugin prévient si elles manquent (`name` = nom PostScript) |
| `tilt`, `isolate` | options des mockups (inclinaison, retirer le mannequin) |

Un chemin se lit de haut en bas dans le panneau Calques : `["Groupe", "Sous-groupe", "Calque"]`.

## Pour que le rendu soit identique à l'aperçu

* Le plugin ne touche QUE ce qui est listé (texte, images, calques affichés/masqués). Tout le reste
  (styles de calque, ombres, biseaux, effets, objets dynamiques) reste exactement comme dans le PSD.
* L'aperçu est créé avec `Preparer_Modele.jsx` à partir du même PSD : il montre donc le rendu réel.
* **Textes 3D** : deux méthodes fiables.
  1. Calque texte avec styles de calque (biseau, dégradé, contour, ombre) : listez-le dans `texts`.
  2. Texte dans un objet dynamique (ex. calque texte 3D ou rendu à l'intérieur) : renseignez `so` (chemin de l'objet)
     et `layer` (chemin du calque texte à l'intérieur de l'objet).
  Les calques 3D natifs de Photoshop et les images 3D pré-rendues ne peuvent pas être modifiés de façon fiable.
* Un calque texte = un seul style de caractère (sinon le style du premier caractère est appliqué à tout).
* Installez les polices du PSD et déclarez-les dans `fonts`.
* Personnages : si vous en masquez un, les autres ne se recentrent pas tout seuls : prévoyez une composition
  qui reste équilibrée avec 1, 2 ou 3 personnages.
