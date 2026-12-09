// The street map under the data (the map's "base" layer), for viewer.js.
//
// The problem this solves: until version 0.13.0 the street map was a
// ready-made picture (OpenStreetMap) that could only be greyed or faded.
// Its colours fought with the data, and its names were part of the
// picture, so data drawn on top covered them.
//
// Now the default street map is PDOK's vector map (the Dutch government's
// own, CC BY 4.0). A vector map arrives as shapes, not as a picture, so
// this file can do two things a picture never allowed:
//
//   recolour it     every colour of PDOK's style passes through one
//                   function (recoloured, below): its colour is made
//                   calmer and pulled towards the scheme's ground. Forest
//                   stays greener than heath, water stays blue, but
//                   quietly and in tune with the scheme.
//   lift the names  place and road names are layers of their own, so
//                   viewer.js can keep them on top of the data.
//
// The street maps (style.toml, [street_map] kind; Collection, Map look):
//
//   grey    PDOK vector with all colour removed and blue water (the
//           default): forest, heath and every other land use become the
//           map's ground, so the only colour on the map is the data, and
//           no grey patch can be mistaken for protected nature
//   pdok    PDOK vector in its own colours, made quieter
//   aerial  PDOK's aerial photo, with PDOK's names for photos on top
//   own     the address a collection set itself ([web] basemap)
//
// The street map may still change: it is this one setting, and the
// function vector() below.
//
// PDOK's three style files are kept with the app (basemaps/, cleaned by
// tools/clean_basemap_styles.py); only the map pieces come from PDOK. The
// letter shapes are kept with the app too (vendor/fonts/), so names work
// on every street map and on the published website.
//
// Names: nbBasemap and everything in it is this project's own. A "style"
// is MapLibre's word for the description of a map: its sources (where the
// pieces come from) and its layers (how they are drawn). "match", "stops"
// and "format" are MapLibre's ways to choose a value per shape or zoom.
// OKLab is a way to write a colour as lightness plus two colour axes, in
// which "less colourful" is a simple multiplication.
window.nbBasemap = (() => {
  const FILES = { light: "basemaps/pdok-standaard.json", dark: "basemaps/pdok-darkmode.json", labels: "basemaps/pdok-luchtfoto-labels.json" };
  // The last three layers of PDOK's style are its names.
  const NAME_LAYERS = ["waterdeelvlak_label", "straatnamen", "annotatie"];
  // The layers that draw roads: their colours are calmed more than the rest.
  const ROAD_LAYERS = ["wegdeellijn-contour", "wegdeellijn", "wegdeelvlak"];
  const LAND_LAYER = "Onderlegger Nederland";
  const LAND_VALUES = ["land/grens (NL)", "onderlegger Nederland"];
  // Road numbers keep their coloured shields (PDOK draws a shield as a very wide halo).
  const SHIELDS = ["A-wegnummers", "N-wegnummers"];
  const OSM = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
  const ATTRIBUTION = { pdok: "© Kadaster / PDOK, CC BY 4.0", aerial: "© Beeldmateriaal Nederland / PDOK, CC BY 4.0", osm: "© OpenStreetMap contributors" };
  // How much colour is kept (1 = all) and how far a colour moves to the ground, per street map.
  // By night a little more colour is kept: PDOK's night style tells water from land by
  // colour alone, and at 0.55 that difference becomes too small to see.
  const RECIPES = { pdok: { chroma: 0.55, night: 0.7, roads: 0.15 }, grey: { chroma: 0, night: 0, roads: 0, mix: 0.25, flat: true } };
  // On the grey map: the layers that hold land use, and which of their kinds are water.
  const LAND_USE_LAYERS = ["Bodemgebruik", LAND_LAYER], WATER_LAYER = "waterdeelvlak";
  const WATER_VALUES = ["zee", "meer, plas", "(zee)water", "waterloop"];
  const kept = {};          // the style files, once fetched

  // ---------------------------------------------------------- colours
  // A colour as [red, green, blue, alpha], each 0 to 1; null when the text is not a colour.
  function parse(text) {
    if (typeof text !== "string") return null;
    const hex = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(text.trim());
    if (hex) {
      let digits = hex[1];
      if (digits.length === 3) digits = [...digits].map(d => d + d).join("");
      const at = i => parseInt(digits.slice(i, i + 2), 16) / 255;
      return [at(0), at(2), at(4), digits.length === 8 ? at(6) : 1];
    }
    const rgb = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?\s*\)$/i.exec(text.trim());
    return rgb ? [rgb[1] / 255, rgb[2] / 255, rgb[3] / 255, rgb[4] === undefined ? 1 : Number(rgb[4])] : null;
  }
  const written = ([r, g, b, a]) => {
    const part = v => Math.round(Math.min(1, Math.max(0, v)) * 255);
    return a < 1 ? `rgba(${part(r)}, ${part(g)}, ${part(b)}, ${Math.round(a * 1000) / 1000})` : `rgb(${part(r)}, ${part(g)}, ${part(b)})`;
  };
  const mixed = (from, to, share) => [0, 1, 2].map(i => from[i] * (1 - share) + to[i] * share).concat(from[3]);
  // Screen values to light and back (the screen's own curve), then to OKLab and back.
  const toLight = v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const toScreen = v => (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.max(0, v) ** (1 / 2.4) - 0.055);
  function toOklab([r, g, b]) {
    [r, g, b] = [toLight(r), toLight(g), toLight(b)];
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
  }
  function fromOklab([L, a, b]) {
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3;
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s].map(toScreen);
  }
  // One colour of PDOK's style as the scheme shows it, in three steps:
  //   lighter or darker by "shift": the difference between PDOK's land
  //       colour and the scheme's ground. PDOK's land becomes the ground,
  //       and everything else keeps its own difference from the land. (By
  //       night PDOK's land is a mid grey and the scheme's ground is nearly
  //       black: without this step a wood would glow on the ground.)
  //   less colourful: chroma times a factor
  //   mixed towards the ground: the street map's "strength" setting
  // "transparent" and anything that is not a colour comes back unchanged.
  function recoloured(text, ground, chroma, mix, shift = 0) {
    const colour = parse(text);
    if (!colour) return text;
    const [L, a, b] = toOklab(colour);
    const moved = Math.min(1, Math.max(0, L + shift));
    return written(mixed([...fromOklab([moved, a * chroma, b * chroma]), colour[3]], ground, mix));
  }
  // In a "match" list: the value that belongs to a label.
  const valueOf = (list, label) => { for (let i = 2; Array.isArray(list) && i + 1 < list.length; i += 2) if (list[i] === label) return list[i + 1]; return undefined; };
  const layerOf = (style, id) => style.layers.find(layer => layer.id === id);
  // Every colour inside a value: a plain colour, the colours of a "match"
  // list, of "stops" (a value per zoom), or of any other expression.
  function everyColour(value, change) {
    if (typeof value === "string") return change(value);
    if (Array.isArray(value)) return value.map(part => everyColour(part, change));
    if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([name, part]) => [name, everyColour(part, change)]));
    return value;
  }
  // In a "match" list (["match", what, label, value, label, value, ..., otherwise]):
  // give every value a new one, except the labels that are kept as they are.
  // keepHidden: a kind of name PDOK hides (its "otherwise" is transparent) stays hidden.
  function rematched(value, keep, replace, keepHidden = false) {
    if (!Array.isArray(value) || value[0] !== "match") return replace;
    const made = value.slice(0, 2);
    for (let i = 2; i + 1 < value.length; i += 2) made.push(value[i], keep.includes(value[i]) || value[i + 1] === "transparent" ? value[i + 1] : replace);
    made.push(keepHidden && value[value.length - 1] === "transparent" ? "transparent" : replace);
    return made;
  }

  // In a "match" list: water's kinds get one colour, every other kind (and
  // "otherwise") another. A value that is not a list becomes the other colour.
  function flat(value, water, land) {
    if (!Array.isArray(value) || value[0] !== "match") return land;
    const made = value.slice(0, 2);
    for (let i = 2; i + 1 < value.length; i += 2) made.push(value[i], WATER_VALUES.includes(value[i]) ? water : land);
    made.push(land);
    return made;
  }

  // ------------------------------------------------------- the styles
  async function load() {
    for (const [name, file] of Object.entries(FILES)) {
      if (kept[name]) continue;
      const answer = await fetch(new URL(file, document.baseURI));
      if (!answer.ok) throw new Error(file);
      kept[name] = await answer.json();
    }
  }
  const copy = value => JSON.parse(JSON.stringify(value));

  // PDOK's vector map, recoloured for the scheme (or left as PDOK made it).
  function vector(look) {
    const style = copy(look.dark ? kept.dark : kept.light);
    const recipe = RECIPES[look.kind];
    const ground = parse(look.ground), ink = parse(look.ink);
    style.sources.brt.attribution = ATTRIBUTION.pdok;
    const mix = recipe.mix ?? look.strength / 100;
    const land = parse(valueOf(layerOf(style, LAND_LAYER)?.paint["fill-color"], LAND_VALUES[0]));
    const shift = land ? toOklab(ground)[0] - toOklab(land)[0] : 0;
    for (const layer of style.layers) {
      if (layer.type === "symbol") continue;
      const chroma = ROAD_LAYERS.includes(layer.id) ? recipe.roads : look.dark ? recipe.night : recipe.chroma;
      for (const name of Object.keys(layer.paint || {}))
        if (name.endsWith("-color")) layer.paint[name] = everyColour(layer.paint[name], text => recoloured(text, ground, chroma, mix, shift));
      // The land itself (white in PDOK's style) becomes the scheme's ground.
      if (layer.id === LAND_LAYER) {
        const list = layer.paint["fill-color"];
        for (let i = 2; Array.isArray(list) && i + 1 < list.length; i += 2) if (LAND_VALUES.includes(list[i])) list[i + 1] = written(ground);
      }
    }
    // The grey map: every land use becomes the ground, water becomes blue.
    if (recipe.flat) {
      const water = look.water || written(ground), land = written(ground);
      for (const layer of style.layers) {
        if (layer.id === WATER_LAYER) layer.paint["fill-color"] = flat(layer.paint["fill-color"], water, water);
        else if (LAND_USE_LAYERS.includes(layer.id)) layer.paint["fill-color"] = flat(layer.paint["fill-color"], water, land);
      }
    }
    // Names: the scheme's text colour at 80%, with a halo in the ground colour.
    const text = written(mixed(ground, ink, 0.8)), halo = written(ground);
    for (const layer of style.layers) {
      if (layer.type !== "symbol") continue;
      layer.paint = layer.paint || {};
      layer.paint["text-color"] = rematched(layer.paint["text-color"], SHIELDS, text, true);
      layer.paint["text-halo-color"] = rematched(layer.paint["text-halo-color"], SHIELDS, halo);
      layer.paint["text-halo-width"] = rematched(layer.paint["text-halo-width"], SHIELDS, 1.2);
      // A road number keeps its shield, and the text colour that reads on it:
      // the one of PDOK's day style (its night style writes white on pale yellow).
      const day = layerOf(kept.light, layer.id)?.paint?.["text-color"], now = layer.paint["text-color"];
      for (let i = 2; Array.isArray(now) && now[0] === "match" && i + 1 < now.length; i += 2)
        if (SHIELDS.includes(now[i]) && valueOf(day, now[i]) !== undefined) now[i + 1] = valueOf(day, now[i]);
    }
    return style;
  }

  // A street map that is a ready-made picture: the aerial photo (with PDOK's
  // names for photos on top), OpenStreetMap, or a collection's own address.
  function picture(look) {
    const fade = 1 - (look.kind === "aerial" ? look.aerialStrength : look.strength) / 100;
    const aerial = look.kind === "aerial";
    const tiles = aerial ? look.aerialTiles : look.ownTiles || OSM;
    const attribution = aerial ? ATTRIBUTION.aerial : look.kind === "own" ? (look.ownAttribution || "") : ATTRIBUTION.osm;
    // The photo keeps its colours; a street map picture is greyed, and at night dimmed.
    const paint = aerial ? { "raster-opacity": fade }
      : { "raster-opacity": fade, "raster-saturation": -0.75, "raster-brightness-max": look.dark ? 0.55 : 1 };
    const style = { version: 8, sources: { base: { type: "raster", tiles: [tiles], tileSize: 256, attribution } },
                    layers: [{ id: "base", type: "raster", source: "base", paint }] };
    if (aerial) {
      const labels = copy(kept.labels);
      style.sources.brt = { ...labels.sources.brt, attribution: ATTRIBUTION.pdok };
      for (const layer of labels.layers.filter(layer => NAME_LAYERS.includes(layer.id))) {
        // White names with a dark halo, as PDOK made them for photos.
        if (layer.paint["text-halo-width"] === undefined) layer.paint["text-halo-width"] = 1.2;
        style.layers.push(layer);
      }
    }
    return style;
  }

  // The whole style for a street map. look: { kind, strength, aerialStrength,
  // dark, ground, ink, water, aerialTiles, ownTiles, ownAttribution, glyphs }.
  // The answer also says which of its layers are names (they go on top of the data).
  function build(look) {
    const style = RECIPES[look.kind] ? vector(look) : picture(look);
    // The ground colour first: the map is never empty, also when no piece of the street map arrives.
    style.layers.unshift({ id: "paper", type: "background", paint: { "background-color": look.ground } });
    style.glyphs = look.glyphs;
    delete style.sprite;
    const names = style.layers.filter(layer => layer.type === "symbol").map(layer => layer.id);
    const sources = Object.keys(style.sources);
    return { style, names, sources };
  }

  return { load, build, recoloured, parse, written, mixed, NAME_LAYERS, ATTRIBUTION };
})();
