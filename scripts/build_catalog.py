#!/usr/bin/env python3
"""Met catalog.json à jour tout seul (lancé par GitHub à chaque ajout de fichiers).

  objects/      -> section "objects"      (décors PNG/WEBP, catégorie = sous-dossier)
  backgrounds/  -> section "backgrounds"  (fonds PNG/WEBP, catégorie = sous-dossier)
  templates/    -> section "templates"    (un fichier .json par modèle PSD)

Règles :
  - nouveau fichier        -> ajouté
  - fichier supprimé       -> retiré (objects et backgrounds seulement)
  - entrée déjà présente   -> gardée telle quelle (tes noms/catégories ne sont jamais écrasés)
  - templates/*.json       -> l'entrée du modèle est ajoutée ou remplacée (même "id")
"""
import json, os, re, sys, time, unicodedata

EXT = (".png", ".webp")

def slug(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-") or "element"

def joli(s):
    s = re.sub(r"[_\-]+", " ", s).strip()
    return s[:1].upper() + s[1:]

def fichiers(racine):
    out = []
    for d, sous, noms in os.walk(racine):
        sous[:] = sorted(x for x in sous if not x.startswith((".", "_")))
        for n in sorted(noms):
            if not n.startswith(".") and n.lower().endswith(EXT):
                out.append(os.path.join(d, n).replace(os.sep, "/"))
    return out

def sync_assets(anciens, racine, cat_defaut, log):
    if not os.path.isdir(racine):
        return anciens
    presents = fichiers(racine)
    if not presents:                      # dossier vide : on ne retire rien (sécurité)
        return anciens
    pset = set(presents)
    res = []
    for o in anciens:
        if o.get("file") in pset:
            res.append(o)
        else:
            log.append("retiré : %s" % o.get("file"))
    connus = {o["file"] for o in res}
    ids = {o.get("id") for o in res}
    for chemin in presents:
        if chemin in connus:
            continue
        rel = chemin[len(racine) + 1:]
        sous = rel.split("/")[0] if "/" in rel else ""
        nom = os.path.splitext(os.path.basename(chemin))[0]
        base = slug((sous + "-" if sous else "") + nom)
        ident, n = base, 2
        while ident in ids:
            ident, n = "%s-%d" % (base, n), n + 1
        ids.add(ident)
        e = {"id": ident, "name": joli(nom), "category": joli(sous) if sous else cat_defaut, "file": chemin}
        vignette = "%s/_thumbs/%s.jpg" % (racine, nom)
        if os.path.isfile(vignette):
            e["thumb"] = vignette
        res.append(e)
        log.append("ajouté : %s" % chemin)
    return res

def sync_templates(anciens, log, erreurs):
    if not os.path.isdir("templates"):
        return anciens
    res = list(anciens)
    for nom in sorted(os.listdir("templates")):
        if not nom.lower().endswith(".json") or nom.startswith(("_", ".")):
            continue
        chemin = "templates/" + nom
        try:
            with open(chemin, encoding="utf-8") as f:
                data = json.load(f)
        except Exception as e:
            erreurs.append("%s : JSON illisible (%s)" % (chemin, e)); continue
        for t in (data if isinstance(data, list) else [data]):
            if not isinstance(t, dict):
                erreurs.append("%s : format inattendu" % chemin); continue
            manque = [k for k in ("id", "name", "psd") if not t.get(k)]
            if manque:
                erreurs.append("%s : champ(s) manquant(s) : %s" % (chemin, ", ".join(manque))); continue
            t.setdefault("type", "template")
            t.setdefault("category", "Modèles")
            if t.get("preview") and not os.path.isfile(t["preview"]):
                log.append("⚠ aperçu introuvable pour %s : %s" % (t["id"], t["preview"]))
            idx = next((i for i, x in enumerate(res) if x.get("id") == t["id"]), None)
            if idx is None:
                res.append(t); log.append("modèle ajouté : %s" % t["id"])
            elif res[idx] != t:
                res[idx] = t; log.append("modèle mis à jour : %s" % t["id"])
    return res

def main():
    with open("catalog.json", encoding="utf-8") as f:
        cat = json.load(f)
    avant = json.dumps(cat, sort_keys=True)
    log, erreurs = [], []
    cat["objects"] = sync_assets(cat.get("objects", []), "objects", "Décors", log)
    cat["backgrounds"] = sync_assets(cat.get("backgrounds", []), "backgrounds", "Fonds", log)
    cat["templates"] = sync_templates(cat.get("templates", []), log, erreurs)
    for l in log:
        print(l)
    if erreurs:
        print("\nERREURS (catalog.json n'a PAS été modifié) :")
        for e in erreurs:
            print("  -", e)
        sys.exit(1)
    if json.dumps(cat, sort_keys=True) != avant:
        cat["version"] = time.strftime("%Y-%m-%d.%H%M", time.gmtime())
        with open("catalog.json", "w", encoding="utf-8") as f:
            json.dump(cat, f, ensure_ascii=False, indent=2)
            f.write("\n")
        print("catalog.json mis à jour.")
    else:
        print("Rien à changer.")

main()
