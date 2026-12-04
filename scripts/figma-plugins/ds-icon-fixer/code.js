// DS Icon Fixer — a private development plugin, run inside Daniel's own Figma
// app (where the Font Awesome 7 Pro font is installed).
//
// Why it exists: scripts run through the Figma MCP execute in Figma's cloud,
// which cannot see fonts installed on the Mac. So they cannot set the DS
// Icon's `name` property (a TEXT property on a Font Awesome text layer) and
// write the glyph name — or bind its token — onto the TEXT LAYER instead.
// That looks right but leaves the property on its default ("diamonds-4"), and
// the layer edit wins, so changing the property does nothing.
//
// This plugin moves each such layer edit onto the `name` property: a token
// binding becomes a binding of the property, a plain name becomes the
// property's value. Then the layer edit is cleared, so the property is in
// control again. Any other edit on the icon (component properties, the glyph
// layer's colour) is kept; anything it does not know how to keep makes it SKIP
// that icon and list it.
//
// Scope: the selection if there is one, otherwise the current page.

figma.showUI(__html__, { width: 420, height: 520 });

// The Icon's main name property is `iconName#<id>`. The duotone pack uses
// two more (`iconName##<id>` / `iconName###<id>`), the custom and brand packs
// their own. Every glyph layer says which property drives it through its
// property link (see glyphLayers) — that link is what maps a layer edit to
// the property it belongs on (so duotone icons, with TWO glyph
// layers, are handled the same way as single ones).
function nameKey(icon) {
  return Object.keys(icon.componentProperties).find(function (k) { return /^iconName#\d/.test(k); });
}

// Fields a fix knows how to carry across the reset. Anything else = skip.
var TEXT_OK = ['characters', 'boundVariables', 'styledTextSegments', 'fills'];
var SELF_OK = ['componentProperties'];

async function isDsIcon(node) {
  if (node.type !== 'INSTANCE') return false;
  var main = await node.getMainComponentAsync();
  if (!main) return false;
  var set = main.parent && main.parent.type === 'COMPONENT_SET' ? main.parent : main;
  return set.name === 'Icon' && !!nameKey(node);
}

// The icon's glyph layers, each with the name property that drives it.
// Inside an instance a layer does not report its property link, and its id
// does not match the main's, so the layers are paired with the MAIN
// component's text layers by position (same count, same names) and the link
// is read there. No pair = no key, and an edited layer without a key is
// skipped, never guessed.
async function glyphLayers(icon) {
  var keys = Object.keys(icon.componentProperties);
  var main = await icon.getMainComponentAsync();
  var mt = main ? main.findAll(function (n) { return n.type === 'TEXT'; }) : [];
  var it = icon.findAll(function (n) { return n.type === 'TEXT'; });
  return it.map(function (t, i) {
    var m = mt.length === it.length && mt[i] && mt[i].name === t.name ? mt[i] : null;
    var ref = m && m.componentPropertyReferences && m.componentPropertyReferences.characters;
    return { text: t, key: ref && keys.indexOf(ref) !== -1 ? ref : null };
  });
}

async function collect() {
  var roots = figma.currentPage.selection.length ? figma.currentPage.selection : [figma.currentPage];
  var seen = {}, icons = [];
  for (var r = 0; r < roots.length; r++) {
    var root = roots[r];
    var list = root.type === 'INSTANCE' ? [root] : [];
    if ('findAllWithCriteria' in root) list = list.concat(root.findAllWithCriteria({ types: ['INSTANCE'] }));
    for (var i = 0; i < list.length; i++) {
      var n = list[i];
      if (seen[n.id]) continue;
      seen[n.id] = true;
      if (await isDsIcon(n)) icons.push(n);
    }
  }
  return icons;
}

// What one icon needs. Returns null when it is already healthy.
async function plan(icon) {
  var overrides = icon.overrides || [];
  var layers = await glyphLayers(icon);
  var p = { icon: icon, edits: [], keepFills: [], labels: [] };
  for (var i = 0; i < layers.length; i++) {
    var L = layers[i];
    var ov = overrides.find(function (o) { return o.id === L.text.id; });
    if (ov && ov.overriddenFields.indexOf('fills') !== -1) p.keepFills.push({ index: i, fills: clonePaints(L.text.fills) });
    if (!ov || ov.overriddenFields.indexOf('characters') === -1 && ov.overriddenFields.indexOf('boundVariables') === -1) continue;
    if (!L.key) { p.skip = 'a glyph layer is edited but is not linked to a name property'; continue; }
    var bound = L.text.boundVariables && L.text.boundVariables.characters;
    var v = bound ? await figma.variables.getVariableByIdAsync(bound.id) : null;
    var e = { index: i, key: L.key };
    var prop = L.key.replace(/#[^#]*$/, '');
    if (v && v.remote) {
      // A DS token (from the library) — bind the property to it.
      e.alias = bound.id;
      p.labels.push(prop + ': ' + L.text.characters + ' → token ' + v.name);
    } else if (bound) {
      // A LOCAL helper variable (a migration workaround), not a DS token: the
      // property gets the plain name, so the helper can be deleted afterwards.
      e.literal = L.text.characters;
      p.labels.push(prop + ': ' + L.text.characters + ' → name (was a local helper variable)');
    } else {
      e.literal = L.text.characters;
      p.labels.push(prop + ': ' + L.text.characters + ' → name');
    }
    p.edits.push(e);
  }
  if (!p.edits.length) return null;
  p.label = p.labels.join(' ; ');
  // Safety: only edits we can carry across.
  var glyphIds = layers.map(function (L) { return L.text.id; });
  var bad = [];
  for (var j = 0; j < overrides.length; j++) {
    var o = overrides[j];
    var isGlyph = glyphIds.indexOf(o.id) !== -1;
    var ok = isGlyph ? TEXT_OK : o.id === icon.id ? SELF_OK : [];
    var extra = o.overriddenFields.filter(function (f) { return ok.indexOf(f) === -1; });
    if (extra.length) bad.push((o.id === icon.id ? 'icon' : isGlyph ? 'glyph' : 'layer') + ': ' + extra.join(', '));
  }
  if (bad.length) p.skip = (p.skip ? p.skip + '; ' : '') + bad.join('; ');
  return p;
}

function clonePaints(paints) { return JSON.parse(JSON.stringify(paints)); }

function where(node) {
  var parts = [], n = node.parent;
  while (n && n.type !== 'PAGE' && parts.length < 3) { parts.unshift(n.name); n = n.parent; }
  return parts.join(' / ');
}

async function apply(p) {
  var icon = p.icon;
  var editKeys = p.edits.map(function (e) { return e.key; });
  // Keep the icon's own component-property values (and their bindings) and
  // its variant, so the reset loses nothing but the glyph-layer edits.
  var props = {};
  var cp = icon.componentProperties;
  Object.keys(cp).forEach(function (k) {
    if (editKeys.indexOf(k) !== -1 || cp[k].type === 'VARIANT') return;
    props[k] = cp[k].boundVariables && cp[k].boundVariables.value ? { type: 'VARIABLE_ALIAS', id: cp[k].boundVariables.value.id } : cp[k].value;
  });
  var variants = Object.assign({}, icon.variantProperties || {});
  var layers = await glyphLayers(icon);
  for (var l = 0; l < layers.length; l++) {
    var t0 = layers[l].text;
    var fonts = t0.getRangeAllFontNames(0, Math.max(1, t0.characters.length));
    for (var i = 0; i < fonts.length; i++) await figma.loadFontAsync(fonts[i]);
  }

  icon.resetOverrides();

  var now = icon.variantProperties || {};
  var drift = {};
  Object.keys(variants).forEach(function (k) { if (now[k] !== variants[k]) drift[k] = variants[k]; });
  if (Object.keys(drift).length) icon.setProperties(drift);
  p.edits.forEach(function (e) { props[e.key] = e.alias ? { type: 'VARIABLE_ALIAS', id: e.alias } : e.literal; });
  icon.setProperties(props);
  var after = await glyphLayers(icon);
  p.keepFills.forEach(function (f) { if (after[f.index]) after[f.index].text.fills = f.fills; });

  // Read back.
  var ov = icon.overrides || [];
  p.edits.forEach(function (e) {
    var v = icon.componentProperties[e.key];
    var good = e.alias ? !!(v.boundVariables && v.boundVariables.value && v.boundVariables.value.id === e.alias) : v.value === e.literal;
    if (!good) throw new Error(e.key.replace(/#[^#]*$/, '') + ' did not take the value');
    var t = after[e.index] && after[e.index].text;
    if (t && ov.some(function (o) { return o.id === t.id && o.overriddenFields.indexOf('characters') !== -1; })) throw new Error('a glyph layer is still edited');
  });
}

async function run(fix) {
  var icons = await collect();
  var plans = [];
  for (var i = 0; i < icons.length; i++) { var p = await plan(icons[i]); if (p) plans.push(p); }
  var fixed = 0, skipped = [], failed = [], todo = [];
  for (var j = 0; j < plans.length; j++) {
    var q = plans[j];
    var line = q.label + '   (' + where(q.icon) + ')';
    if (q.skip) { skipped.push(line + ' — has other edits: ' + q.skip); continue; }
    if (!fix) { todo.push(line); continue; }
    try { await apply(q); fixed++; } catch (e) { failed.push(line + ' — ' + (e && e.message ? e.message : e)); }
  }
  figma.ui.postMessage({ type: 'report', fix: fix, scope: figma.currentPage.selection.length ? 'selection' : 'page "' + figma.currentPage.name + '"', icons: icons.length, healthy: icons.length - plans.length, todo: todo, fixed: fixed, skipped: skipped, failed: failed });
}

figma.ui.onmessage = function (msg) {
  if (msg.type === 'check') run(false).catch(function (e) { figma.ui.postMessage({ type: 'error', message: String(e) }); });
  if (msg.type === 'fix') run(true).catch(function (e) { figma.ui.postMessage({ type: 'error', message: String(e) }); });
  if (msg.type === 'close') figma.closePlugin();
};
