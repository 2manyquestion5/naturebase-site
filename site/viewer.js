// The data viewer's script (viewer.html). Explained top to bottom:
//
//   words and language   every sentence comes from the server's message
//                        files (/api/viewer/words), in English and Dutch.
//                        Your choice is remembered in this browser; a first
//                        visit follows the browser's own language.
//   light and dark       the sun/moon button; a first visit follows the
//                        computer's own setting.
//   the source           where the answers come from: this app on your
//                        computer, or the saved files of a published
//                        website. The source says what it can do (CAN);
//                        a button, tab or filter only shows when it can.
//   state                what the page knows: the collection, the area, the
//                        catalogue rows, the chosen dataset and its card.
//   the catalogue        the list on the left (renderCatalogue).
//   the map              MapLibre: the area in its mist, the datasets.
//   the card             About, Columns, Cleaning, Rows, Read more, History;
//                        or the area panel, or the accounts.
//   the analysis card    an analysis (habitat quality) has a card of its
//                        own: Result (the question, the result, the data,
//                        the limits) and Choices (every setting, in groups
//                        named as questions, with Run again and profiles).
//   actions              check, update, share, area: they run on the server,
//                        one at a time, and the strip at the bottom shows
//                        their progress.
//   watching             every few seconds the page asks whether the
//                        collection changed or is busy elsewhere (QGIS, a
//                        terminal), and reads it again when it changed.
//
// Names: maplibregl and its methods (Map, addSource, setPaintProperty,
// fitBounds, Popup, addProtocol) are MapLibre's; pmtiles.Protocol is the
// PMTiles library's. Everything else is this project's own.
//
// view is "map" (catalogue | map | card), "table" (every dataset as one
// table) or "rows" (the chosen dataset's Rows table, wide, beside the catalogue).
{
  // ------------------------------------------------------ words, language
  // The languages of the page: the code the message files use, and the
  // language's own name for itself (what the globe's list shows). Another
  // language is another line here and another message file on the server.
  const LANGUAGES = [["en", "English"], ["nl", "Nederlands"]];
  const isLanguage = code => LANGUAGES.some(([known]) => known === code);
  let WORDS = Object.fromEntries(LANGUAGES.map(([code]) => [code, {}]));
  let lang = (navigator.language || "").toLowerCase().startsWith("nl") ? "nl" : "en";
  try { const saved = localStorage.getItem("nb-lang"); if (isLanguage(saved)) lang = saved; } catch (e) { /* no storage here */ }
  // The second language shown small under a title: Dutch beside English, English beside any other.
  const other = () => (lang === "en" ? "nl" : "en");
  const t = (key, values) => {
    let text = WORDS[lang][key] ?? WORDS.en[key] ?? key;
    for (const [name, value] of Object.entries(values || {})) text = text.replaceAll("{" + name + "}", value);
    return text;
  };
  const esc = text => String(text ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmt = n => (n === null || n === undefined || n === "") ? "–" : Number(n).toLocaleString(lang === "nl" ? "nl-NL" : "en-GB");
  const bytes = b => !b ? "–" : b >= 1e9 ? (b / 1e9).toFixed(1) + " GB" : b >= 1e6 ? (b / 1e6).toFixed(1) + " MB" : Math.max(1, Math.round(b / 1e3)) + " kB";
  const day = iso => iso ? String(iso).slice(0, 16).replace("T", " ") : "–";
  const $ = id => document.getElementById(id);
  const title = (row, language = lang) => row[`title_${language}`] || row.title_en || row.id;
  // Addresses in a sentence become links (the account pages say where to register).
  const linked = text => esc(text).replace(/https?:\/\/[^\s)<]+[^\s)<.,;:]/g, url => `<a href="${url}" target="_blank" rel="noopener">${url}</a>`);

  // ------------------------------------------------------- light and dark
  // The page is light or dark: <html data-theme="..."> says which, and the
  // theme in viewer.css follows it. A small script in viewer.html sets it
  // before anything is drawn. A first visit follows the computer's setting,
  // and keeps following it. A click on the sun/moon button switches, and
  // that choice is remembered in this browser from then on.
  const computerDark = window.matchMedia("(prefers-color-scheme: dark)");
  const savedTheme = () => { try { const saved = localStorage.getItem("nb-theme"); return saved === "light" || saved === "dark" ? saved : null; } catch (e) { return null; } };
  const theme = () => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");
  function setTheme(wanted, remember) {
    document.documentElement.dataset.theme = wanted;
    if (remember) { try { localStorage.setItem("nb-theme", wanted); } catch (e) { /* no storage here: it holds for this visit */ } }
    renderBar();
    recolour();      // the map's colours are real values, read from the theme again
  }
  computerDark.addEventListener("change", event => { if (!savedTheme()) setTheme(event.matches ? "dark" : "light", false); });

  // ----------------------------------------------------------- the source
  // viewer.html says where the answers come from. "app": this app answers
  // under /api/viewer/. "files": the page was published; every answer is a
  // file that "naturebase harvest publish" saved in the folder ANSWERS.
  //
  // The two never meet. A published page reads its own files and nothing
  // else: it does not look for, ask or change the app on the reader's
  // computer. It only links to it ("Use it on my own data").
  const meta = name => document.querySelector(`meta[name="${name}"]`)?.content || "";
  const FILES = meta("naturebase-source") === "files";   // do the answers come from saved files?
  const ANSWERS = meta("naturebase-answers") || "answers/";
  // Where the app's own page is when it was started without --port.
  const APP_ADDRESS = "http://localhost:8080/";
  // What the source can do. Published files can be read and downloaded;
  // everything that changes the collection, or needs a question answered
  // on the spot (a page of rows, the removed features), needs the app.
  const CAN = { change: !FILES, rows: !FILES, docs: !FILES, history: !FILES, removed: !FILES,
                watch: !FILES, classic: !FILES, download: FILES };
  // The file that holds the answer to a question, or null when no file does.
  // (An analysis has one saved card: the profile "general", with the settings it was made with.)
  const fileOf = (path, values) => ({ "/words": "words.json", "/state": "state.json", "/catalogue": "catalogue.json",
                                      "/dataset": `dataset/${encodeURIComponent(values.id || "")}.${lang}.json` })[path] || null;

  async function ask(path, values) {
    if (FILES) {
      const file = fileOf(path, values || {});
      if (!file) throw new Error(t("files_read_only"));
      const saved = await fetch(ANSWERS + file);
      if (!saved.ok) throw new Error(saved.statusText);
      return saved.json();
    }
    const query = new URLSearchParams({ ...(values || {}), language: lang });
    const answer = await fetch(`/api/viewer${path}?${query}`);
    const body = await answer.json();
    if (!answer.ok) throw new Error(body.problem || answer.statusText);
    return body;
  }
  async function send(path, values) {
    if (FILES) throw new Error(t("files_read_only"));
    const answer = await fetch(`/api/viewer${path}`, { method: "POST", headers: { "Content-Type": "application/json" },
                                                  body: JSON.stringify({ ...(values || {}), language: lang }) });
    const body = await answer.json();
    if (!answer.ok) throw new Error(body.problem || answer.statusText);
    return body;
  }

  // ---------------------------------------------------------------- state
  let state = null;          // /state: collection, area, busy note, change stamp
  let rows = [];             // /catalogue rows
  let hasArea = false;
  let sel = null;            // the chosen dataset's id
  let details = {};          // id -> /dataset answer (in the language it was asked in)
  let tab = "about";
  let view = "map";
  let filter = "all";
  let query = "";
  let panel = null;          // null (the dataset card), "area" or "accounts"
  let draft = null;          // the area panel's unsaved area
  let preview = null;        // the server's answer for the draft
  let suggestions = [];
  let removedOf = null;      // the dataset whose removed features are drawn
  const shown = new Set();   // datasets kept on the map besides the chosen one
  let lastStamp = null, lastFinished = null, watching = null;
  let jobFrom = 0, jobLines = [], showLog = false, jobActive = false;
  const GROUP_ORDER = ["analysis", "boundary", "zones", "species", "bottlenecks", "qualities", "plans", "aerial photos"];
  // An analysis is worked out per profile (a named set of settings). The
  // page shows one profile at a time; which one is remembered in this browser.
  let profile = "general";
  try { profile = localStorage.getItem("nb-profile") || "general"; } catch (e) { /* no storage here */ }
  let openGroup = null;      // the group of settings that is open on the analysis card (one at a time)
  // What a question about a dataset carries: for an analysis also the profile.
  const about = id => (rowOf(id)?.analysis && !FILES ? { id, profile } : { id });
  const groupWord = group => WORDS.en["group_" + group.replace(/ /g, "_")] ? t("group_" + group.replace(/ /g, "_")) : (group || t("group_other"));
  const rowOf = id => rows.find(row => row.id === id);
  const capital = text => text ? text.charAt(0).toUpperCase() + text.slice(1) : "";
  const stateWord = state => capital(WORDS[lang]["plan_state_" + state] || state);
  // The dataset shown first: the largest harvested one with shapes that is not a boundary.
  const firstChoice = () => {
    const drawable = rows.filter(row => row.state === "harvested" && ["points", "lines", "areas", "mixed"].includes(row.kind));
    const best = drawable.filter(row => row.group !== "boundary").sort((a, b) => (b.count || 0) - (a.count || 0))[0];
    return (best || drawable[0] || rows[0] || {}).id || null;
  };

  // ---------------------------------------------------------- colours
  // The map needs real colour values, not CSS variables: they are read from
  // the theme (viewer.css) through a hidden element, and read again when
  // the computer switches between day and night.
  const probe = document.createElement("span");
  probe.style.display = "none"; document.body.append(probe);
  const colour = name => { probe.style.color = `var(${name})`; return getComputedStyle(probe).color; };
  const number = name => { const value = parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name)); return Number.isFinite(value) ? value : 0.5; };
  const markColour = row => {
    if (!row) return colour("--d-green");
    if (row.analysis) return colour("--q-high");
    const words = `${row.id} ${row.title_en}`.toLowerCase();
    if (row.group === "species") return colour("--d-species");
    if (/water|pond|ditch|sloot|vijver/.test(words)) return colour("--d-water");
    if (row.group === "bottlenecks") return colour(row.id.startsWith("bgt_") ? "--d-grey" : "--d-pressure");
    if (row.group === "qualities") return colour("--d-heat");
    if (row.group === "plans") return colour("--d-plan");
    if (row.group === "boundary") return colour("--d-grey");
    return colour("--d-green");
  };
  // A dataset the map colours by one of its columns (the server says which:
  // state.styles). The national green, by kind of vegetation; an analysis,
  // by class. Each group's colour is a line of the theme (--v-forest,
  // --q-high, ...) and its name one of the page's words (veg_forest, hq_class_high).
  const styleOf = id => state?.styles?.[id] || null;
  const groupColour = (style, group) => colour((style.colours || "--v-") + group);
  const groupWordOf = (style, group) => t((style.words || "veg_") + group);
  // The colour of a shape as MapLibre reads it: one colour, or "the colour
  // of the group this shape's value belongs to" (MapLibre's "match").
  function paintOf(row) {
    const style = styleOf(row.id);
    if (!style) return markColour(row);
    const cases = style.groups.flatMap(group => [group.values, groupColour(style, group.id)]);
    return ["match", ["to-string", ["get", style.column]], ...cases, colour("--v-other")];
  }

  // ------------------------------------------------------------- the bar
  function renderBar() {
    document.documentElement.lang = lang;
    document.title = t("page_title");
    $("collection").textContent = state?.collection?.name || "";
    const area = state?.area, hasParts = area && area.parts && area.parts.length;
    const km = fmt((area?.buffer_metres || 0) / 1000);
    // In the app the study area is a button: it opens the area panel.
    // Published it cannot be changed, so it is a small line of text.
    $("areachip").hidden = !CAN.change;
    $("areatext").textContent = hasParts ? areaName() + `  +${km} km` : t("choose_area");
    $("arealine").hidden = CAN.change || !hasParts;
    $("arealine").textContent = !hasParts ? "" : area.buffer_metres > 0 ? t("area_line", { area: areaName(), km }) : areaName();
    $("v-map").textContent = t("map"); $("v-table").textContent = t("table");
    $("v-map").setAttribute("aria-pressed", view === "map"); $("v-table").setAttribute("aria-pressed", view === "table");
    $("b-check").textContent = t("check");
    const waiting = rows.filter(row => row.new_version || row.needs_area_update).length;
    $("b-update").innerHTML = esc(t("update_changed")) + (waiting ? `<span class="count">${waiting}</span>` : "");
    $("b-share").textContent = t("share");
    const missing = rows.some(row => row.needs_account);
    $("b-accounts").innerHTML = esc(t("accounts")) + (missing ? '<span class="alert" aria-hidden="true"></span>' : "");
    // The globe: its list names every language in that language.
    $("b-lang").title = t("language"); $("b-lang").setAttribute("aria-label", t("language"));
    $("langlist").innerHTML = LANGUAGES.map(([code, name]) =>
      `<button type="button" role="menuitemradio" id="l-${code}" data-lang="${code}" lang="${code}" aria-checked="${lang === code}">${esc(name)}</button>`).join("");
    // The sun shows while the page is dark (a click makes it light), the moon while it is light.
    const switchTo = t(theme() === "dark" ? "theme_to_light" : "theme_to_dark");
    $("b-theme").title = switchTo; $("b-theme").setAttribute("aria-label", switchTo);
    $("q").placeholder = t("search");
    $("classic").textContent = t("classic");
    // Only what the source can do is shown.
    for (const id of ["b-check", "b-update", "b-share", "b-accounts"]) $(id).hidden = !CAN.change;
    $("classic").hidden = !CAN.classic;
    // A published page says how it fits someone's work, and how to use the app itself.
    $("b-fit").hidden = !FILES; $("b-fit").textContent = t("fit_button");
    $("b-setup").hidden = !FILES; $("b-setup").textContent = t("setup_button");
    $("filters").hidden = !CAN.change;
    $("intro").hidden = !FILES; $("intro").textContent = FILES ? t("files_intro") : "";
    $("published").textContent = FILES && state?.published ? t("published_on", { date: state.published }) : "";
    $("update-button").textContent = t("update_available");
    const all = CAN.download && state?.download_all;
    $("b-download").hidden = !all;
    if (all) { $("b-download").href = all.file; $("b-download").textContent = `${t("download_all")} (${bytes(all.bytes)})`; }
    $("app").classList.toggle("tableview", view !== "map");
  }

  // ------------------------------------------------------- the catalogue
  const attention = row => row.state === "failed" || row.state === "supply_yourself" || row.needs_account || row.needs_area_update;
  function visible(row) {
    if (query && !(row.search + " " + row.title_en.toLowerCase() + " " + row.title_nl.toLowerCase()).includes(query)) return false;
    if (filter === "new") return row.new_version;
    if (filter === "attention") return attention(row);
    if (filter === "relevant") return row.relevant && row.shareable;
    return true;
  }
  function flagOf(row, withCount = true) {
    if (row.needs_account) return `<span class="flag bad">${esc(t("flag_account"))}</span>`;
    if (row.needs_area_update) return `<span class="flag warn">${esc(t("flag_area"))}</span>`;
    if (row.new_version) return `<span class="flag">${esc(t("flag_new"))}</span>`;
    const count = row.count_inside ?? row.count;   // published: what lies inside the area itself
    if (withCount && count !== null && count !== undefined) return `<span class="soft small num">${row.count_kind === "estimated" ? "~" : ""}${fmt(count)}</span>`;
    return "";
  }
  function groups(list) {
    const found = [...new Set(list.map(row => row.group))];
    return found.sort((a, b) => (GROUP_ORDER.indexOf(a) + 1 || 99) - (GROUP_ORDER.indexOf(b) + 1 || 99));
  }
  function renderCatalogue() {
    $("filters").innerHTML = [["all", t("all")], ["new", t("filter_new")], ["attention", t("filter_attention")], ["relevant", t("filter_relevant")]]
      .map(([key, label]) => `<button type="button" data-filter="${key}" aria-pressed="${filter === key}">${esc(label)}</button>`).join("");
    const list = rows.filter(visible);
    $("list").innerHTML = groups(list).map(group => `<div class="group">${esc(groupWord(group))}</div>` + list.filter(row => row.group === group).map(row => `
      <div class="row ${row.id === sel && !panel ? "sel" : ""} ${["not_chosen", "not_for_area"].includes(row.state) ? "off" : ""}" data-id="${esc(row.id)}">
        ${row.can_tick ? `<input type="checkbox" data-tick="${esc(row.id)}" ${row.ticked ? "checked" : ""} title="${esc(t("tick_label"))}" aria-label="${esc(t("tick_label"))}: ${esc(title(row))}">` : "<span></span>"}
        <span class="t"><span class="dot ${esc(row.state)}"></span>${esc(title(row))}<small>${esc(title(row, other()))}</small></span>${flagOf(row)}</div>`).join("")).join("");
  }

  // ------------------------------------------------------------- the map
  let map = null, mapReady = false, popup = null;
  const EMPTY = { type: "FeatureCollection", features: [] };
  const drawn = new Map();       // dataset id -> its sources and layers on the map
  // The first view is the area itself; the buffer around it is context.
  const outlineBox = () => {
    const outlines = state?.area?.outlines || {};
    return (outlines.core && boxOf(outlines.core)) || (outlines.with_buffer ? boxOf(outlines.with_buffer) : null);
  };
  // The area's name in a sentence: its parts' names, without their codes ("Assen (GM0106)" -> "Assen").
  const areaName = () => (state?.area?.parts || []).map(part => part.name || String(part.label || "").replace(/\s*\([A-Z]{2}\d+\)$/, "")).filter(Boolean).join(" + ");
  // A shape, or a piece of one, lies inside the area (nb_inside 1) or in
  // the buffer around it (0). Inside is drawn in full colour, the buffer
  // faded, so the area stays the subject. No mark counts as inside.
  const INSIDE = ["==", ["coalesce", ["get", "nb_inside"], 1], 1];
  const faded = (inside, outside) => ["case", INSIDE, inside, outside];
  function boxOf(collection) {
    let west = 180, south = 90, east = -180, north = -90;
    const walk = c => { if (typeof c[0] === "number") { west = Math.min(west, c[0]); east = Math.max(east, c[0]); south = Math.min(south, c[1]); north = Math.max(north, c[1]); } else c.forEach(walk); };
    for (const feature of collection.features || []) if (feature.geometry) walk(feature.geometry.coordinates);
    return west <= east ? [[west, south], [east, north]] : null;
  }
  function startMap() {
    if (map || typeof maplibregl === "undefined") return;
    // A published dataset is one tile file; this teaches the map to read it.
    if (FILES && typeof pmtiles !== "undefined") maplibregl.addProtocol("pmtiles", new pmtiles.Protocol().tile);
    map = new maplibregl.Map({
      container: "map", attributionControl: { compact: true }, center: [6.56, 52.99], zoom: 10,
      style: { version: 8, sources: { base: { type: "raster", tiles: [state.basemap], tileSize: 256, attribution: state.basemap_attribution } },
               layers: [{ id: "paper", type: "background", paint: { "background-color": colour("--map") } },
                        // The street map is context: greyed, pale, and at night dimmed
                        // (raster-brightness-max brings its white down), so it does not glare.
                        { id: "base", type: "raster", source: "base", paint: { "raster-saturation": -0.75, "raster-opacity": number("--map-pale"), "raster-brightness-max": number("--map-bright") } }] } });
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    map.on("load", () => {
      // The study area: a soft mist over the buffer, a lighter field inside, a crisp outline.
      map.addSource("area-buffer", { type: "geojson", data: EMPTY });
      map.addSource("area-core", { type: "geojson", data: EMPTY });
      map.addSource("draft", { type: "geojson", data: EMPTY });
      map.addSource("removed", { type: "geojson", data: EMPTY });
      map.addLayer({ id: "mist", type: "fill", source: "area-buffer", paint: { "fill-color": colour("--mist"), "fill-opacity": 0.28 } });
      map.addLayer({ id: "mist-edge", type: "line", source: "area-buffer", paint: { "line-color": colour("--mist"), "line-width": 26, "line-blur": 24, "line-opacity": 0.55 } });
      map.addLayer({ id: "field", type: "fill", source: "area-core", paint: { "fill-color": colour("--map"), "fill-opacity": 0.45 } });
      map.addLayer({ id: "outline", type: "line", source: "area-core", paint: { "line-color": colour("--ink"), "line-width": 1.8 } });
      map.addLayer({ id: "draft-ring", type: "fill", source: "draft", filter: ["==", ["get", "part"], "buffer"], paint: { "fill-color": colour("--accent"), "fill-opacity": 0.16 } });
      map.addLayer({ id: "draft-line", type: "line", source: "draft", filter: ["==", ["get", "part"], "outline"], paint: { "line-color": colour("--accent"), "line-width": 2.2, "line-dasharray": [2, 1.5] } });
      map.addLayer({ id: "removed-area", type: "line", source: "removed", filter: ["!=", ["geometry-type"], "Point"], paint: { "line-color": colour("--bad"), "line-width": 1.4, "line-dasharray": [1, 1] } });
      map.addLayer({ id: "removed-point", type: "circle", source: "removed", filter: ["==", ["geometry-type"], "Point"], paint: { "circle-radius": 3.5, "circle-color": colour("--raised"), "circle-stroke-color": colour("--bad"), "circle-stroke-width": 1.6 } });
      // The row picked in the Rows table, drawn over everything else.
      map.addSource("picked", { type: "geojson", data: EMPTY });
      map.addLayer({ id: "picked-fill", type: "fill", source: "picked", filter: ["==", ["geometry-type"], "Polygon"], paint: { "fill-color": colour("--accent"), "fill-opacity": 0.25 } });
      map.addLayer({ id: "picked-line", type: "line", source: "picked", filter: ["!=", ["geometry-type"], "Point"], paint: { "line-color": colour("--accent"), "line-width": 3 } });
      map.addLayer({ id: "picked-point", type: "circle", source: "picked", filter: ["==", ["geometry-type"], "Point"], paint: { "circle-radius": 9, "circle-color": "rgba(0,0,0,0)", "circle-stroke-color": colour("--accent"), "circle-stroke-width": 3 } });
      mapReady = true;
      $("map").dataset.dimmed = map.getPaintProperty("base", "raster-brightness-max");   // a mark for tests
      drawArea(true);
      drawDatasets();
    });
    map.on("moveend", () => { fetchShapes(); rowsFollowMap(); });
    map.on("error", () => { /* a tile or picture that did not come: the map draws what it has */ });
  }
  function recolour() {
    if (!mapReady) return;
    map.setPaintProperty("paper", "background-color", colour("--map"));
    map.setPaintProperty("base", "raster-opacity", number("--map-pale"));
    map.setPaintProperty("base", "raster-brightness-max", number("--map-bright"));
    $("map").dataset.dimmed = map.getPaintProperty("base", "raster-brightness-max");
    map.setPaintProperty("mist", "fill-color", colour("--mist"));
    map.setPaintProperty("mist-edge", "line-color", colour("--mist"));
    map.setPaintProperty("field", "fill-color", colour("--map"));
    map.setPaintProperty("outline", "line-color", colour("--ink"));
    for (const id of ["removed-area"]) map.setPaintProperty(id, "line-color", colour("--bad"));
    map.setPaintProperty("picked-fill", "fill-color", colour("--accent"));
    map.setPaintProperty("picked-line", "line-color", colour("--accent"));
    map.setPaintProperty("picked-point", "circle-stroke-color", colour("--accent"));
    for (const [id] of drawn) removeDataset(id);
    drawDatasets();
  }
  function drawArea(fit) {
    if (!mapReady) return;
    const outlines = state?.area?.outlines || {};
    map.getSource("area-buffer").setData(outlines.with_buffer || EMPTY);
    map.getSource("area-core").setData(outlines.core || EMPTY);
    const box = outlineBox();
    if (fit && box) map.fitBounds(box, { padding: 30, duration: 0 });
  }
  function drawDraft() {
    if (!mapReady) return;
    map.getSource("draft").setData(preview?.shapes || EMPTY);
    if (preview?.shapes) { const box = boxOf(preview.shapes); if (box) map.fitBounds(box, { padding: 30, duration: 300 }); }
  }
  function onMap() { return [...new Set([sel, ...shown])].filter(id => id && rowOf(id)); }
  function removeDataset(id) {
    const kept = drawn.get(id); if (!kept) return;
    for (const layer of kept.layers) if (map.getLayer(layer)) map.removeLayer(layer);
    if (map.getSource(kept.source)) map.removeSource(kept.source);
    if (kept.raster && map.getSource(kept.raster)) map.removeSource(kept.raster);
    drawn.delete(id);
  }
  function drawDatasets() {
    if (!mapReady) return;
    const wanted = onMap();
    for (const id of [...drawn.keys()]) if (!wanted.includes(id)) removeDataset(id);
    for (const id of wanted) {
      if (drawn.has(id)) continue;
      const row = rowOf(id), paint = paintOf(row), source = `ds-${id}`;
      if (row.kind === "view") {
        // A map service is shown as a picture layer under the data (its tiles pass through naturebase's server).
        const layers = (details[id]?.layers) || [];
        if (!layers.length) { drawn.set(id, { source, layers: [] }); continue; }
        const tiles = layers[layers.length - 1].tiles;
        map.addSource(source, { type: "raster", tiles: [tiles.startsWith("/") ? location.origin + tiles : tiles], tileSize: 256 });
        map.addLayer({ id: `${source}-photo`, type: "raster", source }, "mist");
        drawn.set(id, { source, layers: [`${source}-photo`] });
        continue;
      }
      // The app sends the shapes in view as GeoJSON; published, the map
      // reads them from the dataset's tile file (its one layer is "data").
      const from = FILES ? { source, "source-layer": "data" } : { source };
      if (FILES) { if (!row.tiles) { drawn.set(id, { source, layers: [] }); continue; }
                   map.addSource(source, { type: "vector", url: "pmtiles://" + new URL(row.tiles, document.baseURI).href }); }
      else map.addSource(source, { type: "geojson", data: EMPTY });
      const layers = [`${source}-fill`, `${source}-edge`, `${source}-line`, `${source}-point`];
      // An analysis is the subject of its map: drawn more solid than a dataset.
      const fill = row.analysis ? 0.82 : row.group === "plans" ? 0.12 : 0.38;
      // Drawn under the area's outline, so the border stays a crisp line.
      map.addLayer({ id: layers[0], type: "fill", ...from, filter: ["==", ["geometry-type"], "Polygon"], paint: { "fill-color": paint, "fill-opacity": faded(fill, fill * 0.4) } }, "outline");
      map.addLayer({ id: layers[1], type: "line", ...from, filter: ["==", ["geometry-type"], "Polygon"], paint: { "line-color": paint, "line-width": faded(1, 0.5), "line-opacity": faded(1, 0.25) } }, "outline");
      map.addLayer({ id: layers[2], type: "line", ...from, filter: ["==", ["geometry-type"], "LineString"], paint: { "line-color": paint, "line-width": faded(2, 1.2), "line-opacity": faded(1, 0.4) } }, "outline");
      map.addLayer({ id: layers[3], type: "circle", ...from, filter: ["==", ["geometry-type"], "Point"], paint: { "circle-color": paint, "circle-radius": faded(4.2, 3), "circle-opacity": faded(1, 0.45), "circle-stroke-color": colour("--raised"), "circle-stroke-width": 1, "circle-stroke-opacity": faded(1, 0.4) } }, "outline");
      for (const layer of layers) {
        map.on("click", layer, event => showFeature(id, event));
        map.on("mouseenter", layer, () => { map.getCanvas().style.cursor = "pointer"; });
        map.on("mouseleave", layer, () => { map.getCanvas().style.cursor = ""; });
      }
      drawn.set(id, { source, layers });
    }
    fetchShapes();
    renderLegend();
  }
  let shapeAsk = 0, cutCount = 0;
  async function fetchShapes() {
    if (!mapReady || FILES) return;      // published: the map fetches its own tiles
    const asked = ++shapeAsk, bounds = map.getBounds();
    const box = [bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth()].map(v => v.toFixed(5)).join(",");
    let cut = false;
    for (const id of onMap()) {
      const row = rowOf(id);
      if (!row || !row.tables.length || ["raster", "view", "table", ""].includes(row.kind)) continue;
      try {
        const found = await ask("/shapes", { ...about(id), box });
        if (asked !== shapeAsk) return;
        if (map.getSource(`ds-${id}`)) map.getSource(`ds-${id}`).setData(found);
        cut = cut || found.cut;
      } catch (error) { /* the legend says what cannot be drawn */ }
    }
    cutCount = cut ? 5000 : 0;
    $("mapnote").hidden = !cut;
    $("mapnote").textContent = cut ? t("map_cut", { count: fmt(5000) }) : "";
  }
  function renderLegend() {
    const lines = [`<div><span class="sw ring"></span><span>${esc(t("legend_area"))}, ${esc(t("legend_buffer")).toLowerCase()}</span></div>`];
    if (state?.area?.outlines?.core && state.area.buffer_metres > 0)
      lines.push(`<div><span class="sw fade"></span><span>${esc(areaName() ? t("legend_faded", { area: areaName() }) : t("legend_faded_plain"))}</span></div>`);
    for (const id of onMap()) {
      const row = rowOf(id); let note = "";
      if (row.analysis && !hasResult(row)) note = t("hq_map_not_run");
      else if (!row.tables.length && !row.bytes && row.kind !== "view") note = t("map_not_loaded");
      else if (row.kind === "table") note = t("map_table");
      else if (row.kind === "raster") note = t("map_raster", { file: (row.explanation_en.match(/data\/\S+\.tif/) || ["data/clean/rasters"])[0] });
      else if (row.kind === "view") note = t("map_view");
      // A dataset coloured by kind: its swatch shows every kind's colour, and the kinds are named under it.
      const style = note ? null : styleOf(id);
      const swatch = style ? `linear-gradient(90deg, ${style.groups.map((group, i) => `${groupColour(style, group.id)} ${i * 100 / style.groups.length}% ${(i + 1) * 100 / style.groups.length}%`).join(", ")})` : markColour(row);
      // An analysis in the app: which profile's result is drawn.
      const which = row.analysis && !FILES && !note ? ` <span class="soft small">(${esc(t("hq_map_profile", { profile: details[id]?.profile_title || profile }))})</span>` : "";
      lines.push(`<div><span class="sw" style="background:${swatch}"></span><span>${esc(title(row))}${which}${note ? `<br><span class="soft small">${esc(note)}</span>` : ""}</span></div>`);
      if (style) lines.push(`<div class="kinds" data-kinds="${esc(id)}">${style.groups.map(group => `<span><i style="background:${groupColour(style, group.id)}"></i>${esc(groupWordOf(style, group.id))}</span>`).join("")}</div>`);
    }
    if (removedOf) lines.push(`<div><span class="sw" style="background:${colour("--bad")}"></span><span>${esc(t("legend_removed"))}: ${esc(title(rowOf(removedOf) || { id: removedOf }))}</span></div>`);
    $("legend").innerHTML = lines.join("");
  }
  function showFeature(id, event) {
    const feature = event.features && event.features[0]; if (!feature) return;
    const labels = Object.fromEntries((details[id]?.columns || []).map(c => [c.column_name, c[`label_${lang}`] || c.label_en || c.column_name]));
    const analysis = rowOf(id)?.analysis;
    // An analysis: the class and its reasons in words come first, the numbers behind them under it.
    const said = feature.properties || {};
    const why = analysis && said.class ? `<p class="why"><b>${esc(t("hq_class_" + said.class))}</b>: ${esc(said["reasons_" + lang] || said.reasons_en || "")}</p>` : "";
    const yesNo = value => (value === true || value === "true" ? t("hq_yes") : value === false || value === "false" ? t("hq_no") : String(value).slice(0, 200));
    const cells = Object.entries(said).filter(([k, v]) => v !== null && v !== "" && k !== "nb_inside" && k !== "mvt_id" && !(analysis && (k.startsWith("reasons_") || k === "class")))
      .map(([k, v]) => `<tr><td class="soft">${esc(labels[k] || k)}</td><td>${esc(analysis ? yesNo(v) : String(v).slice(0, 200))}</td></tr>`).join("");
    // The column that numbers a dataset's rows; an analysis numbers its green areas.
    const key = analysis ? "patch_id" : "feature_id";
    const fid = said[key];
    // The pop-up never grows taller than half the map, so MapLibre can
    // always place it above or below the click without cutting it off.
    const box = map.getContainer();
    box.style.setProperty("--popup-room", Math.max(140, Math.floor(box.clientHeight / 2) - 34) + "px");
    if (popup) popup.remove();
    popup = new maplibregl.Popup({ maxWidth: Math.max(220, Math.min(380, box.clientWidth - 40)) + "px" }).setLngLat(event.lngLat)
      .setHTML(`<div class="pophead"><b>${esc(title(rowOf(id)))}</b>${CAN.rows && fid !== undefined && fid !== null ? `<button type="button" data-feature-rows="${esc(fid)}" data-feature-of="${esc(id)}">${esc(t("popup_in_rows"))}</button>` : ""}</div>${why}<table>${cells}</table>`).addTo(map);
    // A feature that is on the Rows table's page: mark its row there too.
    if (fid !== undefined && rowsPage && rowsPage.id === id && rowsPage.columns) {
      const at = rowsPage.columns.indexOf(key);
      const found = at < 0 ? -1 : rowsPage.rows.findIndex(r => String(r[at]) === String(fid));
      if (found >= 0) { picked = found; paintRows(); showPicked(rowsPage.shapes[found], false); }
    }
  }
  async function toggleRemoved(id) {
    if (!mapReady) return;
    if (removedOf === id) { removedOf = null; map.getSource("removed").setData(EMPTY); }
    else {
      removedOf = id;
      let found = EMPTY;
      try { found = await ask("/removed", { id }); map.getSource("removed").setData(found); } catch (error) { removedOf = null; }
      // Show the study area and every removed feature together.
      const boxes = [outlineBox(), boxOf(found)].filter(Boolean);
      if (boxes.length) map.fitBounds([[Math.min(...boxes.map(b => b[0][0])), Math.min(...boxes.map(b => b[0][1]))],
                                       [Math.max(...boxes.map(b => b[1][0])), Math.max(...boxes.map(b => b[1][1]))]], { padding: 30, duration: 300 });
    }
    renderLegend(); renderCard();
  }

  // ------------------------------------------------------------ the card
  function renderCard() {
    if (!state?.collection) return;
    if (panel === "area") return renderArea();
    if (panel === "accounts") return renderAccounts();
    if (!hasArea && !sel) {
      $("card").innerHTML = `<h2>${esc(t("area_title"))}</h2><p class="soft">${esc(t("no_area"))}</p><button type="button" class="main" data-do="open-area">${esc(t("choose_area"))}</button>`;
      return;
    }
    const row = rowOf(sel);
    if (!row) { $("card").innerHTML = ""; return; }
    const detail = details[sel];
    if (row.analysis) return renderAnalysis(row, detail);
    // Published: no Rows, Read more or History, and Cleaning only when there are numbers.
    const tabs = ["about", "columns", "cleaning", "rows", "docs", "history"]
      .filter(key => CAN[key] !== false && (key !== "cleaning" || CAN.change || !detail || detail.audit));
    if (!tabs.includes(tab)) tab = "about";
    let body = `<p class="soft">${esc(t("loading"))}</p>`;
    if (detail) body = ({ about: aboutTab, columns: columnsTab, cleaning: cleaningTab, rows: rowsTab, docs: docsTab, history: historyTab })[tab](row, detail);
    $("card").innerHTML = `<h2>${esc(title(row))}</h2><p class="other">${esc(title(row, other()))}</p>
      <div class="tabs" role="tablist">${tabs.map(key => `<button type="button" role="tab" data-tab="${key}" aria-selected="${tab === key}">${esc(t(key))}</button>`).join("")}</div>${body}`;
  }
  const kindWord = kind => kind ? t("kind_" + kind) : "–";

  // ---------------------------------------------------- the analysis card
  // Every analysis has the same card: the question, the data used, the
  // choices made, the result, and what it can't tell you. Two tabs hold
  // them: Result and Choices (and, in the app, the Rows table).
  //
  // The answer comes from the server (website/analysis.py): the settings
  // are a list of groups, each a question ("What cuts a green area?") with
  // its settings; a setting has a label, what it means, the reason for its
  // value and one or more controls. In the app a control saves its change
  // at once; "Run again" then works the analysis out. Published, the same
  // list is shown locked, with the values the result was made with.
  const hasResult = row => (FILES ? row.tables.length > 0 : (row.profiles_with_result || []).includes(profile));
  const num = (value, places = 1) => (value === null || value === undefined ? "–" : Number(value).toLocaleString(lang === "nl" ? "nl-NL" : "en-GB", { maximumFractionDigits: places }));
  function renderAnalysis(row, d) {
    const tabs = ["about", "choices", ...(CAN.rows && hasResult(row) ? ["rows"] : [])];
    if (!tabs.includes(tab)) tab = "about";
    const names = { about: t("hq_tab_result"), choices: t("hq_tab_choices"), rows: t("rows") };
    let body = `<p class="soft">${esc(t("loading"))}</p>`;
    if (d && d.analysis) body = tab === "choices" ? choicesTab(row, d) : tab === "rows" ? rowsTab(row, d) : resultTab(row, d);
    else if (d && d.audit_problem) body = `<p class="badtext">${esc(d.audit_problem)}</p>`;
    $("card").innerHTML = `<h2>${esc(title(row))}</h2><p class="other">${esc(title(row, other()))}</p>
      <div class="tabs" role="tablist">${tabs.map(key => `<button type="button" role="tab" data-tab="${key}" aria-selected="${tab === key}">${esc(names[key])}</button>`).join("")}</div>${body}`;
  }
  // The profile picker and the run button: only in the app.
  function profileBar(d) {
    if (!CAN.change || d.locked) return "";
    const options = (d.profiles || []).map(one => `<option value="${esc(one.id)}" ${one.id === d.profile ? "selected" : ""}>${esc(one.title)}${one.has_result ? "" : ` (${esc(t("hq_profile_no_result"))})`}</option>`).join("");
    return `<div class="hq-bar"><label for="hq-profile">${esc(t("hq_profile"))}</label><select id="hq-profile">${options}</select>
      <button type="button" class="main" data-do="hq-run" ${d.problem ? "disabled" : ""}>${esc(d.run ? t("hq_run_again") : t("hq_run"))}</button></div>
      ${d.problem ? `<p class="badtext small" id="hq-problem">${esc(d.problem)}</p>` : ""}`;
  }
  function classTable(summary, previous) {
    const classes = ["high", "medium", "low"];
    const sum = values => classes.reduce((total, name) => total + (values?.[name] || 0), 0);
    const head = previous
      ? `<tr><th>${esc(t("hq_t_class"))}</th><th class="num">${esc(t("hq_before"))} (ha)</th><th class="num">${esc(t("hq_after"))} (ha)</th><th class="num">${esc(t("hq_before"))}</th><th class="num">${esc(t("hq_after"))}</th></tr>`
      : `<tr><th>${esc(t("hq_t_class"))}</th><th class="num">${esc(t("hq_t_ha"))}</th><th class="num">${esc(t("hq_t_patches"))}</th></tr>`;
    const line = (label, ha, patches, before) => previous
      ? `<tr><td>${label}</td><td class="num">${num(before.ha)}</td><td class="num">${num(ha)}</td><td class="num">${fmt(before.patches)}</td><td class="num">${fmt(patches)}</td></tr>`
      : `<tr><td>${label}</td><td class="num">${num(ha)}</td><td class="num">${fmt(patches)}</td></tr>`;
    return `<table class="hq-classes"><thead>${head}</thead><tbody>
      ${classes.map(name => line(`<i class="sw" style="background:${colour("--q-" + name)}"></i>${esc(t("hq_class_" + name))}`, summary.hectares[name], summary.patches[name],
                                 { ha: previous?.hectares?.[name], patches: previous?.patches?.[name] })).join("")}
      ${line(`<b>${esc(t("hq_total"))}</b>`, sum(summary.hectares), summary.patches_total, { ha: previous ? sum(previous.hectares) : null, patches: previous?.patches_total })}</tbody></table>`;
  }
  function resultTab(row, d) {
    const run = d.run, summary = run?.summary;
    const area = summary?.area_name || areaName();
    let result = `<p class="soft">${esc(t("hq_not_run"))}</p>`;
    if (run) {
      result = `<p class="small soft" style="margin:0 0 4px">${esc(summary.inside_area && area ? t("hq_result_inside", { area }) : t("hq_result_all"))}</p>
        ${classTable(summary, null)}
        <p class="soft small">${esc(t("hq_patches_note"))} ${esc(t("hq_near_water", { percent: num(summary.near_water_pct, 0) }))}</p>
        ${(summary.other || []).length || (summary.ungrouped || []).length ? `<details class="hq-change" id="hq-other"><summary>${esc(t("hq_other_title"))}</summary><ul class="hq-list small">
          ${(summary.other || []).map(one => `<li>${esc(t("hq_layer_" + one.layer))}: ${esc([one.first, one.second].filter(Boolean).join(" / ") || "–")} (${fmt(one.count)})</li>`).join("")}
          ${(summary.ungrouped || []).map(one => `<li>${esc(t("hq_other_green"))}: ${esc(one.word || "–")} (${fmt(one.count)})</li>`).join("")}</ul></details>` : ""}
        <p class="soft small" id="hq-made">${esc(t("hq_made", { date: day(run.run_at), profile: d.profile_title, seconds: num(run.seconds, 0), mark: run.settings_mark }))}</p>`;
      // What the run before this one gave: only in the app, where runs are made.
      if (run.previous?.hectares && !d.locked)
        result += `<details class="hq-change" ${jobJustRan ? "open" : ""}><summary>${esc(t("hq_changed_title"))}</summary>${classTable(summary, run.previous)}</details>`;
    }
    const download = CAN.download && row.download ? `<a class="button main" href="${esc(row.download.file)}" download>${esc(t("download_one"))} (${bytes(row.download.bytes)})</a>` : "";
    return `${profileBar(d)}
      ${d.stale ? `<div class="notice" id="hq-stale">${esc(t("hq_stale"))}</div>` : ""}
      <h3 style="margin-top:8px">${esc(t("hq_h_question"))}</h3><p class="hq-question">${esc(d.question)}</p><p class="soft">${esc(d.about)}</p>
      <h3>${esc(t("hq_h_result"))}</h3>${result}
      <h3>${esc(t("hq_h_data"))}</h3><ul class="hq-list">${d.data.map(one => `<li>${esc(one.title)} <span class="soft small">(<code>${esc(one.id)}</code>${one.count ? `; ${esc(t("hq_data_line", { count: fmt(one.count), date: one.cleaned ? day(one.cleaned).slice(0, 10) : "–" }))}` : `; ${esc(t("hq_data_line_now"))}`})</span></li>`).join("")}
        <li>${esc(t("hq_data_area"))} <span class="soft small">(${esc(t("hq_data_area_line", { area: area || "–" }))})</span></li></ul>
      <h3>${esc(t("hq_h_choices"))}</h3><ul class="hq-list" id="hq-rule">${d.rule.map(line => `<li>${esc(line)}</li>`).join("")}</ul>
      <p class="soft small">${esc(t("hq_choices_pointer"))}</p>
      <h3>${esc(t("hq_h_limits"))}</h3><ul class="hq-list" id="hq-limits">${d.limits.map(line => `<li>${esc(line)}</li>`).join("")}</ul>
      <div class="acts">${download}<button type="button" data-do="pin">${esc(shown.has(row.id) ? t("take_off_map") : t("show_on_map"))}</button></div>`;
  }
  // One value of a setting as a control: a switch for yes or no, a short
  // list for a pick, a number field with its unit, ticks for several.
  function control(entry, one, locked) {
    const mark = `data-hq-setting="${esc(entry.id)}" data-hq-key="${esc(one.key)}"`, off = locked ? "disabled" : "";
    const named = one.label ? `<span class="hq-name">${esc(one.label)}</span>` : "";
    if (one.kind === "switch")
      return `<label class="hq-switch">${named}<input type="checkbox" role="switch" ${mark} ${one.value ? "checked" : ""} ${off} aria-label="${esc(one.label || entry.label)}"><span>${esc(one.value ? t("hq_yes") : t("hq_no"))}</span></label>`;
    if (one.kind === "pick")
      return `<label class="hq-pick">${named}<select ${mark} ${off} aria-label="${esc(one.label || entry.label)}">${one.choices.map(c => `<option value="${esc(c.value)}" ${c.value === one.value ? "selected" : ""}>${esc(c.label)}</option>`).join("")}</select></label>`;
    if (one.kind === "ticks")
      return `<div class="hq-ticks">${one.choices.map(c => `<label><input type="checkbox" ${mark} data-hq-tick="${esc(c.value)}" ${one.value.includes(c.value) ? "checked" : ""} ${off}><span>${esc(c.label)}</span></label>`).join("")}</div>`;
    const unit = one.unit ? t("hq_unit_" + one.unit) : "";
    return `<label class="hq-number">${named}<input type="number" ${mark} value="${esc(one.value)}" min="${one.low}" ${one.high !== null && one.high !== undefined ? `max="${one.high}"` : ""} step="${one.whole ? 1 : "any"}" ${off} aria-label="${esc(one.label || entry.label)}"><span>${esc(unit)}</span></label>`;
  }
  function entryBox(entry, locked) {
    const changed = entry.fields.some(one => one.changed);
    // A cut: the width only shows with "cuts when wider than"; whether it
    // disturbs the core only matters when a piece can be left uncut.
    const rule = entry.fields.find(one => one.key === "rule")?.value;
    const fields = entry.fields.filter(one => !(one.key === "wider_than_m" && rule !== "wider_than") && !(one.key === "disturbs_core" && rule === "always"));
    return `<div class="hq-entry ${changed ? "changed" : ""}" data-hq-entry="${esc(entry.id)}">
      <div class="hq-head"><b>${esc(entry.label)}</b>${changed ? `<span class="flag warn">${esc(t("hq_changed_mark"))}</span>` : ""}</div>
      ${entry.about ? `<p class="soft small">${esc(entry.about)}</p>` : ""}
      <div class="hq-controls">${fields.map(one => control(entry, one, locked)).join("")}</div>
      ${entry.reason ? `<p class="small hq-reason"><span class="soft">${esc(t("hq_reason"))}</span> ${esc(entry.reason)}</p>` : ""}
      ${changed && !locked ? `<button type="button" class="quiet small" data-hq-back="${esc(entry.id)}">↺ ${esc(t("hq_back"))}</button>` : ""}</div>`;
  }
  function choicesTab(row, d) {
    const locked = d.locked || !CAN.change;
    const groups = d.groups.map(group => {
      const open = openGroup === group.id;
      let inside = "";
      if (open) {
        inside = (group.about ? `<p class="soft small hq-about">${esc(group.about)}</p>` : "") + group.entries.map(entry => entryBox(entry, locked)).join("");
        if (group.id === "class") inside = `<div class="box"><b>${esc(t("hq_rule_title"))}</b><ul class="hq-list">${d.rule.map(line => `<li>${esc(line)}</li>`).join("")}</ul></div>` + inside;
        // Which words of the base map are which kind: shown, and changed in the file.
        if (group.id === "cuts") inside += `<details class="hq-kinds"><summary>${esc(t("hq_kinds_title"))}</summary><p class="soft small">${esc(t("hq_kinds_hint"))}</p>
          <table><tbody>${d.kinds.map(kind => `<tr><td>${esc(kind.title)}<br><span class="soft small">${esc(t("hq_layer_" + kind.layer))}</span></td><td class="small">${kind.ways.length ? kind.ways.map(way => esc(way)).join("<br>") : esc(t("hq_kinds_other"))}</td></tr>`).join("")}</tbody></table></details>`;
        if (group.id === "green") inside += `<details class="hq-kinds"><summary>${esc(t("hq_kinds_title"))}</summary><table><tbody>${d.vegetation.map(one => `<tr><td>${esc(one.title)}</td><td class="small">${esc(one.words.join(", ") || "–")}</td></tr>`).join("")}</tbody></table></details>`;
      }
      const changed = group.entries.some(entry => entry.fields.some(one => one.changed));
      return `<section class="hq-group ${open ? "open" : ""}" data-hq-group-box="${esc(group.id)}">
        <button type="button" class="hq-q" data-hq-group="${esc(group.id)}" aria-expanded="${open}"><span><b>${esc(group.question)}</b>${changed ? ` <span class="flag warn">${esc(t("hq_changed_mark"))}</span>` : ""}<br><span class="soft small">${esc(group.summary)}</span></span><span class="hq-arrow" aria-hidden="true">${open ? "▾" : "▸"}</span></button>
        ${open ? `<div class="hq-inside">${inside}</div>` : ""}</section>`;
    }).join("");
    const saving = locked ? "" : `<div class="box hq-save"><b>${esc(t("hq_save_as"))}</b><p class="soft small" style="margin:2px 0 6px">${esc(t("hq_save_hint"))}</p>
        <div class="pair"><input type="text" id="hq-save-name" autocomplete="off" maxlength="60" placeholder="${esc(t("hq_save_name"))}" aria-label="${esc(t("hq_save_as"))}"><button type="button" data-do="hq-save">${esc(t("hq_save"))}</button></div>
        <p class="small badtext" id="hq-save-err"></p>
        ${d.profile === "general" && d.changed ? `<p class="small soft" style="margin:8px 0 4px">${esc(t("hq_changed_count", { count: d.changed }))}</p><button type="button" data-do="hq-reset">${esc(t("hq_reset_general"))}</button>` : ""}</div>`;
    return `${profileBar(d)}
      ${d.stale ? `<div class="notice" id="hq-stale">${esc(t("hq_stale"))}</div>` : ""}
      <p class="soft small" id="hq-intro">${esc(locked ? t("hq_locked") : t("hq_choices_intro", { file: d.file || "" }))}</p>
      <p class="small badtext" id="hq-err"></p>
      <div class="hq-groups">${groups}</div>${saving}`;
  }
  // A control was changed: save it, and show the card the server sends back.
  let jobJustRan = false;
  async function analysisSend(path, values) {
    const answer = await send("/analysis" + path, { id: sel, profile, ...values });
    if (answer.stamp) lastStamp = answer.stamp;      // our own change: not "changed elsewhere"
    if (answer.profile && answer.profile !== profile) setProfile(answer.profile);
    if (answer.card) { details[sel] = answer.card; details[sel].language = lang; }
    jobJustRan = false;
    const top = $("card").scrollTop;
    renderCard(); $("card").scrollTop = top;
    renderLegend();
    return answer;
  }
  function setProfile(name) {
    profile = name;
    try { localStorage.setItem("nb-profile", name); } catch (e) { /* no storage */ }
  }
  async function changeSetting(el) {
    const d = el.dataset, detail = details[sel];
    const entry = detail?.groups?.flatMap(group => group.entries).find(one => one.id === d.hqSetting);
    const one = entry?.fields.find(field => field.key === d.hqKey);
    if (!one) return;
    let value;
    if (one.kind === "switch") value = el.checked;
    else if (one.kind === "ticks") value = one.choices.map(c => c.value).filter(v => (v === d.hqTick ? el.checked : one.value.includes(v)));
    else if (one.kind === "number") { value = Number(el.value); if (el.value === "" || !Number.isFinite(value)) { el.value = one.value; return; } }
    else value = el.value;
    try {
      await analysisSend("/setting", { setting: entry.id, key: one.key, value });
      // Keep the keyboard where it was.
      const again = document.querySelector(`[data-hq-setting="${CSS.escape(entry.id)}"][data-hq-key="${CSS.escape(one.key)}"]${d.hqTick ? `[data-hq-tick="${CSS.escape(d.hqTick)}"]` : ""}`);
      if (again) again.focus();
    } catch (error) { renderCard(); if ($("hq-err")) $("hq-err").textContent = error.message; }
  }
  async function backToStart(id) {
    const entry = details[sel]?.groups?.flatMap(group => group.entries).find(one => one.id === id);
    if (!entry) return;
    try { for (const one of entry.fields.filter(field => field.changed)) await analysisSend("/setting", { setting: id, key: one.key, value: one.start }); }
    catch (error) { renderCard(); if ($("hq-err")) $("hq-err").textContent = error.message; }
  }
  async function chooseProfile(name) {
    setProfile(name); jobJustRan = false;
    delete details[sel]; rowsPage = null;
    renderCard();
    if (mapReady) { removeDataset(sel); drawDatasets(); }
    await loadDetail(sel);
    renderLegend();
  }

  function aboutTab(row, d) {
    const notices = [];
    if (row.needs_account) notices.push(`<div class="notice">${esc(t("needs_account", { name: "GBIF" }))}<br><button type="button" data-do="open-accounts">${esc(t("open_accounts"))}</button></div>`);
    if (row.needs_area_update) notices.push(`<div class="notice">${esc(t("needs_area"))}</div>`);
    if (row.new_version) notices.push(`<div class="notice info">${esc(t("new_version"))}</div>`);
    const description = d[`description_${lang}`] || d[`description_${other()}`];
    const where = d.url ? esc(d.url) + (d.layer ? ` <span class="soft">(${esc(d.layer)})</span>` : "") : "–";
    const facts = [
      [t("source"), esc(d.owner || "–")], [t("licence"), esc(d.licence || "–")],
      ...(d.contact ? [[t("contact"), esc(d.contact)]] : []),
      [t("scope"), esc(row.scope === "national" || !row.scope ? t("national") : row.scope.replace(/;/g, ", "))],
      [t("shapes"), esc(kindWord(row.kind))],
      [t("features"), row.count === null ? "–" : (row.count_kind === "estimated" ? esc(t("count_estimated", { count: fmt(row.count) }))
        : row.count_inside !== null && row.count_inside !== undefined && row.count_inside !== row.count && areaName()
          ? esc(t("count_inside", { inside: fmt(row.count_inside), area: areaName(), count: fmt(row.count) })) : fmt(row.count))],
      ...(row.bytes ? [[t("size"), bytes(row.bytes)]] : []),
      [t("updated"), esc(day(row.date))],
      ...(d.update_frequency ? [[t("update_frequency"), esc(d.update_frequency)]] : []),
      [t("address"), where],
      ...(d.info_link ? [[t("info_link"), `<a href="${esc(d.info_link)}" target="_blank" rel="noopener">${esc(d.info_link)}</a>`]] : []),
      ...(d[`keywords_${lang}`] ? [[t("keywords"), esc(d[`keywords_${lang}`])]] : [])];
    const canUpdate = CAN.change && ["harvested", "failed", "will_harvest", "supply_yourself"].includes(row.state);
    const state = CAN.change ? `<div class="state"><span class="dot ${esc(row.state)}" style="margin-top:6px"></span><div><b>${esc(stateWord(row.state))}</b><br><span class="soft">${esc(row["explanation_" + lang] || "")}</span></div></div>` : "";
    const download = CAN.download && row.download ? `<a class="button main" href="${esc(row.download.file)}" download>${esc(t("download_one"))} (${bytes(row.download.bytes)})</a>` : "";
    return `${notices.join("")}
      ${state}
      ${description ? `<p>${esc(description)}</p>` : ""}
      <dl class="facts">${facts.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join("")}</dl>
      <div class="acts">${canUpdate ? `<button type="button" class="main" data-do="update-one">${esc(t("update_one"))}</button><button type="button" data-do="check-one">${esc(t("check_one"))}</button>` : ""}
        ${CAN.change && row.state === "harvested" ? `<button type="button" data-do="clean-one">${esc(t("clean_one"))}</button>` : ""}
        ${download}<button type="button" data-do="pin">${esc(shown.has(row.id) ? t("take_off_map") : t("show_on_map"))}</button></div>
      ${CAN.change && row.shareable ? `<label class="check"><input type="checkbox" data-relevant="${esc(row.id)}" ${row.relevant ? "checked" : ""}><span><b style="font-weight:500">${esc(t("relevant"))}</b><br><span class="soft small">${esc(t("relevant_hint"))}</span></span></label>` : ""}`;
  }
  function columnsTab(row, d) {
    if (!d.columns || !d.columns.length) return `<p class="soft">${esc(t("columns_none"))}</p>`;
    const first = lang, second = other();
    return `<div class="scroll"><table><thead><tr><th>${esc(t("col_column"))}</th><th>${esc(t("col_" + first))}</th><th>${esc(t("col_" + second))}</th><th>${esc(t("col_source"))}</th></tr></thead><tbody>
      ${d.columns.map(c => `<tr><td><code>${esc(c.column_name)}</code></td><td>${esc(c["label_" + first] || "–")}</td><td class="soft">${esc(c["label_" + second] || "–")}</td><td class="soft">${esc(c.original_name || "")}</td></tr>`).join("")}</tbody></table></div>`;
  }
  function cleaningTab(row, d) {
    const a = d.audit;
    if (!a) return `<p class="soft">${esc(d.audit_problem || t("audit_none"))}</p>`;
    const removed = a.reasons.filter(r => r.action === "removed"), changed = a.reasons.filter(r => r.action !== "removed");
    const pct = v => a.raw ? (v / a.raw * 100).toFixed(3) : 0;
    const label = r => capital(r["label_" + lang] || r.label);
    let text = `<div class="eq"><span>${esc(t("raw"))}</span><b class="num">${fmt(a.raw)}</b><span>${esc(t("clean"))}</span><b class="num">${fmt(a.clean)}</b><span>${esc(t("removed"))}</span><b class="num">${fmt(a.removed)}</b></div>
      <div class="split" aria-hidden="true"><i style="width:${pct(a.clean)}%;background:${colour("--ok")}"></i>${removed.map((r, i) => `<i style="width:${pct(r.count)}%;background:${colour("--bad")};opacity:${Math.max(0.35, 1 - i * 0.25)}"></i>`).join("")}</div>`;
    text += !a.logged ? `<p class="soft">${esc(t("not_logged"))}</p>` : a.adds_up ? `<p class="good">${esc(t("adds_up", { raw: fmt(a.raw), clean: fmt(a.clean), removed: fmt(a.removed) }))}</p>` : `<p class="badtext">${esc(t("not_add_up"))}</p>`;
    text += `<h3>${esc(t("removed"))}</h3>` + (removed.length ? `<table><tbody>${removed.map(r => `<tr><td>${esc(label(r))}</td><td class="num">${fmt(r.count)}</td></tr>`).join("")}</tbody></table>
      ${CAN.removed ? `<div class="acts"><button type="button" data-do="removed">${esc(removedOf === row.id ? t("hide_removed") : t("show_removed"))}</button></div>` : ""}` : `<p class="soft">${esc(t("removed_none"))}</p>`);
    if (changed.length) text += `<h3>${esc(t("changed"))}</h3><table><tbody>${changed.map(r => `<tr><td>${esc(label(r))}</td><td class="num">${fmt(r.count)}</td></tr>`).join("")}</tbody></table>`;
    if (a.sightings) text += `<p class="soft small">${esc(t("sightings_note", { count: fmt(a.sightings.count), more: fmt(a.sightings.more_than_clean) }))}</p>`;
    return text;
  }
  // The Rows table: the chosen dataset's clean table, a page of 100 rows at
  // a time (/rows). The database searches, sorts and keeps only what is in
  // the map's view; the page never holds more than one page. The same
  // table shows in the card and, opened wide, in place of the map.
  function rowsTab(row, d, wide = false) {
    rowsFor(row.id);
    if (!rowsPage && !rowsLoading) loadRows();
    const q = rowsQuery;
    return `<div class="rows-tools">
        <input type="search" class="rows-q" value="${esc(q.search)}" placeholder="${esc(t("rows_search"))}" aria-label="${esc(t("rows_search"))}">
        <label><input type="checkbox" data-rows-view ${q.inView ? "checked" : ""}><span>${esc(t("rows_in_view"))}</span></label>
        <button type="button" data-do="${wide ? "rows-narrow" : "rows-wide"}">${esc(wide ? t("rows_back") : t("rows_wide"))}</button>
      </div><div class="rows-body">${rowsBody()}</div>`;
  }
  function rowsBody() {
    const p = rowsPage, q = rowsQuery;
    if (!p || p.id !== q.id) return `<p class="soft">${esc(t("loading"))}</p>`;
    if (p.problem) return `<p class="badtext">${esc(p.problem)}</p>`;
    if (!p.columns.length) return `<p class="soft">${esc(t("rows_none"))}</p>`;
    const labels = Object.fromEntries((details[p.id]?.columns || []).map(c => [c.column_name, c["label_" + lang] || c.label_en || c.column_name]));
    const to = p.offset + p.rows.length;
    const nav = `<div class="rows-nav"><span class="soft small">${esc(p.total ? t("rows_range", { from: fmt(p.offset + 1), to: fmt(to), total: fmt(p.total) }) : t("rows_found_none"))}</span><span class="grow"></span>
      <button type="button" data-do="rows-prev" ${p.offset <= 0 ? "disabled" : ""}>‹ ${esc(t("rows_previous"))}</button><button type="button" data-do="rows-next" ${to >= p.total ? "disabled" : ""}>${esc(t("rows_next"))} ›</button></div>`;
    const note = q.feature !== ""
      ? `<div class="notice info small">${esc(t("rows_one_feature"))} <button type="button" data-do="rows-all">${esc(t("rows_show_all"))}</button></div>`
      : `<p class="soft small">${esc(p.has_shape ? t("rows_hint") : t("rows_no_shapes"))}</p>`;
    const head = p.columns.map(n => {
      const sorted = q.sort === n ? (q.desc ? " ↓" : " ↑") : "";
      const label = labels[n] || n;
      return `<th><button type="button" class="sort" data-sort="${esc(n)}"${sorted ? ` aria-sort="${q.desc ? "descending" : "ascending"}"` : ""}>${esc(label)}${sorted}${label !== n ? `<small>${esc(n)}</small>` : ""}</button></th>`;
    }).join("");
    const cell = v => { const text = v === null || v === undefined ? "" : String(v); return `<td${text.length > 28 ? ` title="${esc(text.slice(0, 2000))}"` : ""}>${esc(text.slice(0, 200))}</td>`; };
    const body = p.rows.map((r, i) => `<tr${i === picked ? ' class="picked"' : ""}${p.has_shape && p.shapes[i] ? ` data-pick="${i}"` : ""}>${r.map(cell).join("")}</tr>`).join("");
    return note + nav + `<div class="rows-scroll"><table class="rows"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>` + (p.rows.length > 20 ? nav : "");
  }
  let rowsQuery = { id: null, offset: 0, search: "", sort: "", desc: false, inView: false, feature: "" };
  let rowsPage = null;        // the last /rows answer, for rowsQuery.id
  let rowsAsked = 0, rowsLoading = false, rowsTimer = null;
  let picked = null;          // the row (on this page) shown on the map
  let rowsKeepUntil = 0;      // a move made by picking a row does not reload the rows
  // A new dataset starts on its first page, unsearched; "only in the map view" stays.
  function rowsFor(id) {
    if (rowsQuery.id === id) return;
    rowsQuery = { id, offset: 0, search: "", sort: "", desc: false, inView: rowsQuery.inView, feature: "" };
    rowsPage = null; picked = null; showPicked(null);
  }
  const rowsShowing = () => view === "rows" || (view === "map" && !panel && tab === "rows");
  const rowsHost = () => (view === "rows" ? $("tbl") : $("card"));
  function paintRows() { const body = rowsHost().querySelector(".rows-body"); if (body) body.innerHTML = rowsBody(); }
  async function loadRows() {
    const q = rowsQuery; if (!q.id) return;
    const asked = ++rowsAsked; rowsLoading = true;
    const values = { ...about(q.id), offset: q.offset };
    if (q.search) values.search = q.search;
    if (q.sort) { values.sort = q.sort; if (q.desc) values.desc = 1; }
    if (q.feature !== "") values.feature = q.feature;
    else if (q.inView && mapReady) { const b = map.getBounds(); values.box = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()].map(v => v.toFixed(5)).join(","); }
    let answer;
    try { answer = await ask("/rows", values); } catch (error) { answer = { problem: error.message }; }
    if (asked !== rowsAsked) return;
    rowsLoading = false;
    rowsPage = { ...answer, id: q.id };
    picked = null;
    if (q.feature !== "" && answer.rows && answer.rows.length === 1 && answer.shapes?.[0]) { picked = 0; showPicked(answer.shapes[0], false); }
    paintRows();
    const scroller = rowsHost().querySelector(".rows-scroll"); if (scroller) scroller.scrollTop = 0;
  }
  function rowsFollowMap() {
    if (Date.now() < rowsKeepUntil || !rowsQuery.inView || rowsQuery.feature !== "" || !rowsShowing()) return;
    rowsQuery.offset = 0; loadRows();
  }
  // A row on the map: drawn over everything, and the map goes to it.
  function showPicked(shape, go = true) {
    if (!mapReady) return;
    map.getSource("picked").setData(shape ? { type: "FeatureCollection", features: [{ type: "Feature", geometry: shape, properties: {} }] } : EMPTY);
    if (!shape || !go) return;
    const box = boxOf({ features: [{ geometry: shape }] }); if (!box) return;
    rowsKeepUntil = Date.now() + 2500;
    setTimeout(() => {
      map.resize();
      if (box[0][0] === box[1][0] && box[0][1] === box[1][1]) map.flyTo({ center: box[0], zoom: Math.max(map.getZoom(), 16) });
      else map.fitBounds(box, { padding: 60, maxZoom: 17 });
    }, 0);
  }
  function pickRow(index) {
    const shape = rowsPage?.shapes?.[index]; if (!shape) return;
    picked = index;
    if (view === "rows") { view = "map"; tab = "rows"; renderAll(); } else paintRows();
    showPicked(shape);
  }
  function renderWideRows() {
    const row = rowOf(sel);
    if (!row) { $("tbl").innerHTML = ""; return; }
    $("tbl").innerHTML = `<h2 class="wide">${esc(title(row))}</h2><p class="soft other">${esc(title(row, other()))}</p>${rowsTab(row, details[sel] || {}, true)}`;
  }
  // A small reader for the README files the harvester writes: headings,
  // lists, tables, code and links. Everything is escaped first.
  function markdown(text) {
    const inline = s => esc(s).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>")
      .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    const out = []; let list = false, table = false;
    const close = () => { if (list) out.push("</ul>"); if (table) out.push("</tbody></table></div>"); list = table = false; };
    for (const raw of String(text || "").split("\n")) {
      const line = raw.trimEnd();
      if (/^#{1,6} /.test(line)) { close(); out.push(`<h4>${inline(line.replace(/^#+ /, ""))}</h4>`); }
      else if (/^\s*[-*] /.test(line)) { if (!list) { close(); out.push("<ul>"); list = true; } out.push(`<li>${inline(line.replace(/^\s*[-*] /, ""))}</li>`); }
      else if (/^\|/.test(line)) {
        if (/^\|[\s|:-]+\|$/.test(line)) continue;
        const cells = line.replace(/^\||\|$/g, "").split("|").map(c => c.trim());
        if (!table) { close(); out.push(`<div class="scroll"><table><thead><tr>${cells.map(c => `<th>${inline(c)}</th>`).join("")}</tr></thead><tbody>`); table = true; }
        else out.push(`<tr>${cells.map(c => `<td>${inline(c)}</td>`).join("")}</tr>`);
      }
      else if (!line.trim()) close();
      else { close(); out.push(`<p>${inline(line)}</p>`); }
    }
    close();
    return `<div class="md">${out.join("")}</div>`;
  }
  function docsTab(row, d) {
    const description = d[`description_${lang}`], otherDescription = d[`description_${other()}`];
    const files = (d.files || []).filter(name => !["README.md", "LEESMIJ.md", "notes.md"].includes(name));
    return `${description || otherDescription ? `<h3 style="margin-top:0">${esc(t("description"))}</h3><p>${esc(description || otherDescription)}</p>` : ""}
      ${d.catalogue_notes ? `<p class="soft">${esc(d.catalogue_notes)}</p>` : ""}
      <h3>${esc(t("readme"))}</h3>${d["readme_" + lang] ? markdown(d["readme_" + lang]) : `<p class="soft">${esc(t("history_none"))}</p>`}
      ${d["readme_" + other()] ? `<details><summary>${esc(t("readme_other"))}</summary>${markdown(d["readme_" + other()])}</details>` : ""}
      <h3>${esc(t("files"))}</h3>${files.length ? `<ul>${files.map(name => `<li><a href="/api/harvest/file?id=${encodeURIComponent(row.id)}&name=${encodeURIComponent(name)}" target="_blank" rel="noopener">${esc(name)}</a></li>`).join("")}</ul>` : `<p class="soft">${esc(t("files_none"))}</p>`}
      <h3>${esc(t("notes"))}</h3><textarea id="notes">${esc(d.notes)}</textarea><p class="soft small">${esc(t("notes_hint", { id: row.id }))} <span id="notesaved"></span></p>`;
  }
  function historyTab(row, d) {
    if (!d.history || !d.history.length) return `<p class="soft">${esc(t("history_none"))}</p>`;
    return `<div class="scroll"><table><thead><tr><th>${esc(t("h_when"))}</th><th>${esc(t("h_stage"))}</th><th>${esc(t("h_status"))}</th><th class="num">${esc(t("h_count"))}</th></tr></thead><tbody>
      ${d.history.map(h => `<tr><td>${esc(day(h.when))}</td><td>${esc(h.stage)}</td><td>${esc(h.status)}${h.message ? `<br><span class="soft small">${esc(h.message)}</span>` : ""}</td><td class="num">${fmt(h.count)}</td></tr>`).join("")}</tbody></table></div>`;
  }

  // ------------------------------------------------------- the area panel
  function renderArea() {
    const now = state.area || {};
    const p = preview;
    const kindWordOf = kind => t("kind_" + kind);
    const lists = p && p.change !== "same" && p.change !== "first" ? [["refetch_n", p.refetch], ["reclean_n", p.reclean], ["not_for_area_n", p.now_not_for_area], ["for_area_n", p.now_for_area]].filter(([, ids]) => ids.length) : [];
    const changeText = p ? t("change_" + p.change) : "";
    $("card").innerHTML = `<h2>${esc(t("area_title"))}</h2><p class="soft">${esc(t("area_hint"))}</p>
      <h3>${esc(t("parts"))}</h3>
      <div class="parts">${draft.parts.map((part, i) => `<span class="chip">${esc(part.name || part.label || part.path)} <span class="soft small">${esc(part.code || "")}</span><button type="button" data-remove-part="${i}" aria-label="${esc(t("remove"))}">✕</button></span>`).join("") || `<span class="soft">${esc(t("area_needs_part"))}</span>`}</div>
      <label for="placeq" class="small soft">${esc(t("add_place"))}</label>
      <input type="text" id="placeq" autocomplete="off" placeholder="${esc(t("place_placeholder"))}">
      <div id="suggest"></div>
      <h3><label for="buf">${esc(t("buffer"))}</label></h3>
      <div class="bufrow"><input type="range" id="buf" min="0" max="10000" step="250" value="${draft.buffer}"><input type="number" id="bufnum" min="0" max="100000" step="50" value="${draft.buffer}" aria-label="${esc(t("buffer"))} (m)"></div>
      <p class="soft small" id="areasize">${p ? esc(t("size_area", { km2: fmt(p.area_km2), with_buffer: fmt(p.area_with_buffer_km2) })) : (now.area_km2 ? esc(t("size_area", { km2: fmt(Math.round(now.area_km2)), with_buffer: fmt(Math.round(now.area_with_buffer_km2)) })) : "")}</p>
      <div class="box"><b>${esc(t("what_changes"))}</b><p style="margin:4px 0">${esc(changeText || t("previewing"))}</p>
        ${lists.map(([key, ids]) => `<details><summary>${esc(t(key))}: ${ids.length}</summary><ul class="small">${ids.map(id => `<li>${esc(title(rowOf(id) || { id }))}</li>`).join("")}</ul></details>`).join("")}</div>
      <div class="acts"><button type="button" class="main" data-do="use-area">${esc(t("use_area"))}</button><button type="button" data-do="cancel-area">${esc(t("cancel"))}</button></div>
      <p class="small badtext" id="areaerr"></p>`;
    renderSuggestions();
  }
  function renderSuggestions() {
    const box = $("suggest"); if (!box) return;
    box.innerHTML = suggestions === "searching" ? `<p class="soft small">${esc(t("searching"))}</p>`
      : suggestions === "none" ? `<p class="soft small">${esc(t("nothing_found"))}</p>`
      : suggestions.length ? `<ul class="sugg">${suggestions.map((s, i) => `<li><button type="button" data-add-part="${i}"><span>${esc(s.name)}</span><span class="soft small">${esc(t("kind_" + s.kind))} ${esc(s.code)}</span></button></li>`).join("")}</ul>` : "";
  }
  let findTimer = null, previewTimer = null;
  function findPlaces(text) {
    clearTimeout(findTimer);
    if (text.trim().length < 2) { suggestions = []; renderSuggestions(); return; }
    suggestions = "searching"; renderSuggestions();
    findTimer = setTimeout(async () => {
      try {
        const found = await ask("/area/find", { text });
        const taken = new Set(draft.parts.map(part => part.code));
        suggestions = found.filter(s => !taken.has(s.code));
        if (!suggestions.length) suggestions = "none";
      } catch (error) { suggestions = []; }
      renderSuggestions();
    }, 250);
  }
  function previewSoon() {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(async () => {
      if (!draft.parts.length) { preview = null; drawDraft(); renderArea(); return; }
      try { preview = await send("/area/preview", { parts: draft.parts, buffer: draft.buffer }); }
      catch (error) { preview = null; if ($("areaerr")) $("areaerr").textContent = error.message; return; }
      drawDraft();
      const focus = document.activeElement?.id;
      renderArea();
      if (focus && $(focus)) $(focus).focus();
    }, 350);
  }
  function openArea() {
    panel = "area"; view = "map"; suggestions = []; preview = null;
    const now = state.area || {};
    draft = { parts: (now.parts || []).map(part => ({ kind: part.kind, name: part.name, code: part.code, path: part.path, layer: part.layer, label: part.label })),
              buffer: Math.round(now.buffer_metres || 1000) };
    renderAll();
    if (draft.parts.length) previewSoon();
  }
  function closeArea() { panel = null; draft = null; preview = null; drawDraft(); renderAll(); }

  // ------------------------------------------------------------ accounts
  let accounts = null;
  async function openAccounts() {
    panel = "accounts"; view = "map";
    renderAll();
    try { accounts = await ask("/accounts"); } catch (error) { accounts = []; }
    renderCard();
  }
  function renderAccounts() {
    $("card").innerHTML = `<h2>${esc(t("accounts_title"))}</h2><p class="soft">${esc(t("accounts_hint"))}</p>
      ${(accounts || []).map(account => `<div class="account"><div style="display:flex;justify-content:space-between;gap:8px"><b>${esc(account.name)}</b>
        <span class="${account.complete ? "good" : "badtext"} small">${esc(account.complete ? t("account_complete") : t("account_incomplete"))}</span></div>
        <p class="soft small" style="margin:4px 0 0">${esc(t("used_by"))}: ${account.datasets.map(d => esc(d.title)).join(", ") || "–"}</p>
        ${account.keys.map(key => `<div class="key"><label for="key-${esc(key.name)}">${esc(key.label)}</label>
          <span class="soft small"> ${esc(key.set ? `${t("key_set")} (${key.shown})` : t("key_not_set"))}</span>
          <p class="soft small" style="margin:2px 0">${esc(key.about)} ${linked(key.where)}</p>
          <div class="pair"><input type="${key.secret ? "password" : "text"}" id="key-${esc(key.name)}" autocomplete="off"><button type="button" data-save-key="${esc(key.name)}">${esc(t("save"))}</button></div></div>`).join("")}
        <div class="acts"><button type="button" data-test-account="${esc(account.id)}">${esc(t("test"))}</button></div><p class="small" id="test-${esc(account.id)}"></p></div>`).join("")}
      <div class="acts"><button type="button" data-do="close-panel">${esc(t("close"))}</button></div>`;
  }

  // ---------------------------------------------------------- the table
  function renderTable() {
    if (!CAN.change) {
      // Published: every dataset is there and up to date; who made it and under which licence matters more.
      $("tbl").innerHTML = `<div class="scroll"><table><thead><tr><th>${esc(t("t_dataset"))}</th><th>${esc(t("t_theme"))}</th><th class="num">${esc(t("features"))}</th><th>${esc(t("updated"))}</th><th>${esc(t("t_source"))}</th></tr></thead><tbody>
        ${rows.filter(visible).map(row => `<tr data-id="${esc(row.id)}" style="cursor:pointer"><td>${esc(title(row))}<br><span class="soft small">${esc(title(row, other()))}</span></td>
          <td>${esc(groupWord(row.group))}<br><span class="soft small">${esc(row.scope === "national" || !row.scope ? t("national") : row.scope)}</span></td>
          <td class="num">${row.count === null ? "–" : fmt(row.count)}</td><td class="num">${esc(day(row.date).slice(0, 10))}</td>
          <td>${esc(row.owner || "–")}<br><span class="soft small">${esc(row.licence || "")}</span></td></tr>`).join("")}</tbody></table></div>`;
      return;
    }
    $("tbl").innerHTML = `<div class="scroll"><table><thead><tr><th>${esc(t("t_dataset"))}</th><th>${esc(t("t_theme"))}</th><th>${esc(t("t_state"))}</th><th class="num">${esc(t("features"))}</th><th>${esc(t("updated"))}</th><th>${esc(t("filter_relevant"))}</th></tr></thead><tbody>
      ${rows.filter(visible).map(row => `<tr data-id="${esc(row.id)}" style="cursor:pointer"><td>${esc(title(row))}<br><span class="soft small">${esc(title(row, other()))}</span></td>
        <td>${esc(groupWord(row.group))}<br><span class="soft small">${esc(row.scope === "national" ? t("national") : row.scope)}</span></td>
        <td><span class="dot ${esc(row.state)}"></span>${esc(stateWord(row.state))} ${flagOf(row, false)}<br><span class="soft small">${esc(row["explanation_" + lang])}</span></td>
        <td class="num">${row.count === null ? "–" : fmt(row.count)}</td><td class="num">${esc(day(row.date))}</td><td>${row.shareable ? (row.relevant ? "✓" : "–") : ""}</td></tr>`).join("")}</tbody></table></div>`;
  }

  // ------------------------------------------------------- the share dialog
  function openShare() {
    const can = rows.filter(row => row.shareable);
    if (!can.length) { stripMessage(t("share_nothing")); return; }
    $("sharebody").innerHTML = `<h2 id="share-title">${esc(t("share_title"))}</h2><p class="soft">${esc(t("share_hint"))}</p>
      <p class="small soft">${esc(t("share_relevant_note"))}</p>
      <div class="acts" style="margin-top:4px"><button type="button" data-share-all="1">${esc(t("select_all"))}</button><button type="button" data-share-all="0">${esc(t("select_none"))}</button></div>
      <div class="ticks">${can.map(row => `<label><input type="checkbox" data-share="${esc(row.id)}" ${row.relevant ? "checked" : ""}><span class="grow">${esc(title(row))}</span><span class="soft small num">${row.count === null ? "" : fmt(row.count)}</span></label>`).join("")}</div>
      <label class="check" style="margin-top:6px"><input type="checkbox" id="share-raw"><span>${esc(t("share_raw"))}</span></label>
      <p style="margin:14px 0 0">${esc(t("share_always"))}</p><ul class="inc"><li>${esc(t("inc_overview"))}</li><li>${esc(t("inc_log"))}</li><li>${esc(t("inc_names"))}</li><li>${esc(t("inc_docs"))}</li></ul>
      <p>${esc(t("share_file"))}: <code>${esc(state.exports_folder)}</code></p>
      <p class="small badtext" id="share-err"></p>
      <div class="acts"><button type="button" class="main" data-do="share-now">${esc(t("share_do"))}</button><button type="button" data-do="share-cancel">${esc(t("cancel"))}</button></div>`;
    $("sharesheet").hidden = false;
    $("sharebody").querySelector("[data-do=share-now]").focus();
  }
  async function shareNow() {
    const boxes = [...document.querySelectorAll("[data-share]")];
    const ids = boxes.filter(box => box.checked).map(box => box.dataset.share);
    if (!ids.length) { $("share-err").textContent = t("share_none"); return; }
    try {
      // A changed tick changes the dataset's "relevant" mark too, so the next share starts from it.
      for (const box of boxes) {
        const row = rowOf(box.dataset.share);
        if (row && row.relevant !== box.checked) { await send("/relevant", { id: row.id, on: box.checked }); row.relevant = box.checked; }
      }
      await startAction("/share", { ids, raw: $("share-raw").checked });
      $("sharesheet").hidden = true;
    } catch (error) { $("share-err").textContent = error.message; }
  }

  // ------------------------------------------------- the app on your computer
  // What a published page says about using naturebase on your own data:
  // install it, start it, and from then on open it. The page does not
  // reach the app; "Open my naturebase" is an ordinary link to the address
  // where the app's own page is while it runs. The install command comes
  // from the website's maker ([site] install in publish.toml).
  function openSetup() {
    const install = state?.install || "";
    const code = text => `<pre class="cmd"><code>${esc(text)}</code></pre>`;
    $("sharebody").innerHTML = `<h2 id="share-title">${esc(t("setup_title"))}</h2>
      <p>${esc(t("setup_text"))}</p><p class="soft">${esc(t("setup_private"))}</p>
      <ol class="steps"><li>${esc(t("setup_step_install"))}${install ? code(install) : `<br><span class="soft">${esc(t("setup_install_ask"))}</span>`}</li>
        <li>${esc(t("setup_step_start"))}${code("naturebase site")}<span class="soft small">${esc(t("setup_not_found"))}</span></li>
        <li>${esc(t("setup_step_open"))}<br><a class="button main" id="open-app" href="${APP_ADDRESS}" target="_blank" rel="noopener">${esc(t("setup_open"))}</a><br><span class="soft small">${esc(t("setup_open_hint"))}</span></li></ol>
      <div class="acts"><button type="button" data-do="share-cancel">${esc(t("close"))}</button></div>`;
    $("sharesheet").hidden = false;
    $("sharebody").querySelector("[data-do=share-cancel]").focus();
  }
  // "How this fits your work": what is true of the app today, for someone
  // deciding whether they could use it. "Open source" is only said when
  // the website's maker switched it on ([site] open_source in publish.toml).
  function openFit() {
    const points = ["fit_gpkg", "fit_postgis", "fit_own", "fit_card", ...(state?.open_source ? ["fit_open_source"] : [])];
    $("sharebody").innerHTML = `<h2 id="share-title">${esc(t("fit_title"))}</h2><p>${esc(t("fit_text"))}</p>
      <ul class="fits">${points.map(key => `<li>${esc(t(key))}</li>`).join("")}</ul>
      <div class="acts"><button type="button" class="main" data-do="share-cancel">${esc(t("close"))}</button></div>`;
    $("sharesheet").hidden = false;
    $("sharebody").querySelector("[data-do=share-cancel]").focus();
  }

  // ----------------------------------------------------- actions, the strip
  function stripMessage(text, kind) {
    $("strip").hidden = false; $("strip").className = kind || "";
    $("stripmsg").textContent = text; $("prog").hidden = true; $("b-stop").hidden = true;
    $("b-close").hidden = false; $("b-details").hidden = !jobLines.length;
  }
  async function startAction(path, values) {
    try {
      await send(path, values);
      jobFrom = 0; jobLines = []; showLog = false; jobActive = true;
      followJob();
    } catch (error) { stripMessage(error.message, "busy"); throw error; }
  }
  let following = null;
  function followJob() {
    clearTimeout(following);
    following = setTimeout(async () => {
      let told;
      try { told = await ask("/progress", { from: jobFrom }); } catch (error) { followJob(); return; }
      jobFrom = told.next; jobLines.push(...told.lines);
      $("strip").hidden = false; $("strip").className = "";
      $("log").textContent = jobLines.join("\n"); $("log").hidden = !showLog;
      $("b-details").hidden = false; $("b-details").textContent = showLog ? t("hide_details") : t("details");
      if (told.running) {
        const far = told.far;
        $("stripmsg").textContent = far ? t("running_far", { title: far.title, position: far.position, count: far.count }) : (jobLines.filter(l => l.trim()).slice(-1)[0] || t("loading"));
        $("prog").hidden = false; $("prog").classList.toggle("unknown", !far);
        $("progbar").style.width = far ? Math.round((far.position - 1) / far.count * 100) + "%" : "30%";
        $("b-stop").hidden = false; $("b-stop").textContent = t("stop"); $("b-close").hidden = true;
        followJob();
      } else {
        const failed = told.result && told.result.failed;
        const file = told.result && told.result.file;
        $("stripmsg").textContent = summary(told);
        $("prog").hidden = true; $("b-stop").hidden = true; $("b-close").hidden = false;
        $("strip").className = failed ? "busy" : "";
        if (told.action === "area_set" && !failed) { panel = null; draft = null; preview = null; drawDraft(); }
        // An analysis was run: the card opens on what changed since the run before.
        jobJustRan = told.action === "habitat" && !failed;
        if (jobJustRan) tab = "about";
        await reload(told.action === "area_set");
        if (told.action === "check" && !failed) $("stripmsg").textContent = summary(told);
        jobActive = false;
      }
    }, 700);
  }
  // One sentence for how an action ended; the details hold everything it said.
  function summary(told) {
    const result = told.result || {};
    if (result.problem) return result.problem;
    if (told.action === "check") return t("checked", { count: fmt(result.checked || 0), changed: fmt(rows.filter(row => row.new_version).length) });
    if (told.action === "area_set") return result.failed ? t("failed") : t("area_saved");
    if (told.action === "share") return result.failed ? t("failed") : t("shared", { file: result.file || "", count: fmt((result.datasets || []).length) });
    if (told.action === "habitat") return result.failed || !result.summary ? t("failed") : t("hq_done", { profile: result.profile, patches: fmt(result.summary.patches_total),
      high: num(result.summary.hectares.high, 0), medium: num(result.summary.hectares.medium, 0), low: num(result.summary.hectares.low, 0) });
    if (["update", "update_all", "clean"].includes(told.action)) {
      const done = (result.done || []).length + (result.skipped || []).length, failedList = result.failed || [];
      if (result.stopped) return t("stopped_summary", { done: fmt(done), left: fmt((result.not_done || []).length) });
      return failedList.length ? t("update_failed", { done: fmt(done), failed: fmt(failedList.length), ids: failedList.join(", ") }) : t("update_done", { done: fmt(done) });
    }
    return result.failed ? t("failed") : t("done");
  }
  function busyNote() {
    if (!state?.busy || (state.running)) return false;
    const b = state.busy;
    $("strip").hidden = false; $("strip").className = "busy";
    $("stripmsg").textContent = t(b.by === "web" ? "busy_web" : "busy_command", { what: b.what, since: b.since });
    $("prog").hidden = false; $("prog").classList.add("unknown");
    $("b-stop").hidden = false; $("b-stop").textContent = t("stop"); $("b-close").hidden = true; $("b-details").hidden = true;
    return true;
  }

  // ------------------------------------------------------------- loading
  async function loadDetail(id) {
    if (!id) return;
    try {
      details[id] = await ask("/dataset", about(id)); details[id].language = lang;
      // A remembered profile that is no longer in the file: the server answered for another one.
      if (details[id].analysis && !FILES && details[id].profile !== profile) setProfile(details[id].profile);
    }
    catch (error) { details[id] = { columns: [], rows: [], history: [], files: [], audit: null, audit_problem: error.message }; }
    if (id === sel) { renderCard(); renderLegend(); if (view === "rows") paintRows(); document.body.dataset.card = id; }
    const row = rowOf(id);
    if (row && row.kind === "view" && mapReady) { removeDataset(id); drawDatasets(); }
  }
  async function reload(fit) {
    try {
      state = await ask("/state");
      if (state.collection) {
        const catalogue = await ask("/catalogue");
        rows = catalogue.rows; hasArea = catalogue.has_area;
      }
    } catch (error) { stripMessage(error.message, "busy"); return; }
    lastStamp = state.stamp; lastFinished = state.finished;
    if (!state.collection) return renderNoCollection();
    if (sel && !rowOf(sel)) sel = null;
    // A published page opens with the layers its maker chose (first_on_map in publish.toml).
    const first = (state.first_on_map || []).filter(rowOf);
    if (!sel && first.length) { sel = first[0]; for (const id of first) shown.add(id); }
    if (!sel) sel = firstChoice();
    details = {};
    rowsPage = null;
    renderAll();
    startMap();
    drawArea(fit);
    for (const [id] of drawn) removeDataset(id);
    drawDatasets();
    await loadDetail(sel);
    if (accounts && panel === "accounts") { accounts = await ask("/accounts"); renderCard(); }
    if (!state.running) busyNote();
  }
  function renderNoCollection() {
    $("app").innerHTML = `<div class="empty"><h2>${esc(t("no_collection"))}</h2><p class="soft">${esc(t("no_collection_text"))}</p><a href="/index.html#home"><button type="button" class="main">${esc(t("open_setup"))}</button></a></div>`;
    $("app").style.display = "block";
    renderBar();
  }
  function renderAll() {
    renderBar(); renderCatalogue();
    if (view === "map") { renderCard(); renderLegend(); if (map) setTimeout(() => map.resize(), 0); }
    else if (view === "rows") renderWideRows();
    else renderTable();
  }
  // Every few seconds: is the collection busy elsewhere, or did it change?
  function watch() {
    clearTimeout(watching);
    watching = setTimeout(async () => {
      try {
        const now = await ask("/state");
        // A collection was started in the setup (another tab): begin again with it.
        if (!state.collection && now.collection) { location.reload(); return; }
        const changed = now.stamp !== lastStamp && !now.running && !(now.busy);
        const wasBusy = state?.busy;
        state.busy = now.busy; state.running = now.running;
        if (now.busy && !now.running) busyNote();
        else if (wasBusy && !now.busy) { $("strip").hidden = true; }
        if (changed && lastStamp !== null && !jobActive) { await reload(false); stripMessage(t("changed_elsewhere")); }
        else if (changed) { lastStamp = now.stamp; }
      } catch (error) { /* the server is away for a moment */ }
      watch();
    }, 3000);
  }

  // -------------------------------------------------------------- events
  function closeLanguages() { $("langlist").hidden = true; $("b-lang").setAttribute("aria-expanded", "false"); }
  document.addEventListener("click", async event => {
    // A click anywhere outside the globe closes its list.
    if (!event.target.closest("#langmenu")) closeLanguages();
    const el = event.target.closest("button, .row, tr[data-id], tr[data-pick], input[type=checkbox], a");
    if (!el || el.tagName === "A") return;
    const d = el.dataset;
    try {
      if (d.tick) { event.stopPropagation(); await send("/tick", { id: d.tick, on: el.checked }); await reload(false); return; }
      if (d.relevant) { await send("/relevant", { id: d.relevant, on: el.checked }); const row = rowOf(d.relevant); if (row) row.relevant = el.checked; renderCatalogue(); return; }
      if (d.share !== undefined || el.id === "share-raw") return;
      // The globe's list: a language was picked.
      if (d.lang) {
        closeLanguages();
        if (!isLanguage(d.lang) || d.lang === lang) return;
        lang = d.lang; try { localStorage.setItem("nb-lang", lang); } catch (e) { /* no storage */ } details = {};
        if (panel === "accounts") accounts = await ask("/accounts");
        renderAll(); $("b-lang").focus(); await loadDetail(sel); return;
      }
      // The Rows table: pick a row, sort by a heading, only the map's view, a feature from the map.
      if (d.pick !== undefined) { pickRow(Number(d.pick)); return; }
      if (d.sort) { rowsQuery.desc = rowsQuery.sort === d.sort ? !rowsQuery.desc : false; rowsQuery.sort = d.sort; rowsQuery.offset = 0; paintRows(); await loadRows(); return; }
      if (d.rowsView !== undefined) { rowsQuery.inView = el.checked; rowsQuery.offset = 0; await loadRows(); return; }
      if (d.featureRows !== undefined) {
        if (popup) popup.remove();
        if (sel !== d.featureOf) { sel = d.featureOf; drawDatasets(); }
        rowsFor(sel); rowsQuery.feature = d.featureRows; rowsQuery.offset = 0; rowsPage = null;
        panel = null; tab = "rows"; renderAll();
        if (!details[sel] || details[sel].language !== lang) await loadDetail(sel);
        return;
      }
      if (el.matches(".row, tr[data-id]")) { sel = el.dataset.id; panel = null; if (view === "table") view = "map"; tab = tab || "about"; renderAll(); drawDatasets(); if (!details[sel] || details[sel].language !== lang) await loadDetail(sel); return; }
      if (d.filter) { filter = d.filter; renderAll(); return; }
      // The analysis card: open one group of settings (and close the one that was open), put a setting back.
      if (d.hqGroup) { openGroup = openGroup === d.hqGroup ? null : d.hqGroup; renderCard(); const box = document.querySelector(`[data-hq-group-box="${CSS.escape(d.hqGroup)}"]`); if (box && openGroup) box.scrollIntoView({ block: "nearest" }); return; }
      if (d.hqBack) { await backToStart(d.hqBack); return; }
      if (d.hqSetting) return;        // a control of the analysis card: handled when its value changes
      if (d.tab) { tab = d.tab; renderCard(); return; }
      if (d.addPart !== undefined) { const s = suggestions[Number(d.addPart)]; draft.parts.push({ kind: s.kind, name: s.name, code: s.code }); suggestions = []; renderArea(); $("placeq").focus(); previewSoon(); return; }
      if (d.removePart !== undefined) { draft.parts.splice(Number(d.removePart), 1); renderArea(); previewSoon(); return; }
      if (d.saveKey) { const input = $("key-" + d.saveKey); await send("/account", { name: d.saveKey, value: input.value }); input.value = ""; accounts = await ask("/accounts"); renderCard(); await reload(false); return; }
      if (d.testAccount) { const out = $("test-" + d.testAccount); out.textContent = t("testing"); const r = await send("/account/test", { kind: d.testAccount }); out.textContent = r.said; out.className = "small " + (r.ok ? "good" : "badtext"); return; }
      if (d.shareAll !== undefined) { for (const box of document.querySelectorAll("[data-share]")) box.checked = d.shareAll === "1"; return; }
      switch (d.do || el.id) {
        case "areachip": case "open-area": if (CAN.change) openArea(); break;
        case "b-lang": { const open = $("langlist").hidden; $("langlist").hidden = !open; $("b-lang").setAttribute("aria-expanded", open); if (open) $("l-" + lang)?.focus(); break; }
        case "b-theme": setTheme(theme() === "dark" ? "light" : "dark", true); break;
        case "use-area": if (!draft.parts.length) { $("areaerr").textContent = t("area_needs_part"); break; } await startAction("/area/set", { parts: draft.parts, buffer: draft.buffer }); break;
        case "cancel-area": case "close-panel": closeArea(); break;
        case "open-accounts": case "b-accounts": openAccounts(); break;
        case "v-map": view = "map"; renderAll(); break;
        case "v-table": view = "table"; renderAll(); break;
        case "rows-wide": view = "rows"; tab = "rows"; renderAll(); break;
        case "rows-narrow": view = "map"; renderAll(); break;
        case "rows-prev": rowsQuery.offset = Math.max(0, rowsQuery.offset - (rowsPage?.size || 100)); await loadRows(); break;
        case "rows-next": rowsQuery.offset += rowsPage?.size || 100; await loadRows(); break;
        case "rows-all": rowsQuery.feature = ""; rowsQuery.offset = 0; showPicked(null); await loadRows(); break;
        case "b-check": await startAction("/run", { action: "check" }); break;
        case "b-update": await startAction("/run", { action: "update" }); break;
        case "update-one": await startAction("/run", { action: "update", id: sel }); break;
        case "check-one": await startAction("/run", { action: "check", id: sel }); break;
        case "clean-one": await startAction("/run", { action: "clean", id: sel }); break;
        case "pin": shown.has(sel) ? shown.delete(sel) : shown.add(sel); drawDatasets(); renderCard(); break;
        case "removed": await toggleRemoved(sel); break;
        case "b-share": openShare(); break;
        case "hq-run": jobJustRan = false; await startAction("/analysis/run", { id: sel, profile }); break;
        case "hq-save": { const name = $("hq-save-name").value.trim(); if (!name) { $("hq-save-name").focus(); break; }
          try { await analysisSend("/save", { title: name }); if (mapReady) { removeDataset(sel); drawDatasets(); } }
          catch (error) { if ($("hq-save-err")) $("hq-save-err").textContent = error.message; } break; }
        case "hq-reset": await analysisSend("/reset", {}); break;
        case "b-setup": openSetup(); break;
        case "b-fit": openFit(); break;
        case "share-now": await shareNow(); break;
        case "share-cancel": $("sharesheet").hidden = true; break;
        case "b-stop": await send("/stop"); $("stripmsg").textContent = t("stopping"); break;
        case "b-close": $("strip").hidden = true; jobLines = []; break;
        case "b-details": showLog = !showLog; $("log").hidden = !showLog; $("log").textContent = jobLines.join("\n"); el.textContent = showLog ? t("hide_details") : t("details"); break;
      }
    } catch (error) { if (!$("strip").hidden && $("strip").className === "busy") return; stripMessage(error.message, "busy"); }
  });
  // A control of the analysis card was changed (a switch, a pick, a number, the profile).
  document.addEventListener("change", event => {
    const el = event.target;
    if (el.id === "hq-profile") chooseProfile(el.value);
    else if (el.dataset && el.dataset.hqSetting) changeSetting(el);
  });
  let notesTimer = null;
  document.addEventListener("input", event => {
    const el = event.target;
    if (el.id === "q") { query = el.value.trim().toLowerCase(); renderCatalogue(); if (view === "table") renderTable(); }
    if (el.id === "placeq") findPlaces(el.value);
    if (el.matches(".rows-q")) {
      rowsQuery.search = el.value.trim(); rowsQuery.offset = 0; rowsQuery.feature = "";
      clearTimeout(rowsTimer); rowsTimer = setTimeout(loadRows, 350);
    }
    if (el.id === "buf" || el.id === "bufnum") {
      draft.buffer = Math.max(0, Math.min(100000, Number(el.value) || 0));
      if (el.id === "buf") $("bufnum").value = draft.buffer; else $("buf").value = draft.buffer;
      previewSoon();
    }
    if (el.id === "notes") {
      clearTimeout(notesTimer);
      notesTimer = setTimeout(async () => {
        try { await fetch("/api/harvest/notes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: sel, text: el.value }) });
              if (details[sel]) details[sel].notes = el.value; $("notesaved").textContent = t("notes_saved"); } catch (error) { /* tried */ }
      }, 600);
    }
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !$("sharesheet").hidden) $("sharesheet").hidden = true;
    if (event.key === "Escape" && !$("langlist").hidden) { closeLanguages(); $("b-lang").focus(); }
    if (event.key === "Enter" && event.target.id === "hq-save-name") document.querySelector("[data-do=hq-save]")?.click();
    if (event.key === "Enter" && event.target.id === "placeq" && Array.isArray(suggestions) && suggestions.length) {
      const s = suggestions[0]; draft.parts.push({ kind: s.kind, name: s.name, code: s.code }); suggestions = []; renderArea(); $("placeq").focus(); previewSoon();
    }
  });

  // --------------------------------------------------------------- start
  (async () => {
    try { WORDS = await ask("/words"); } catch (error) { /* the page still works, in its keys */ }
    await reload(true);
    // Tests (and anyone curious) can wait for this mark: the page has drawn its first view.
    document.body.dataset.ready = "yes";
    // An action that was already running when the page opened (a reload) is followed.
    if (state?.running) { jobActive = true; followJob(); }
    if (CAN.watch) watch();
  })();
}
