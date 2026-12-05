/*
  Preparer_Modele.jsx  -  Photoshop
  A utiliser quand vous ajoutez un nouveau PSD :
    1. Ouvrez le PSD dans Photoshop.
    2. Fichier > Scripts > Parcourir...  puis choisissez ce fichier.
    3. Choisissez un dossier : le script y cree
         - apercu_<nom>.jpg        (l'apercu, genere depuis le PSD lui-meme => rendu identique)
         - brouillon_<nom>.json    (entree prete a coller dans catalog.json, a completer)
  Le brouillon liste : tous les calques texte (avec leur contenu actuel et leur police),
  tous les objets dynamiques (emplacements d'images) et tous les groupes (pour les personnages / effets).
*/
#target photoshop
(function () {
  if (!app.documents.length) { alert('Ouvrez d\'abord le PSD du modele.'); return; }
  var doc = app.activeDocument;
  var oldUnits = app.preferences.rulerUnits;
  app.preferences.rulerUnits = Units.PIXELS;

  var folder = Folder.selectDialog('Dossier ou enregistrer l\'apercu et le brouillon JSON');
  if (!folder) { app.preferences.rulerUnits = oldUnits; return; }

  function slug(s) {
    return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'x';
  }
  function trim(s) { return String(s).replace(/^\s+|\s+$/g, ''); }
  function q(s) {
    return '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r/g, '\\n').replace(/\n/g, '\\n').replace(/\t/g, ' ') + '"';
  }
  function arr(a) {
    var o = [], i;
    for (i = 0; i < a.length; i++) o.push(q(a[i]));
    return '[' + o.join(', ') + ']';
  }

  var base = doc.name.replace(/\.[^.]+$/, '');
  var id = slug(base);

  /* ---- 1) apercu : copie aplatie du document tel qu'il est ---- */
  var prevFile = new File(folder.fsName + '/apercu_' + id + '.jpg');
  var dup = doc.duplicate(id + '_apercu', true);
  try {
    app.activeDocument = dup;
    if (dup.width.as('px') > 1200) dup.resizeImage(UnitValue(1200, 'px'), undefined, 72, ResampleMethod.BICUBICSHARPER);
    var jo = new JPEGSaveOptions();
    jo.quality = 9; jo.embedColorProfile = false; jo.formatOptions = FormatOptions.OPTIMIZEDBASELINE;
    dup.saveAs(prevFile, jo, true, Extension.LOWERCASE);
  } finally {
    dup.close(SaveOptions.DONOTSAVECHANGES);
    app.activeDocument = doc;
  }

  /* ---- 2) inventaire des calques ---- */
  var texts = [], images = [], groups = [], fonts = {}, fontList = [];

  function walk(container, path) {
    var i, l, p;
    for (i = 0; i < container.artLayers.length; i++) {
      l = container.artLayers[i];
      p = path.concat([trim(l.name)]);
      try {
        if (l.kind === LayerKind.TEXT) {
          var ps = '';
          try { ps = l.textItem.font; } catch (e1) {}
          if (ps && !fonts[ps]) { fonts[ps] = 1; fontList.push(ps); }
          texts.push({ name: trim(l.name), path: p, value: String(l.textItem.contents), font: ps });
        } else if (l.kind === LayerKind.SMARTOBJECT) {
          images.push({ name: trim(l.name), path: p });
        }
      } catch (e2) {}
    }
    for (i = 0; i < container.layerSets.length; i++) {
      l = container.layerSets[i];
      p = path.concat([trim(l.name)]);
      groups.push(p);
      walk(l, p);
    }
  }
  walk(doc, []);

  /* ---- 3) brouillon JSON ---- */
  var sizeMB = 0;
  try { sizeMB = Math.max(1, Math.round(doc.fullName.length / 1048576)); } catch (e3) {}
  var L = [], i, t;
  L.push('{');
  L.push('  "id": ' + q(id) + ',');
  L.push('  "name": ' + q(base.replace(/[_-]+/g, ' ')) + ',');
  L.push('  "category": "Affiches",');
  L.push('  "type": "template",');
  L.push('  "preview": ' + q('previews/' + prevFile.name) + ',');
  L.push('  "psd": ' + q(doc.name) + ',');
  L.push('  "sizeMB": ' + sizeMB + ',');
  L.push('  "dimensions": ' + q(Math.round(doc.width.as('px')) + ' x ' + Math.round(doc.height.as('px')) + ' px') + ',');
  L.push('  "rev": 1,');
  var fl = [];
  for (i = 0; i < fontList.length; i++) fl.push('    { "name": ' + q(fontList[i]) + ', "label": ' + q(fontList[i]) + ' }');
  L.push('  "fonts": [' + (fl.length ? '\n' + fl.join(',\n') + '\n  ' : '') + '],');
  var tl = [];
  for (i = 0; i < texts.length; i++) {
    t = texts[i];
    tl.push('    { "id": ' + q(slug(t.name) + '_' + (i + 1)) + ', "label": ' + q(t.name) + ', "layer": ' + arr(t.path) + ', "default": ' + q(t.value) + ' }');
  }
  L.push('  "texts": [' + (tl.length ? '\n' + tl.join(',\n') + '\n  ' : '') + '],');
  var il = [];
  for (i = 0; i < images.length; i++) {
    il.push('    { "id": ' + q(slug(images[i].name) + '_' + (i + 1)) + ', "label": ' + q(images[i].name) + ', "kind": "image", "layer": ' + arr(images[i].path) + ' }');
  }
  L.push('  "images": [' + (il.length ? '\n' + il.join(',\n') + '\n  ' : '') + '],');
  L.push('  "characters": null,');
  L.push('  "effects": [],');
  var gl = [];
  for (i = 0; i < groups.length; i++) gl.push('    ' + arr(groups[i]));
  L.push('  "_groupes_trouves_a_utiliser_pour_characters_et_effects": [' + (gl.length ? '\n' + gl.join(',\n') + '\n  ' : '') + ']');
  L.push('}');

  var jf = new File(folder.fsName + '/brouillon_' + id + '.json');
  jf.encoding = 'UTF-8';
  jf.open('w'); jf.write(L.join('\n')); jf.close();

  app.preferences.rulerUnits = oldUnits;
  alert('Termine.\n\nApercu : ' + prevFile.fsName + '\nBrouillon : ' + jf.fsName +
        '\n\nTextes trouves : ' + texts.length + '\nObjets dynamiques (images) : ' + images.length + '\nGroupes : ' + groups.length +
        '\n\nOuvrez le brouillon, supprimez ce qui ne doit pas etre modifiable, puis collez-le dans catalog.json.');
})();
