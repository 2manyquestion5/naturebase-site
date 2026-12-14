// naturebase's one page (viewer.html). Explained top to bottom:
//
//   words and language   every sentence comes from the server's message
//                        files (/api/viewer/words), in English and Dutch.
//                        Your choice is remembered in this browser; a first
//                        visit follows the browser's own language.
//   light and dark       the moon button; a first visit follows the
//                        computer's own setting.
//   the source           where the answers come from: this app on your
//                        computer, or the saved files of a published
//                        website. The source says what it can do (CAN);
//                        a button or a menu only shows when it can.
//   state                what the page knows: the collection, the datasets,
//                        which tab and view, the opened dataset.
//   a dataset in its     its profile (how much there is of what, inside the
//   own terms            study area), the column it is coloured by, and
//                        what its values are called and which colour they
//                        have (value_labels.csv). Since 0.16.0 the profile
//                        holds a view per column (charts, box plot, waffle,
//                        "largest of", things to know): the card and the
//                        Overview pick the view of one chosen column.
//   older data           a published website keeps its data while its page
//                        is refreshed after every upgrade (harvest publish
//                        --page-only, by hand), so the page must read data
//                        published by any version since 0.14.0
//                        (published.json's made_by): a part the data does
//                        not have is left out quietly.
//   the top cards        the brand with the collection's name (in the app a
//                        click opens another collection) and the two tabs
//                        (Data, Analysis), the view switch (Map, Table,
//                        Overview), search, "needs attention", Export (app),
//                        and the icons: light/dark, the globe, the gear
//                        (Settings), help.
//   the left card        Data: "Your data", every dataset with its eye; the
//                        opened one explains itself; at the bottom (app)
//                        Fetch the N ticked, Update what changed, Check.
//                        Analysis: the analyses as a list, the chosen one
//                        as a small card (question, result, Run, Settings).
//   the hero             Map, or a card over the map: the Table of the
//                        opened dataset or of the analysis's result, the
//                        Overview, or the analysis's Settings.
//   the map              MapLibre, in six fixed layers: the street map
//                        (basemap.js), protected nature in grey, the
//                        surroundings, the data in colour inside the study
//                        area, its outline, the names on top.
//   the sheets           everything that used to be a page of its own is a
//                        card in the middle of the screen: About a dataset,
//                        the accounts, the map's look, Publish, Share,
//                        General, the gear's Settings, the Guide, starting
//                        a collection.
//   actions              check, update, share, publish, area, run: they run
//                        on the server, one at a time, and the strip at the
//                        bottom shows their progress.
//   watching             every few seconds the page asks whether the
//                        collection changed or is busy elsewhere (QGIS, a
//                        terminal), and reads it again when it changed.
//
// The rule between the tabs: the data itself (what it is, where it comes
// from, whether it is up to date, its own values) is always in Data. What
// a question does with the data (its choices, its grouping, its result) is
// always in Analysis. A dataset is never listed in Analysis and an
// analysis never in Data; the only crossing is "Made from" in Analysis.
//
// Names: maplibregl and its methods (Map, addSource, setPaintProperty,
// fitBounds, Popup, addProtocol) are MapLibre's; pmtiles.Protocol is the
// PMTiles library's. nbCharts is charts.js, nbBasemap is basemap.js.
// Everything else is this project's own.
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
  // A dataset's name on the page. A name that starts with its own short
  // tag ("BGT vegetated terrain", tag BGT) is shown without it: the tag
  // stands beside the name already.
  const title = (row, language = lang) => {
    const full = row[`title_${language}`] || row.title_en || row.id;
    return row.tag && full.toUpperCase().startsWith(row.tag + " ") ? capital(full.slice(row.tag.length + 1)) : full;
  };
  // Addresses in a sentence become links (the account pages say where to register).
  const linked = text => esc(text).replace(/https?:\/\/[^\s)<]+[^\s)<.,;:]/g, url => `<a href="${url}" target="_blank" rel="noopener">${url}</a>`);
  const capital = text => text ? text.charAt(0).toUpperCase() + text.slice(1) : "";
  const lower = text => text ? text.charAt(0).toLowerCase() + text.slice(1) : "";
  const remembered = (name, otherwise) => { try { const kept = localStorage.getItem(name); return kept === null ? otherwise : JSON.parse(kept); } catch (e) { return otherwise; } };
  const remember = (name, value) => { try { localStorage.setItem(name, JSON.stringify(value)); } catch (e) { /* no storage here: it holds for this visit */ } };
  // The small pictures on buttons, drawn as lines.
  const ICON = {
    eye: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.6"/></svg>',
    eyeOff: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" opacity=".55"/></svg>',
    down: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>',
    right: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>',
    update: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.3-4.3L4 8.5M4 4v4.5h4.5M4 13a8 8 0 0 0 14.3 4.3L20 15.5M20 20v-4.5h-4.5"/></svg>',
    close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>',
  };

  // ------------------------------------------------------- light and dark
  // The page is light or dark: <html data-theme="..."> says which, and the
  // colours in themes.css follow it. A small script in viewer.html sets it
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
  // computer. It only links to it ("Use naturebase on your own data").
  const meta = name => document.querySelector(`meta[name="${name}"]`)?.content || "";
  const FILES = meta("naturebase-source") === "files";   // do the answers come from saved files?
  const ANSWERS = meta("naturebase-answers") || "answers/";
  // Where the app's own page is when it was started without --port.
  const APP_ADDRESS = "http://localhost:8080/";
  // What the source can do. Published files can be read and downloaded;
  // everything that changes the collection, or needs a question answered
  // on the spot (searching a table, the removed features), needs the app.
  const CAN = { change: !FILES, sort: !FILES, docs: !FILES, history: !FILES, removed: !FILES,
                watch: !FILES, download: FILES };
  // The file that holds the answer to a question, or null when no file does.
  // An analysis published since 0.23.0 has a card and a Table per profile
  // (values.profile; its Table also per language); published earlier, one
  // card: the profile "general", with the settings it was made with.
  const fileOf = (path, values) => {
    const id = encodeURIComponent(values.id || ""), own = values.profile ? `${id}--${encodeURIComponent(values.profile)}` : id;
    return ({ "/words": "words.json", "/state": "state.json", "/catalogue": "catalogue.json",
              "/surroundings": "surroundings.json",
              "/profile": `profile/${id}.json`,
              "/rows": `rows/${values.profile ? `${own}--${lang}` : id}/${Math.floor((values.offset || 0) / 100)}.json`,
              "/dataset": `dataset/${own}.${lang}.json` })[path] || null;
  };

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
  // The website's own answers (Settings, the Guide, the setup): /api/site/.
  // Their words are the sections [site] and [registry] of the message files.
  let SITE = { en: {}, nl: {} }, siteConfig = null;
  const ts = (key, values) => {
    let text = SITE[lang]?.["site." + key] ?? SITE.en?.["site." + key] ?? key;
    for (const [name, value] of Object.entries(values || {})) text = text.replaceAll("{" + name + "}", value);
    return text;
  };
  async function site(path, body) {
    const answer = await fetch("/api/site" + path + (body ? "" : (path.includes("?") ? "&" : "?") + "language=" + lang),
                               body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, language: lang }) } : undefined);
    const told = await answer.json();
    if (!answer.ok) throw new Error(told.problem || answer.statusText);
    return told;
  }

  // ---------------------------------------------------------------- state
  let state = null;          // /state: collection, area, busy note, change stamp, the look, the value labels
  let rows = [];             // /catalogue rows (datasets, and the analysis)
  let hasArea = false;
  let mode = "data";         // the tab: "data" or "analysis"
  let view = "map";          // the hero: "map", "table" or "overview"
  let sel = null;            // Data: the opened dataset's id (null: none is open)
  let ana = null;            // Analysis: the chosen analysis's id
  let details = {};          // id -> /dataset answer (in the language it was asked in)
  let profiles = {};         // id -> the dataset's profile, once it is ready
  const profileWait = new Set();   // ids whose profile is being worked out
  const shown = new Set();   // Data: the datasets whose eye is on
  const protOff = new Set(); // protection levels whose eye is off ("strict", "network")
  let showMore = false;      // is "N more datasets in the catalogue" open?
  let colourMenu = false;    // is the Colour by list open?
  let tileMenu = null;       // the Overview tile whose "by …" list is open: "donut", "boxes" or null
  let madeBy = null;         // published: the version that made the data ("0.14.0"), from published.json
  let panel = null;          // null, or "area": the study area's panel in the left card
  let sheet = null;          // the card in the middle of the screen: { name, ... } or null
  let draft = null;          // the area panel's unsaved area
  let preview = null;        // the server's answer for the draft
  let suggestions = [];
  let removedOf = null;      // the dataset whose removed features are drawn
  let lastStamp = null, lastFinished = null, watching = null;
  let jobFrom = 0, jobLines = [], showLog = false, jobActive = false;
  let tab = "about";         // the About sheet's tab
  const GROUP_ORDER = ["zones", "species", "bottlenecks", "qualities", "plans", "boundary", "aerial photos"];
  // Which column each dataset is coloured by, when someone chose another
  // one than the catalogue's: remembered in this browser.
  const colourChoice = remembered("nb-colour-by", {});
  // An analysis is worked out per profile (a named set of settings). The
  // page shows one profile at a time; which one is remembered in this browser.
  // Since 0.19.0 there are two analyses, each with its own profiles, so the
  // choice is remembered per analysis; profile is the shown analysis's one.
  let profile = "general";
  const anProfiles = {};
  try { Object.assign(anProfiles, JSON.parse(localStorage.getItem("nb-profiles") || "{}")); } catch (e) { /* no storage here */ }
  try { const before = localStorage.getItem("nb-profile"); if (before && !anProfiles.habitat_quality) anProfiles.habitat_quality = before; } catch (e) { /* no storage here */ }
  profile = anProfiles.habitat_quality || "general";
  // The profile of any analysis: the shown one's, or the one last chosen for it, or its own default.
  // Published (0.23.0): only the profiles that went online can be shown; a
  // profile remembered from the app or an earlier visit falls back to the first.
  const publishedProfile = (id, wanted) => { const list = FILES ? rowOf(id)?.published_profiles : null; return list?.length && !list.includes(wanted) ? (rowOf(id).default_profile || list[0]) : wanted; };
  const profileFor = id => publishedProfile(id, id === ana ? profile : (anProfiles[id] || rowOf(id)?.default_profile || "general"));
  function syncProfile() { if (ana) profile = publishedProfile(ana, anProfiles[ana] || rowOf(ana)?.default_profile || "general"); }
  let openGroup = null;      // the group of settings that is open on the analysis card (one at a time)
  // The surroundings switch (0.21.0): an analysis is computed on the study
  // area with its buffer, and the map shows Assen only. Switched on, the
  // pieces outside Assen are drawn too, as layers of their own, in the same
  // style. It starts off for every analysis that is opened. partsOff: the
  // layers of an analysis that has several (overlap: places, corridors,
  // barriers) switched off on its card.
  let showAround = false;
  const partsOff = new Set();
  function freshAnalysisMap() { showAround = false; partsOff.clear(); }
  // What a question about a dataset carries: for an analysis also the profile.
  // Published, an analysis's files are per profile when it says which went online (0.23.0).
  const about = id => (rowOf(id)?.analysis && !FILES ? { id, profile: profileFor(id), ...(showAround ? { around: 1 } : {}) }
    : rowOf(id)?.analysis && rowOf(id)?.published_profiles?.length ? { id, profile: profileFor(id) } : { id });
  // The groups of the Data list come from the collection (groups.csv,
  // 0.18.0): their order and their words. Without the file, or with data
  // published before 0.18.0, the page's own order and words (GROUP_ORDER).
  let groupList = null;      // /catalogue's group_list: [{ id, name_en, name_nl }]
  const groupsShown = () => groupList || GROUP_ORDER.map(id => ({ id, name_en: "", name_nl: "" }));
  const groupOrder = () => groupsShown().map(one => one.id);
  const groupWord = group => {
    const own = groupList?.find(one => one.id === group);
    if (own && (own["name_" + lang] || own.name_en || own.name_nl)) return own["name_" + lang] || own.name_en || own.name_nl;
    return WORDS.en["group_" + group.replace(/ /g, "_")] ? t("group_" + group.replace(/ /g, "_")) : (group || t("group_other"));
  };
  const rowOf = id => rows.find(row => row.id === id);
  const stateWord = state => capital(WORDS[lang]["plan_state_" + state] || state);
  const isProtection = row => (row?.role || "").startsWith("protection");
  const levelOf = row => (row?.role === "protection_strict" ? "strict" : "network");
  const hasShapes = row => !!row && row.tables.length > 0 && ["points", "lines", "areas", "mixed"].includes(row.kind);
  const harvested = row => row.state === "harvested";
  const needsAttention = row => row.state === "failed" || !!row.needs_account || row.new_version || row.needs_area_update;
  // The datasets of the Data tab: every catalogue row but the one the
  // study area was first made from (it is the outline on the map, not
  // something to look at).
  const dataRows = () => rows.filter(row => !row.analysis);
  const listed = () => dataRows().filter(row => !row.is_boundary);
  // Versions of one dataset are one row: the newest one that is harvested
  // (else the newest), unless an older one is the opened dataset.
  const versionsOf = row => (row.versions || [row.id]).map(rowOf).filter(Boolean);
  const faceOf = row => {
    const versions = versionsOf(row);
    if (versions.some(one => one.id === sel)) return rowOf(sel);
    const there = versions.filter(harvested);
    return (there.length ? there : versions).slice(-1)[0] || row;
  };
  const faces = list => [...new Map(list.map(row => [faceOf(row).id, faceOf(row)])).values()];
  // The dataset opened first: the first group of the list that has a
  // harvested dataset with shapes (nature and green comes first), and in
  // it the largest one. Protection only when there is nothing else.
  const firstChoice = () => {
    const drawable = listed().filter(row => harvested(row) && hasShapes(row));
    const place = row => (groupOrder().indexOf(row.group) + 1 || 99);
    const best = drawable.filter(row => !isProtection(row)).sort((a, b) => place(a) - place(b) || (b.count || 0) - (a.count || 0))[0];
    return (best || drawable[0] || {}).id || null;
  };
  // The subject of the map and of the cards: the opened dataset, or the chosen analysis.
  const subject = () => (mode === "analysis" ? ana : sel);

  // ---------------------------------------------------------- colours
  // The map needs real colour values, not CSS variables: they are read from
  // themes.css through a hidden element, and read again when light or
  // dark changes.
  //
  // Some colours are mixed from two others (CSS color-mix). The browser
  // hands such a colour back as "color(srgb 0.95 0.95 0.96)", which the
  // map does not read. So every colour is rewritten as plain red, green
  // and blue numbers before the map gets it (plain, below).
  const probe = document.createElement("span");
  probe.style.display = "none"; document.body.append(probe);
  const dot = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  function plain(css) {
    if (/^rgba?\(/.test(css)) return css;
    const mixed = /^color\(srgb ([\d.e-]+) ([\d.e-]+) ([\d.e-]+)(?: \/ ([\d.e-]+))?\)$/.exec(css);
    const part = v => Math.round(Math.min(1, Math.max(0, Number(v))) * 255);
    if (mixed) return mixed[4] === undefined || Number(mixed[4]) >= 1 ? `rgb(${part(mixed[1])}, ${part(mixed[2])}, ${part(mixed[3])})` : `rgba(${part(mixed[1])}, ${part(mixed[2])}, ${part(mixed[3])}, ${Number(mixed[4])})`;
    // Any other way of writing a colour: paint one dot with it and read the dot back.
    dot.clearRect(0, 0, 1, 1); dot.fillStyle = "black"; dot.fillStyle = css; dot.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = dot.getImageData(0, 0, 1, 1).data;
    return a === 255 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${(a / 255).toFixed(3)})`;
  }
  const colour = name => { probe.style.color = `var(${name})`; return plain(getComputedStyle(probe).color); };
  const number = name => { const value = parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name)); return Number.isFinite(value) ? value : 0.5; };
  const hasToken = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim() !== "";
  // How well two colours are told apart, 1 (not at all) to 21 (black on
  // white): the same measure tests/test_colours.py uses.
  const lightOf = css => { const [r, g, b] = (nbBasemap.parse(plain(css)) || [0.5, 0.5, 0.5]).map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const contrast = (a, b) => { const [low, high] = [lightOf(a), lightOf(b)].sort((x, y) => x - y); return (high + 0.05) / (low + 0.05); };
  // A pale colour disappears on the map's ground: it is drawn with a thin
  // edge, the colour mixed halfway to the ink.
  const isPale = css => contrast(css, colour("--map")) < 3;
  const edgeOf = css => nbBasemap.written(nbBasemap.mixed(nbBasemap.parse(plain(css)), nbBasemap.parse(colour("--ink")), 0.5));
  // A dataset that is not coloured by one of its columns: one colour by what it is.
  const markToken = row => {
    if (!row) return "--d-green";
    if (row.analysis) return "--q-high";
    const words = `${row.id} ${row.title_en}`.toLowerCase();
    if (row.group === "species") return "--d-species";
    if (/water|pond|ditch|sloot|vijver/.test(words)) return "--d-water";
    if (row.group === "bottlenecks") return row.id.startsWith("bgt_") ? "--d-grey" : "--d-pressure";
    if (row.group === "qualities") return "--d-heat";
    if (row.group === "plans") return "--d-plan";
    if (row.group === "boundary") return "--d-grey";
    return "--d-green";
  };
  const markColour = row => colour(markToken(row));
  // An analysis is coloured by its classes (the server says how:
  // state.styles). Each class's colour is a line of the theme (--q-high)
  // and its name the run's own word for it (the card's run.classes).
  const styleOf = id => state?.styles?.[id] || null;
  // A group may name its own colour (core areas, 0.19.0: its roles take habitat
  // quality's --q- colours, its water the app's water colour).
  const tokenOf = (style, group) => (style.groups || []).find(one => one.id === group)?.colour || (style.colours || "--v-") + group;
  const groupColour = (style, group) => colour(tokenOf(style, group));
  const groupWordOf = (style, group) => t((style.words || "veg_") + group);

  // ------------------------------------------------ a dataset in its own terms
  // The problem this solves: a dataset must explain itself in the source's
  // own words, not in groups the app made up. Three things come together:
  //
  //   the profile     /profile: per column that can colour the dataset, how
  //                   much there is of each value inside the study area
  //   the column      the one the catalogue names (colour_by), or the app's
  //                   guess, or what someone picked under "Colour by"
  //   the labels      state.labels (value_labels.csv): a value's English and
  //                   Dutch name and its colour. A value without a colour
  //                   gets one of eight shared colours, the ninth and on
  //                   are "other".
  const EMPTY_VALUE = "";
  const profileOf = id => profiles[id] || null;
  const colourColumn = id => {
    const p = profileOf(id); if (!p || !p.has_shapes) return null;
    const picked = colourChoice[id];
    if (picked === "-") return null;                 // "one colour" was chosen
    if (picked && (p.colour_columns.includes(picked) || p.number_columns.includes(picked))) return picked;
    return p.colour_by || null;
  };
  // Was the data made by this version or later? Published: published.json
  // says (made_by); in the app the data is always made by the app itself.
  const dataSince = version => {
    if (!FILES) return true;
    const have = String(madeBy || "0").split(".").map(Number), want = version.split(".").map(Number);
    for (let i = 0; i < 3; i++) if ((have[i] || 0) !== (want[i] || 0)) return (have[i] || 0) > (want[i] || 0);
    return true;
  };
  // The charts that depend on the column the card is coloured by. In a
  // profile made before 0.16.0 they exist for its own column only.
  const COLUMN_CHARTS = ["donut", "treemap", "waffle", "boxes"];
  // The view of one column: the server's (0.16.0), or for an older profile
  // its one column's charts; another column then gets only what does not
  // depend on the column, never the old column's numbers.
  function viewOf(id, column) {
    const p = profileOf(id); if (!p || p.failed) return null;
    const wanted = column === undefined ? (colourColumn(id) || "") : (column || "");
    if (dataSince("0.16.0") && p.views) return p.views[wanted] || p.views[""] || null;
    if (wanted === (p.colour_by || "")) return { column: p.colour_by || null, charts: p.charts || [], boxes: p.boxes || [], waffle: p.waffle || null, figures: p.figures || [], things: p.things || [], main_chart: p.main_chart, largest_of: p.largest?.value || null };
    return { column: wanted || null, older: true, charts: (p.charts || []).filter(kind => !COLUMN_CHARTS.includes(kind)), boxes: [], waffle: null,
             figures: (p.figures || []).map(figure => (figure.key === "largest" ? { ...figure, of: null } : figure)), things: [], main_chart: p.main_chart, largest_of: null };
  }
  // The view a dataset shows by default (the catalogue's column, else the app's guess): the Overview of all data.
  const defaultView = id => viewOf(id, profileOf(id)?.colour_by || "");
  const isNumberColumn = (id, column) => !!profileOf(id)?.numbers?.[column] && !profileOf(id)?.columns?.[column];
  const valuesOf = (id, column) => profileOf(id)?.columns?.[column] || null;
  const labelsOf = (id, column) => state?.labels?.[id]?.[column] || {};
  function valueColour(id, column, value) {
    if (value === EMPTY_VALUE || value === null) return colour("--c-empty");
    const given = labelsOf(id, column)[value]?.colour;
    if (given) return plain(given);
    const without = (valuesOf(id, column)?.values || []).map(one => one.value).filter(one => !labelsOf(id, column)[one]?.colour);
    const place = without.indexOf(value);
    return colour(place >= 0 && place < 8 ? `--c-${place + 1}` : "--c-other");
  }
  // A value as the page shows it: the source's own word with a capital,
  // and its translation when that is another word.
  function valueWords(id, column, value) {
    if (value === EMPTY_VALUE || value === null) return { own: t("value_empty"), tr: "" };
    const label = labelsOf(id, column)[value] || {};
    const own = capital(String(value)), tr = label[lang] || "";
    return { own, tr: tr && tr.toLowerCase() !== own.toLowerCase() ? tr : "" };
  }
  // The name of a value where there is room for one word only (a chart):
  // the translation when there is one, else the source's word.
  const valueName = (id, column, value) => { const words = valueWords(id, column, value); return words.tr ? capital(words.tr) : words.own; };
  // A column's name: the collection's own label for it, else the column's name without underscores.
  const columnLabel = (id, column) => {
    const found = (details[id]?.columns || []).find(one => one.column_name === column);
    return (found && (found["label_" + lang] || found.label_en)) || String(column).replace(/_/g, " ");
  };
  // Amounts: hectares, kilometres or a count; whole numbers from 1 up, one decimal below.
  const fmtAmount = (value, unit) => {
    const number = value >= 1 ? fmt(Math.round(value)) : value >= 0.05 ? fmt(Math.round(value * 10) / 10) : value > 0 ? "<" + fmt(0.1) : "0";
    return unit === "count" ? fmt(Math.round(value)) : `${number} ${unit}`;
  };
  // A size in a table, where rows are compared: one decimal up to a thousand.
  const fmtExact = value => (value >= 1000 ? fmt(Math.round(value)) : value >= 0.05 ? Number(value).toLocaleString(lang === "nl" ? "nl-NL" : "en-GB", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : value > 0 ? "<" + fmt(0.1) : "0");
  // The size of one piece, said in the unit that fits it: 88 m², 1.4 ha, 320 m, 2.1 km.
  const fmtSize = (size, kind) => {
    const one = value => fmt(value >= 100 ? Math.round(value) : Math.round(value * 10) / 10);
    if (kind === "lines") return size >= 1000 ? `${one(size / 1000)} km` : `${fmt(Math.round(size))} m`;
    return size >= 10000 ? `${one(size / 10000)} ha` : `${fmt(Math.round(size))} m²`;
  };
  const SIZE_CLASSES = { areas: ["<10 m²", "10–100 m²", "100 m²–0.1 ha", "0.1–1 ha", "1–10 ha", ">10 ha"],
                         lines: ["<10 m", "10–100 m", "100 m–1 km", "1–10 km", ">10 km"] };
  // A dataset's profile is asked for once; while the server works it out
  // the card says so, and the page asks again a little later.
  async function loadProfile(id) {
    const row = rowOf(id);
    if (!row || row.analysis || !hasShapes(row) || profiles[id] || profileWait.has(id)) return;
    profileWait.add(id);
    const again = async () => {
      let told;
      try { told = await ask("/profile", { id }); } catch (error) { told = { failed: error.message }; }
      if (told.working) { setTimeout(again, 900); return; }
      profileWait.delete(id);
      if (!told.failed) { profiles[id] = told; document.body.dataset.profiles = Object.keys(profiles).join(" "); }
      else profiles[id] = { id, has_shapes: false, failed: told.failed, colour_columns: [], number_columns: [], columns: {}, numbers: {}, charts: [], figures: [], things: [] };
      renderLeft(); renderHero();
      if (mapReady && onMap().includes(id)) drawDatasets();
    };
    again();
  }
  function loadProfiles() { for (const row of listed()) if (harvested(row)) loadProfile(row.id); }

  // --------------------------------------------------------- the top cards
  function attentionList() {
    return [...listed().filter(needsAttention).map(row => ({
      row, fix: row.needs_account ? "fill" : row.state === "failed" ? "retry" : "update",
      why: row.needs_account ? t("att_account") : row.state === "failed" ? t("att_failed") : row.new_version ? t("att_new") : t("att_area") })),
      // A dataset you added without an owner or licence (0.18.0): its fix opens its Details.
      ...listed().filter(row => row.added && row.terms_missing?.length).map(row => ({ row, fix: "details", why: t("att_terms") }))];
  }
  function renderBar() {
    document.documentElement.lang = lang;
    document.title = (state?.collection?.name ? state.collection.name + " · " : "") + "naturebase";
    const has = !!state?.collection;
    document.body.classList.toggle("nocollection", !has);
    document.body.dataset.mode = mode; document.body.dataset.view = view;
    $("collection").textContent = state?.collection?.name || "";
    // In the app the collection's name opens "Open another collection"; published it is only a name.
    $("collection").disabled = !CAN.change;
    $("collection").title = CAN.change ? t("menu_collection") : "";
    $("t-data").textContent = t("tab_data"); $("t-analysis").textContent = t("tab_analysis");
    $("t-data").setAttribute("aria-selected", mode === "data"); $("t-analysis").setAttribute("aria-selected", mode === "analysis");
    $("t-analysis").hidden = !rows.some(row => row.analysis);
    // The view switch: Map, Table and Overview, in both tabs. (An analysis's
    // Settings is a fourth view, opened from its card: then none is pressed.)
    for (const [id, name] of [["v-map", "map"], ["v-table", "table"], ["v-overview", "overview"]]) {
      $(id).textContent = t(name === "map" ? "map" : name === "table" ? "table" : "overview");
      $(id).setAttribute("aria-pressed", view === name);
    }
    $("q").placeholder = t("search_all");
    $("q").setAttribute("aria-label", t("search_all"));
    // "N need attention": only in the Data tab of the app, and only when something does.
    const waiting = CAN.change && mode === "data" ? attentionList() : [];
    $("b-attention").hidden = !waiting.length;
    $("attention-text").textContent = waiting.length === 1 ? t("attention_one") : t("attention_n", { count: fmt(waiting.length) });
    // Export: Publish and Share as GeoPackage, only in the app.
    $("b-export").hidden = !CAN.change || !has;
    $("export-word").textContent = t("export");
    $("b-gear").title = t("gear"); $("b-gear").setAttribute("aria-label", t("gear"));
    $("b-lang").title = t("language"); $("b-lang").setAttribute("aria-label", t("language"));
    $("langlist").innerHTML = LANGUAGES.map(([code, name]) =>
      `<button type="button" role="menuitemradio" id="l-${code}" data-lang="${code}" lang="${code}" aria-checked="${lang === code}">${esc(name)}</button>`).join("");
    // The sun shows while the page is dark (a click makes it light), the moon while it is light.
    const switchTo = t(theme() === "dark" ? "theme_to_light" : "theme_to_dark");
    $("b-theme").title = switchTo; $("b-theme").setAttribute("aria-label", switchTo);
    $("b-help").title = t("help"); $("b-help").setAttribute("aria-label", t("help"));
    $("z-in").title = t("zoom_in"); $("z-in").setAttribute("aria-label", t("zoom_in"));
    $("z-out").title = t("zoom_out"); $("z-out").setAttribute("aria-label", t("zoom_out"));
    $("update-button").textContent = t("update_available");
    // The names beside the icons, seen only when they are folded into ☰ (0.17.0).
    $("n-theme").textContent = switchTo; $("n-lang").textContent = t("language");
    $("n-gear").textContent = t("gear"); $("n-help").textContent = t("help");
    $("n-search").textContent = t("search_open");
    $("b-more").title = t("more_menu"); $("b-more").setAttribute("aria-label", t("more_menu"));
    $("b-searchgo").title = t("search_open"); $("b-searchgo").setAttribute("aria-label", t("search_open"));
    $("b-searchx").title = t("search_close"); $("b-searchx").setAttribute("aria-label", t("search_close"));
    $("handle").title = t("panel_handle"); $("handle").setAttribute("aria-label", t("panel_handle"));
    // The hero: Map shows the map itself; Table and Overview a card over it, the map blurred behind.
    const over = has && view !== "map";
    $("hero").hidden = !over; $("veil").hidden = !over;
    $("zoom").hidden = over; $("attribution").hidden = over;
    if (over) { $("mapnote").hidden = true; $("basenote").hidden = true; }
    // The row along the top may have changed width (the language, the
    // count of "need attention", the collection): measure it again.
    measureBar();
  }
  // Export: the two ways a collection leaves the app (0.15.0; they were
  // part of the Collection menu): as a website, and as a GeoPackage file.
  function renderExportMenu() {
    const item = (action, label) => `<button type="button" role="menuitem" data-do="${action}">${esc(label)}</button>`;
    $("explist").innerHTML = [item("open-publish", t("menu_publish")), item("open-share", t("share"))].join("");
  }
  function renderAttention() {
    const label = { fill: t("fix_fill"), update: t("fix_update"), retry: t("fix_retry"), details: t("fix_details") };
    $("attlist").innerHTML = `<div class="head label">${esc(t("attention_title"))}</div>` + attentionList().map(({ row, fix, why }) =>
      `<div class="line" data-att="${esc(row.id)}"><span class="what"><b>${esc(title(row))}</b><small>${esc(why)}</small></span><button type="button" data-fix="${fix}" data-fix-id="${esc(row.id)}">${esc(label[fix])}</button></div>`).join("");
  }
  // Search: the datasets by their names and keywords, and places by name
  // (PDOK's place search; when it cannot be reached, only the datasets).
  let placeTimer = null, places = [], placeAsk = 0;
  function renderFound() {
    const text = $("q").value.trim().toLowerCase();
    if (text.length < 2) { $("found").hidden = true; return; }
    const sets = faces(listed().filter(row => (row.search + " " + title(row).toLowerCase()).includes(text))).slice(0, 6);
    const lines = [];
    if (sets.length) lines.push(`<div class="head label">${esc(t("found_data"))}</div>` + sets.map(row => `<button type="button" data-found="${esc(row.id)}"><i class="dot ${dotOf(row)}"></i>${esc(title(row))}</button>`).join(""));
    if (places.length) lines.push(`<div class="head label">${esc(t("found_places"))}</div>` + places.map((place, i) => `<button type="button" data-place="${i}">${esc(place.name)}</button>`).join(""));
    $("found").innerHTML = lines.join("") || `<div class="head soft">${esc(t("found_nothing"))}</div>`;
    $("found").hidden = false;
  }
  function findEverything() {
    renderFound();
    clearTimeout(placeTimer);
    const text = $("q").value.trim();
    if (text.length < 3) { places = []; return; }
    placeTimer = setTimeout(async () => {
      const asked = ++placeAsk;
      try {
        const answer = await fetch("https://api.pdok.nl/bzk/locatieserver/search/v3_1/free?rows=5&fl=weergavenaam,centroide_ll,type&fq=type:(woonplaats OR gemeente OR weg OR wijk OR buurt)&q=" + encodeURIComponent(text));
        const found = (await answer.json()).response?.docs || [];
        if (asked !== placeAsk) return;
        places = found.map(one => { const at = /POINT\(([\d.-]+) ([\d.-]+)\)/.exec(one.centroide_ll || ""); return at ? { name: one.weergavenaam, kind: one.type, at: [Number(at[1]), Number(at[2])] } : null; }).filter(Boolean);
      } catch (error) { places = []; }
      renderFound();
    }, 300);
  }

  // ------------------------------------------------------- the left card
  const dotOf = row => (row.state === "failed" ? "failed" : needsAttention(row) ? "attention" : row.state);
  // What stands at the end of a dataset's row: how much lies inside the
  // study area (protection: inside the frame), or why there is nothing yet.
  function countOf(row) {
    if (row.needs_account) return t("row_needs_account");
    if (row.state === "failed" && !row.tables.length) return t("row_failed");
    if (!harvested(row) && !row.tables.length) return row.kind === "view" ? t("row_view") : t("row_not_fetched");
    const p = profileOf(row.id);
    if (!hasShapes(row)) return row.count === null || row.count === undefined ? "" : fmt(row.count);
    if (!p || p.failed) return p?.failed ? "" : "…";
    return fmt(p.protection && p.frame ? p.frame.count : p.count);
  }
  const eyeOn = row => (isProtection(row) ? !protOff.has(levelOf(row)) : shown.has(row.id));
  const eyeButton = row => `<button type="button" class="eye" data-eye="${esc(row.id)}" aria-pressed="${eyeOn(row)}" title="${esc(t(eyeOn(row) ? "eye_hide" : "eye_show"))}" aria-label="${esc(t(eyeOn(row) ? "eye_hide" : "eye_show"))}: ${esc(title(row))}" ${hasShapes(row) || row.kind === "view" ? "" : "disabled"}>${eyeOn(row) ? ICON.eye : ICON.eyeOff}</button>`;
  // The grey of a protection level as a swatch: the ink at that level's strength over the ground.
  const protSwatch = row => `<i class="sw prot" style="background:color-mix(in srgb, var(--ink) ${Math.round(number("--p-" + levelOf(row)) * 100)}%, var(--map))"></i>`;
  function rowLine(row, withTick = false) {
    if (row.id === sel && !panel) return openedCard(row);
    return `<div class="drow ${harvested(row) ? "" : "off"}" data-id="${esc(row.id)}" tabindex="0" role="button">
      ${withTick && row.can_tick ? `<input type="checkbox" data-tick="${esc(row.id)}" ${row.ticked ? "checked" : ""} title="${esc(t("tick_label"))}" aria-label="${esc(t("tick_label"))}: ${esc(title(row))}">` : eyeButton(row)}
      ${isProtection(row) ? protSwatch(row) : ""}<span class="name">${esc(title(row))}</span><span class="count num">${esc(countOf(row))}</span><i class="dot ${dotOf(row)}" title="${esc(stateWord(row.state))}"></i></div>`;
  }
  const shortDay = iso => { if (!iso) return ""; const day = new Date(iso); return Number.isNaN(day.getTime()) ? "" : day.toLocaleDateString(lang === "nl" ? "nl-NL" : "en-GB", { day: "numeric", month: "short" }); };
  const areaWord = () => areaName() || t("the_area");
  // The legend of a dataset: its share per value as one bar, then every
  // value with its colour, the source's own word, the translation, and how
  // much there is, largest first. Rows without a value come last.
  function legendOf(row, p, column) {
    if (isNumberColumn(row.id, column)) {
      const about = p.numbers[column], cuts = about.breaks;
      const steps = [...cuts.map((cut, i) => `${i ? fmt(cuts[i - 1]) + " – " : "≤ "}${fmt(cut)}`), `> ${fmt(cuts[cuts.length - 1])}`];
      return `<div class="legend" style="margin-top:12px" data-legend="${esc(row.id)}">${steps.map((step, i) => `<div class="lrow"><i class="sw" style="background:var(--n-${Math.min(5, i + 1 + (5 - steps.length))});box-shadow:inset 0 0 0 1px var(--n-edge)"></i><span class="v">${esc(step)}</span></div>`).join("")}</div>`;
    }
    const kept = valuesOf(row.id, column); if (!kept) return "";
    const list = [...kept.values, ...(kept.empty.count ? [{ value: EMPTY_VALUE, ...kept.empty }] : [])];
    const sizeOf = one => (p.unit === "count" ? one.count : one.amount);
    const swatch = value => { const fill = valueColour(row.id, column, value); return `background:${fill}${isPale(fill) ? `;box-shadow:inset 0 0 0 1px ${edgeOf(fill)}` : ""}`; };
    return `<div class="sharebar" aria-hidden="true">${list.filter(one => sizeOf(one) > 0).map(one => `<i style="flex:${sizeOf(one)} 0 0;background:${valueColour(row.id, column, one.value)}"></i>`).join("")}</div>
      <div class="legend" data-legend="${esc(row.id)}">${list.map(one => { const words = valueWords(row.id, column, one.value); return `<div class="lrow"><i class="sw" style="${swatch(one.value)}"></i><span class="v">${esc(words.own)}</span><span class="tr">${esc(words.tr)}</span><span class="amount num">${esc(fmtAmount(sizeOf(one), p.unit))}</span></div>`; }).join("")}</div>`;
  }
  // A dataset without a column to colour it by: its named places when it has
  // them (the Natura 2000 areas), each with how much lies inside the frame.
  function placesLegend(row, p) {
    if (!p.places?.length) return "";
    const grey = isProtection(row) ? `color-mix(in srgb, var(--ink) ${Math.round(number("--p-" + levelOf(row)) * 100)}%, var(--map))` : markColour(row);
    return `<p class="facts1" style="margin:10px 0 6px">${esc(p.places_scope === "frame" ? t("places_frame", { count: fmt(p.frame.count), km: fmt((state.area?.buffer_metres || 0) / 1000) }) : t("places_inside", { area: areaWord() }))}</p>
      <div class="legend" data-legend="${esc(row.id)}">${p.places.map(place => `<div class="lrow"><i class="sw prot" style="background:${grey}"></i><span class="v">${esc(place.name)}</span><span class="tr"></span><span class="amount num">${esc(fmtAmount(place.amount, p.unit))}</span></div>`).join("")}</div>`;
  }
  function openedCard(row) {
    const p = profileOf(row.id), column = colourColumn(row.id);
    const description = row["about_" + lang] || row.about_en || "";
    const inside = p && !p.failed && p.has_shapes ? (p.protection && p.frame
      ? t("fact_frame", { count: fmtAmount(p.total, p.unit), area: areaWord() })
      : t("fact_inside", { count: fmt(p.count), area: areaWord() })) : "";
    const facts = [(row.owner || "").split(/ and |,/)[0].trim(), row.licence, inside, shortDay(row.date)].filter(Boolean);
    const others = versionsOf(row).filter(one => one.id !== row.id && one.tables.length);
    const notices = [];
    if (CAN.change && row.needs_account) notices.push(`<div class="notice warn">${esc(t("needs_account", { name: "GBIF" }))} <button type="button" class="linklike" data-do="open-accounts">${esc(t("open_accounts"))}</button></div>`);
    if (CAN.change && row.needs_area_update) notices.push(`<div class="notice warn">${esc(t("needs_area"))}</div>`);
    if (CAN.change && row.new_version) notices.push(`<div class="notice warn">${esc(t("new_version"))}</div>`);
    if (CAN.change && !harvested(row) && row["explanation_" + lang]) notices.push(`<div class="notice">${esc(row["explanation_" + lang])}</div>`);
    // A dataset you added yourself without an owner or licence: a warning, never a block (0.18.0).
    if (CAN.change && row.added && row.terms_missing?.length) notices.push(`<div class="notice warn" id="terms-missing">${esc(t("own_missing_terms"))} <button type="button" class="linklike" data-do="own-details">${esc(t("own_details"))}</button></div>`);
    let body = "";
    if (hasShapes(row)) {
      if (!p) body = `<p class="working" data-working="${esc(row.id)}">${esc(t("working_out"))}</p>`;
      else if (p.failed) body = `<p class="working badtext">${esc(p.failed)}</p>`;
      else {
        const offered = [...p.colour_columns, ...p.number_columns];
        if (offered.length) body += `<div class="colourby"><button type="button" data-do="colour-menu" aria-haspopup="listbox" aria-expanded="${colourMenu}"><span>${esc(t("colour_by"))} <b>${esc(column ? lower(columnLabel(row.id, column)) : t("colour_none"))}</b></span>${ICON.down}</button>
          ${colourMenu ? `<div class="menulist" role="listbox">${[...offered.map(name => [name, lower(columnLabel(row.id, name))]), ["", t("colour_none")]].map(([name, label]) => `<button type="button" role="option" data-colour-by="${esc(name)}" aria-selected="${name === (column || "")}" aria-checked="${name === (column || "")}">${esc(label)}</button>`).join("")}</div>` : ""}</div>`;
        body += defaultActs(row, p, column);
        body += column ? legendOf(row, p, column) : placesLegend(row, p);
      }
    }
    const canUpdate = CAN.change && ["harvested", "failed", "will_harvest", "supply_yourself"].includes(row.state);
    const download = CAN.download ? (row.download ? `<a class="button" href="${esc(row.download.file)}" download>${esc(t("download"))}</a>` : "")
      : row.shareable ? `<button type="button" data-do="download-one">${esc(t("download"))}</button>` : "";
    return `<div class="opened" data-opened="${esc(row.id)}">
      <div class="title">${eyeButton(row)}<h2>${esc(title(row))}</h2>${row.tag ? `<span class="tag">${esc(row.tag)}</span>` : ""}<span class="grow"></span><i class="dot ${dotOf(row)}" title="${esc(stateWord(row.state))}"></i></div>
      <div class="inner">
        ${description ? `<p class="about">${esc(description)}</p>` : ""}
        <p class="facts1">${facts.map(esc).join(" · ")}</p>
        ${others.length ? `<p class="also">${esc(t("also_versions"))} ${others.reverse().map(one => `<button type="button" class="linklike" data-version="${esc(one.id)}">${esc(one.year || one.version || title(one))}</button>`).join(" · ")}</p>` : ""}
        ${notices.join("")}${body}
        <div class="acts">${canUpdate ? `<button type="button" data-do="update-one">${ICON.update}${esc(t(harvested(row) ? "update" : "fetch"))}</button>` : ""}<button type="button" data-do="open-about">${esc(t("about"))}</button>${download}${CAN.change && row.added ? `<button type="button" data-do="own-details" id="own-details">${esc(t("own_details"))}</button><button type="button" data-do="own-remove" id="own-remove">${esc(t("own_remove"))}</button>` : ""}</div>
      </div></div>`;
  }
  // Keep as default and Back to automatic (the app only, 0.16.0), under
  // Colour by. Keep as default shows when the choice differs from what the
  // dataset shows by default (the catalogue's column, else the app's
  // guess); Back to automatic when the catalogue names a column. Both write
  // one cell of catalogue.csv (the dataset's colour_by) and make the profile
  // again; the change in the collection is the owner's to commit.
  function defaultActs(row, p, column) {
    if (!CAN.change || !p.views) return "";        // the app only, where the data is always current
    const keep = !!column && column !== (p.colour_by || null);
    const back = p.colour_by_from === "catalogue";
    if (!keep && !back) return "";
    return `<div class="defaultacts" id="default-acts">${keep ? `<button type="button" class="linklike" data-do="keep-colour" id="keep-colour">${esc(t("keep_default"))}</button>` : ""}${keep && back ? " · " : ""}${back ? `<button type="button" class="linklike" data-do="auto-colour" id="auto-colour">${esc(t("back_automatic"))}</button>` : ""}</div>`;
  }
  async function keepColour(automatic) {
    const id = sel, column = automatic ? "" : colourColumn(id);
    if (!id || (!automatic && !column)) return;
    try { await send("/colour-by", { id, column }); }
    catch (error) { stripMessage(error.message, "bad"); return; }
    delete colourChoice[id]; remember("nb-colour-by", colourChoice);
    delete profiles[id]; rowsPage = null;
    stripMessage(t(automatic ? "back_automatic_done" : "keep_default_done", { file: "catalogue.csv" }), "ok");
    renderLeft(); renderHero(); loadProfile(id);
  }
  // The datasets "Fetch the N ticked" fetches: ticked, applying to the
  // study area and never fetched (state will_harvest), and not waiting for
  // an account (that is "need attention"). Failed ones are retried from
  // "need attention"; map services are shown, never stored. The server
  // fetches exactly these (website/viewer.py, fetch_new_ids).
  let ticking = Promise.resolve(), ticksWaiting = 0;     // the ticks still being saved
  const waitingToFetch = () => listed().filter(row => row.state === "will_harvest" && row.ticked && row.can_tick && !row.needs_account);
  // The foot of the Data panel in the app: the three ways the data is kept up to date.
  function dataActions() {
    const waiting = waitingToFetch().length;
    const changed = rows.filter(row => !row.analysis && (row.new_version || row.needs_area_update)).length;
    return `<div class="foot acts dataacts" id="data-actions">
      ${waiting ? `<button type="button" class="main" data-do="fetch-new" id="fetch-new">${ICON.update}${esc(t("fetch_new_button", { count: fmt(waiting) }))}</button>` : ""}
      <button type="button" data-do="update-changed" id="update-changed">${esc(t("update_changed"))}${changed ? ` <span class="flag" id="update-changed-count">${fmt(changed)}</span>` : ""}</button>
      <button type="button" data-do="check-all" id="check-all">${esc(t("check"))}</button></div>`;
  }
  function renderData() {
    const all = listed();
    const mine = faces(all.filter(row => harvested(row) || needsAttention(row)));
    const rest = all.filter(row => !harvested(row) && !needsAttention(row) && !versionsOf(row).some(harvested));
    const harvestedCount = all.filter(harvested).length;
    const groupOf = row => (isProtection(row) ? "protection" : row.group);
    const order = ["protection", ...groupOrder()];
    const groups = [...new Set(mine.map(groupOf))].sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99));
    // Protection comes last: it frames the data, it is not the subject.
    groups.sort((a, b) => (a === "protection") - (b === "protection"));
    const word = group => (group === "protection" ? t("group_protection") : groupWord(group));
    const body = groups.map(group => `<div class="group label">${esc(word(group))}</div>` + mine.filter(row => groupOf(row) === group).map(row => rowLine(row)).join("")).join("");
    const more = rest.length ? `<div class="more"><button type="button" data-do="more" aria-expanded="${showMore}">${esc(t("more_datasets", { count: fmt(rest.length) }))} ${showMore ? ICON.down : ICON.right}</button></div>
      ${showMore ? `<div class="morelist">${rest.map(row => rowLine(row, CAN.change)).join("")}</div>` : ""}` : "";
    // The app's foot is made of actions and stays pinned. The website's foot
    // (the links and the date) is read once, at the end: it sits inside the
    // scrolling list, after the last dataset and "More datasets" (0.18.0).
    const foot = CAN.change ? dataActions() : "";
    const listFoot = FILES ? `<div class="listfoot" id="list-foot"><button type="button" class="linklike" data-do="open-fit">${esc(t("fit_button"))}</button><button type="button" class="linklike" data-do="open-setup">${esc(t("setup_button"))}</button>
      ${state?.download_all ? `<a href="${esc(state.download_all.file)}" download>${esc(t("download_all"))} (${bytes(state.download_all.bytes)})</a>` : ""}
      ${state?.published ? `<span>${esc(t("published_on", { date: state.published }))}</span>` : ""}</div>` : "";
    // Add data (0.18.0): the app only; the same as dropping a file on the Data tab.
    const addData = CAN.change && state?.collection ? `<button type="button" class="pill adddata" data-do="own-add" id="own-add" title="${esc(t("own_add_about"))}">+ ${esc(t("own_add"))}</button>` : "";
    $("left").innerHTML = `<div class="scroll"><div class="cardhead"><h1>${esc(t("your_data"))}</h1>${addData}<span class="grow"></span><span class="soft small num" id="harvested-count">${esc(t("n_of_m", { n: fmt(harvestedCount), m: fmt(dataRows().length) }))}</span></div>
      ${!hasArea && CAN.change ? `<div class="notice" style="margin:0 22px 8px">${esc(t("no_area"))} <button type="button" class="linklike" data-do="open-area">${esc(t("choose_area"))}</button></div>` : ""}
      ${FILES ? `<p class="intro">${esc(t("files_intro"))}</p>` : ""}
      ${body || `<p class="intro">${esc(t("nothing_harvested"))}</p>`}${more}${listFoot}</div>${foot}`;
  }


  // ------------------------------------------------------ the Analysis tab
  // The Analysis tab follows the Data tab (0.15.0):
  //
  //   the sidebar     where you choose: the analyses as a list, like the
  //                   datasets; the planned ones greyed, with "next" or
  //                   "later"
  //   the small card  the chosen one, summarised: its question, its result
  //                   (the class bar and the amounts), when it was made, the
  //                   profile picker (app) and its buttons: Run (app),
  //                   Settings, What it can't tell
  //   the views       where you look: Map; Table (the result's rows);
  //                   Overview (the result, "before and now" in the app,
  //                   two profiles side by side); and Settings, a large
  //                   card over the blurred map like Table and Overview
  //
  // The page knows no analysis by name. Everything below is drawn from the
  // card's answer (website/analysis.py), which has the same parts for
  // every analysis: the question; the result as classes, each with its
  // name, colour, amount, unit and count; "made from"; the settings in
  // groups, each group with general extra blocks (a list, a table) and
  // each field saying when it is shown; what it can't tell; the profiles.
  //
  // In the app a control saves its change at once; Run then works the
  // analysis out (change, Run, look: the map does not follow every
  // change). Published, the same settings are shown locked, with the
  // values the result was made with.
  const hasResult = row => (FILES ? row.tables.length > 0 : (row.profiles_with_result || []).includes(profileFor(row.id)));
  const num = (value, places = 1) => (value === null || value === undefined ? "–" : Number(value).toLocaleString(lang === "nl" ? "nl-NL" : "en-GB", { maximumFractionDigits: places }));
  // Analyses that are planned but not built yet: named, so the plan shows; they cannot be chosen.
  // Core areas (0.19.0) was "roles"; connections came in 0.20.0; overlap
  // across profiles (0.21.0) is step one of the GES map; GES zones come next.
  // 0.22.0: the GES map replaced the planned item "GES zones"; nothing is planned in the list now.
  const PLANNED = [];
  const anLocked = () => !CAN.change || !!details[ana]?.locked;
  // A count in the analysis's own words ("4 areas"): the card says how.
  const countText = (d, count) => ((Number(count) === 1 && d?.count_label_one) || d?.count_label || "{count}").replaceAll("{count}", fmt(count));
  // A class's name and colour on the map and in the Table: from the run's classes.
  const classOf = (id, value) => (details[id]?.run?.classes || []).find(one => one.id === value) || null;
  // A result's classes as one bar and a list: colour, name, amount, count.
  // An analysis whose classes are layers that may overlap (the GES map,
  // 0.22.0) gets no bar: a bar would add them up.
  function classesBlock(d, classes, id = "") {
    if (!classes?.length) return "";
    const bar = d?.layers_overlap ? "" : `<div class="classbar" aria-hidden="true">${classes.map(one => `<i style="flex:${Number(one.amount) || 0} 0 0;background:var(${esc(one.colour)})"></i>`).join("")}</div>`;
    return `${bar}
      <div class="classes"${id ? ` id="${id}"` : ""}>${classes.map(one => `<i class="sw" style="background:var(${esc(one.colour)})"></i><span>${esc(one.name)}</span><b class="num">${num(one.amount, 0)} ${esc(one.unit)}</b><span class="soft num">${esc(countText(d, one.count))}</span>`).join("")}</div>`;
  }

  // The sidebar: every analysis, the chosen one opened as its small card.
  function renderAnalysis() {
    const analyses = rows.filter(row => row.analysis);
    const lines = analyses.map(one => (one.id === ana ? analysisCard(one)
      : `<div class="drow" data-analysis="${esc(one.id)}" tabindex="0" role="button"><span class="name">${esc(title(one))}</span><i class="dot ${hasResult(one) ? "harvested" : "will_harvest"}"></i></div>`)).join("");
    const planned = PLANNED.map(([name, when]) => `<div class="drow off planned" aria-disabled="true"><span class="name">${esc(t("planned_" + name))}</span><span class="count">${esc(t("planned_" + when))}</span></div>`).join("");
    $("left").innerHTML = `<div class="scroll"><div class="cardhead"><h1>${esc(t("an_list"))}</h1></div><div class="anlist" id="an-list">${lines}${planned}</div></div>`;
  }
  // The small card: what the chosen analysis asks and found, and what you can do with it.
  function analysisCard(row) {
    const d = details[row.id];
    let body = `<p class="working">${esc(t("loading"))}</p>`;
    if (d?.audit_problem) body = `<p class="working badtext">${esc(d.audit_problem)}</p>`;
    else if (d?.analysis) {
      const locked = anLocked(), run = d.run, area = areaName();
      const result = !run ? `<p class="soft" id="an-not-run">${esc(t("an_not_run"))}</p>` : classesBlock(d, run.classes, "an-classes");
      const made = run ? t("an_made", { date: day(run.run_at), profile: d.profile_title || d.profile, seconds: num(run.seconds, 0), mark: run.settings_mark }) : "";
      // The profiles; grouped (town, landscape, network) when the analysis groups them,
      // the network ones greyed: kept for the network analysis, shown but not run.
      const option = one => `<option value="${esc(one.id)}" ${one.id === d.profile ? "selected" : ""} ${one.disabled ? 'class="off"' : ""}>${esc(one.title)}${one.disabled ? ` (${esc(one.disabled_note)})` : one.has_result ? "" : ` (${esc(t("an_profile_no_result"))})`}</option>`;
      const list = d.profiles || [];
      const options = list.some(one => one.group) ? [...new Set(list.map(one => one.group))].map(group => { const these = list.filter(one => one.group === group); return `<optgroup label="${esc(these[0].group_title || group)}">${these.map(option).join("")}</optgroup>`; }).join("") : list.map(option).join("");
      // Overlap (0.21.0) counts all profiles at once: no picker. Published
      // (0.23.0), the picker offers the profiles that went online.
      const canPick = !locked || (FILES && list.length > 1);
      const picker = !canPick || d.needs_files || !list.length ? "" : `<label class="profilerow"><span class="soft small">${esc(t("an_profile"))}</span><select id="an-profile" aria-label="${esc(t("an_profile"))}">${options}</select></label>`;
      // Lines under the result: values without a source, and what the result can't hold.
      const lines = [...(run?.lines || []), ...(d.lines || [])];
      const linesBlock = lines.length ? `<div class="an-lines" id="an-lines">${lines.map(line => `<p class="small soft">${esc(line)}</p>`).join("")}</div>` : "";
      const download = CAN.download && row.download ? `<a class="button" href="${esc(row.download.file)}" download>${esc(t("download"))}</a>` : "";
      if (d.needs_files) {
        // A collection from before 0.19.0: core areas needs two files, added only when asked.
        body = `<p class="question" id="an-question">${esc(d.question)}</p>
          <div class="notice" id="an-needs-files">${esc(d.needs_files_text || "")}</div>
          ${locked ? "" : `<div class="acts"><button type="button" class="main" data-do="an-add-files">${esc(t("an_add_files"))}</button></div>`}`;
        return `<div class="opened an" data-opened="${esc(row.id)}">
      <div class="title"><h2 id="an-title">${esc(title(row))}</h2><span class="grow"></span><i class="dot will_harvest"></i></div>
      <div class="inner">${body}</div></div>`;
      }
      // The result's label says what its numbers count (0.22.0): a card whose
      // counts follow the surroundings switch (uses_around) says "the whole
      // study area" when it is on; the other cards always count the area itself.
      body = `<p class="question" id="an-question">${esc(d.question)}</p>
        ${picker}
        ${d.stale && !locked ? `<div class="notice warn" id="an-stale">${esc(t("an_stale"))}</div>` : ""}
        <div class="part"><span class="label">${esc(d.uses_around && showAround ? t("an_result_whole") : area ? t("an_result_inside", { area }) : t("an_h_result"))}</span>${result}</div>
        ${mapSwitches(d)}
        ${linesBlock}
        ${run ? `<p class="soft small" id="an-made" title="${esc(made)}">${esc(t("an_ran", { date: shortDay(run.run_at) }))}</p>` : ""}
        ${d.problem && !locked ? `<p class="badtext small" id="an-problem">${esc(d.problem)}</p>` : ""}
        <div class="acts">${locked ? "" : `<button type="button" class="main" data-do="an-run" ${d.problem ? "disabled" : ""}>${esc(d.run_label || (run ? t("an_run_again") : t("an_run")))}</button>`}<button type="button" data-do="an-settings" aria-pressed="${view === "settings"}">${esc(t("an_settings"))}</button><button type="button" data-do="open-limits">${esc(t("an_cant_tell"))}</button>${download}</div>`;
    }
    return `<div class="opened an" data-opened="${esc(row.id)}">
      <div class="title"><h2 id="an-title">${esc(title(row))}</h2>${d?.step ? `<span class="tag" id="an-step">${esc(d.step)}</span>` : ""}<span class="grow"></span><i class="dot ${hasResult(row) ? "harvested" : "will_harvest"}"></i></div>
      <div class="inner">${body}</div></div>`;
  }

  // The map's switches on the small card (0.21.0): the surroundings, for
  // every analysis; and an analysis's own layers when it has several.
  function mapSwitches(d) {
    const one = (attrs, on, label) => `<label class="an-switch"><input type="checkbox" role="switch" ${attrs} ${on ? "checked" : ""}><span>${esc(label)}</span></label>`;
    return `<div class="an-switches" id="an-switches">${one('data-do="an-around" id="an-around"', showAround, t("an_surroundings"))}${(d.parts || []).map(part => one(`data-do="an-part" data-part="${esc(part.id)}"`, !partsOff.has(part.id), part.label)).join("")}</div>`;
  }
  // Settings: a large card over the blurred map. Made from, the settings
  // in groups named as questions (one open at a time), Save as and Reset.
  function renderAnalysisSettings() {
    const hero = $("hero"), row = rowOf(ana), d = details[ana];
    const head = `<div class="herohead"><h1 id="an-settings-title">${esc(t("an_settings"))} · ${esc(row ? title(row) : "")}</h1>
      <span class="soft">${esc(d?.analysis ? t("an_choices_profile", { profile: d.profile_title || d.profile }) : "")}</span>
      <span class="tools"><button type="button" class="icon x" data-do="an-settings-close" aria-label="${esc(t("close"))}" title="${esc(t("close"))}">${ICON.close}</button></span></div>`;
    if (!d?.analysis) { hero.innerHTML = head + `<div class="herobody"><p class="empty">${esc(d?.audit_problem || t("loading"))}</p></div>`; return; }
    if (d.needs_files) { hero.innerHTML = head + `<div class="herobody an-settings"><div class="notice" id="an-needs-files-settings">${esc(d.needs_files_text || "")}</div>${anLocked() ? "" : `<div class="acts"><button type="button" class="main" data-do="an-add-files">${esc(t("an_add_files"))}</button></div>`}</div>`; return; }
    const locked = anLocked();
    const groups = (d.groups || []).map(group => {
      const open = openGroup === group.id;
      const inside = !open ? "" : (group.about ? `<p class="soft small">${esc(group.about)}</p>` : "")
        + (group.extras || []).filter(one => one.kind === "list").map(extraBlock).join("")
        + group.entries.map(entry => entryBox(entry, locked)).join("")
        + (group.extras || []).filter(one => one.kind !== "list").map(extraBlock).join("");
      const changed = group.entries.some(entry => entry.fields.some(one => one.changed));
      return `<section data-an-group-box="${esc(group.id)}"><button type="button" class="choice" data-an-group="${esc(group.id)}" aria-expanded="${open}"><span>${esc(group.question)}${changed && !locked ? ` <span class="flag warn">${esc(t("an_changed_mark"))}</span>` : ""}</span><span class="sum">${esc(group.summary)}</span>${ICON.right}</button>
        ${open ? `<div class="an-inside">${inside}</div>` : ""}</section>`;
    }).join("");
    // Profiles: "Save as" and "Reset" only in the app; the picker is on the small card.
    const saving = locked ? `<p class="soft small" id="an-locked">${esc(t("an_locked"))}</p>` : d.can_save === false ? "" : `<details class="an-kinds" id="an-saving"><summary>${esc(t("an_save_as"))}</summary><p class="soft small" style="margin:4px 0 6px">${esc(t("an_save_hint"))}</p>
        <div class="pair"><input type="text" id="an-save-name" autocomplete="off" maxlength="60" placeholder="${esc(t("an_save_name"))}" aria-label="${esc(t("an_save_as"))}"><button type="button" data-do="an-save">${esc(t("an_save"))}</button></div>
        <p class="small badtext" id="an-save-err"></p>
        ${d.profile === "general" && d.changed ? `<p class="small soft" style="margin:8px 0 4px">${esc(t("an_changed_count", { count: d.changed }))}</p><button type="button" data-do="an-reset">${esc(t("an_reset_general"))}</button>` : ""}</details>`;
    const keep = $("hero").querySelector(".herobody")?.scrollTop || 0;
    hero.innerHTML = head + `<div class="herobody an-settings">
      ${d.stale && !locked ? `<div class="notice warn" id="an-stale-settings">${esc(t("an_stale"))}</div>` : ""}
      ${(d.warnings || []).length && !locked ? `<div class="notice warn" id="an-warnings"><b>${esc(t("an_check"))}</b><br>${d.warnings.map(esc).join("<br>")}</div>` : ""}
      <div class="part"><span class="label">${esc(t("made_from"))}</span><div class="chips" id="an-made-from">${(d.data || []).map(one => { const from = rowOf(one.id); return `<button type="button" data-made-from="${esc(one.id)}"><i class="dot ${from ? dotOf(from) : ""}"></i>${esc(from ? title(from) : one.title)}</button>`; }).join("")}</div></div>
      <div class="part"><span class="label">${esc(t("an_h_choices"))}</span><p class="small badtext" id="an-err" style="margin:0"></p><div class="an-groups">${groups}</div>${saving}</div></div>`;
    hero.querySelector(".herobody").scrollTop = keep;
    document.body.dataset.anSettings = ana;
  }
  // A group's extra block: a list of sentences, or a table that opens on a click.
  function extraBlock(block) {
    if (block.kind === "list") return `<div class="box an-extra"><b>${esc(block.title)}</b><ul class="an-list">${(block.lines || []).map(line => `<li>${esc(line)}</li>`).join("")}</ul></div>`;
    return `<details class="an-kinds an-extra"><summary>${esc(block.title)}</summary>${block.hint ? `<p class="soft small">${esc(block.hint)}</p>` : ""}
      <table><tbody>${(block.rows || []).map(one => `<tr><td>${esc(one.cells[0])}${one.sub ? `<br><span class="soft small">${esc(one.sub)}</span>` : ""}</td>${one.cells.slice(1).map(cell => `<td class="small">${String(cell).split("\n").map(esc).join("<br>")}</td>`).join("")}</tr>`).join("")}</tbody></table></details>`;
  }
  function control(entry, one, locked) {
    const mark = `data-an-setting="${esc(entry.id)}" data-an-key="${esc(one.key)}"`, off = locked || one.read_only ? "disabled" : "";
    const named = one.label ? `<span class="an-name">${esc(one.label)}</span>` : "";
    // A value that is a list or a table of numbers is shown as words (0.19.0).
    if (one.kind === "text")
      return `<span class="an-text">${named}<span>${esc(one.value)}</span></span>`;
    if (one.kind === "switch")
      return `<label class="an-switch">${named}<input type="checkbox" role="switch" ${mark} ${one.value ? "checked" : ""} ${off} aria-label="${esc(one.label || entry.label)}"><span>${esc(one.value ? t("an_yes") : t("an_no"))}</span></label>`;
    if (one.kind === "pick")
      return `<label class="an-pick">${named}<select ${mark} ${off} aria-label="${esc(one.label || entry.label)}">${one.choices.map(c => `<option value="${esc(c.value)}" ${c.value === one.value ? "selected" : ""}>${esc(c.label)}</option>`).join("")}</select></label>`;
    if (one.kind === "ticks")
      return `<div class="an-ticks">${one.choices.map(c => `<label><input type="checkbox" ${mark} data-an-tick="${esc(c.value)}" ${one.value.includes(c.value) ? "checked" : ""} ${off}><span>${esc(c.label)}</span></label>`).join("")}</div>`;
    const unit = one.unit ? t("an_unit_" + one.unit) : "";
    return `<label class="an-number">${named}<input type="number" ${mark} value="${esc(one.value)}" ${one.low !== null && one.low !== undefined ? `min="${one.low}"` : ""} ${one.high !== null && one.high !== undefined ? `max="${one.high}"` : ""} step="${one.whole ? 1 : "any"}" ${off} aria-label="${esc(one.label || entry.label)}"><span>${esc(unit)}</span></label>`;
  }
  // Is a field shown? The card says when: only while another field of the
  // same setting has one of the values "in", or none of "not_in".
  function fieldShown(entry, one) {
    const when = one.show_when; if (!when) return true;
    const value = entry.fields.find(other => other.key === when.key)?.value;
    if (when.in) return when.in.includes(value);
    if (when.not_in) return !when.not_in.includes(value);
    return true;
  }
  // Where a value comes from (0.19.0): a small label, "from source", "derived"
  // or "no source yet", and the source's title as a link. The page decides the
  // label itself when the card says nothing (a card published before 0.19.0):
  // a value that does not say where it comes from has no source yet.
  function basisLabel(entry) {
    const basis = entry.basis || "no_source";
    return `<span class="flag basis ${basis === "no_source" ? "warn" : ""}" data-basis="${esc(basis)}">${esc(t("an_basis_" + basis))}</span>`;
  }
  function sourceLine(entry) {
    const source = entry.source; if (!source) return "";
    const named = source.link ? `<a href="${esc(source.link)}" target="_blank" rel="noopener">${esc(source.title)}</a>` : esc(source.title);
    return `<p class="small an-source"><span class="soft">${esc(t("an_source"))}</span> ${named}${entry.where ? ` · ${esc(entry.where)}` : ""}</p>`;
  }
  function entryBox(entry, locked) {
    const changed = entry.fields.some(one => one.changed);
    const fields = entry.fields.filter(one => fieldShown(entry, one));
    const backWord = entry.back_label || t("an_back");
    const canBack = changed && !locked && !entry.read_only && (entry.back === undefined || entry.back === "table");
    return `<div class="an-entry ${changed && !locked ? "changed" : ""}" data-an-entry="${esc(entry.id)}">
      <div class="an-head"><b>${esc(entry.label)}</b>${basisLabel(entry)}${changed && !locked ? `<span class="flag warn">${esc(t("an_changed_mark"))}</span>` : ""}</div>
      ${entry.about ? `<p class="soft small">${esc(entry.about)}</p>` : ""}
      ${fields.length ? `<div class="an-controls">${fields.map(one => control(entry, one, locked)).join("")}</div>` : ""}
      ${entry.reason ? `<p class="small an-reason"><span class="soft">${esc(t("an_reason"))}</span> ${esc(entry.reason)}</p>` : ""}
      ${sourceLine(entry)}
      ${canBack ? `<button type="button" class="quiet small" data-an-back="${esc(entry.id)}">↺ ${esc(backWord)}</button>` : ""}</div>`;
  }

  // Overview of an analysis: the result; in the app also "before and now"
  // and two profiles side by side. The two profiles' areas are different
  // shapes, so they are compared per class, never area by area.
  let compare = { a: null, b: null };
  function renderAnalysisOverview() {
    const hero = $("hero"), row = rowOf(ana), d = details[ana];
    // An analysis may name its own subtitle (overlap, 0.21.0: all profiles, Assen or the whole area).
    const head = `<div class="herohead"><h1>${esc(row ? title(row) : "")}</h1><span class="soft" id="an-ov-sub">${esc(d?.analysis ? (d.overview_sub || t("an_ov_sub", { profile: d.profile_title || d.profile, area: areaWord() })) : "")}</span></div>`;
    if (!d?.analysis) { hero.innerHTML = head + `<div class="herobody"><p class="empty">${esc(d?.audit_problem || t("loading"))}</p></div>`; return; }
    const run = d.run, tiles = [];
    tiles.push(tile({ title: t("an_h_result"), kindof: t("an_ov_classes"), sub: run ? t("an_ran", { date: shortDay(run.run_at) }) : "",
      body: `<div class="chart col" id="an-ov-result">${run ? classesBlock(d, run.classes) + (run.total ? `<p class="soft small" style="margin:8px 0 0">${esc(t("an_total"))}: ${num(run.total.amount, 0)} ${esc(run.total.unit)} · ${esc(countText(d, run.total.count))}</p>` : "") + [...(run.lines || []), ...(d.lines || [])].map(line => `<p class="soft small" style="margin:6px 0 0">${esc(line)}</p>`).join("") : `<p class="soft">${esc(t("an_not_run"))}</p>`}</div>` }, 'data-an-tile="result"'));
    // Before and now: only in the app, where runs are made.
    if (!anLocked() && run?.previous_classes?.length) {
      const before = run.previous_classes, now = run.classes;
      const lines = now.map(one => { const was = before.find(b => b.id === one.id) || {}; return `<tr><td><i class="sw" style="background:var(${esc(one.colour)})"></i> ${esc(one.name)}</td><td class="num">${num(was.amount, 0)}</td><td class="num">${num(one.amount, 0)}</td><td class="num">${fmt(was.count ?? 0)}</td><td class="num">${fmt(one.count)}</td></tr>`; }).join("");
      const sum = (list, key) => list.reduce((total, one) => total + (Number(one[key]) || 0), 0);
      const unit = now[0]?.unit || "";
      tiles.push(tile({ title: t("an_changed_title"), kindof: t("an_ov_change"), sub: "",
        body: `<table class="an-table an-change" id="an-change"><thead><tr><th></th><th class="num">${esc(t("an_before"))} (${esc(unit)})</th><th class="num">${esc(t("an_now"))} (${esc(unit)})</th><th class="num">${esc(t("an_before"))}</th><th class="num">${esc(t("an_now"))}</th></tr></thead>
          <tbody>${lines}<tr class="total"><td>${esc(t("an_total"))}</td><td class="num">${num(sum(before, "amount"), 0)}</td><td class="num">${num(sum(now, "amount"), 0)}</td><td class="num">${fmt(sum(before, "count"))}</td><td class="num">${fmt(sum(now, "count"))}</td></tr></tbody></table>` }, 'data-an-tile="change"'));
    }
    // Two profiles side by side: only in the app (published, there is one profile).
    if (!anLocked() && !d.no_compare) {
      const done = (d.profiles || []).filter(one => one.has_result);
      if (done.length >= 2) {
        if (!done.some(one => one.id === compare.a)) compare.a = done.find(one => one.id === d.profile)?.id || done[0].id;
        if (!done.some(one => one.id === compare.b) || compare.b === compare.a) compare.b = done.find(one => one.id !== compare.a).id;
        const pickOf = side => `<select data-compare="${side}" aria-label="${esc(t("an_compare_" + side))}">${done.map(one => `<option value="${esc(one.id)}" ${one.id === compare[side] ? "selected" : ""}>${esc(one.title)}</option>`).join("")}</select>`;
        const A = done.find(one => one.id === compare.a), B = done.find(one => one.id === compare.b);
        const ids = [...new Set([...A.classes, ...B.classes].map(one => one.id))];
        const cell = (list, id, key) => { const one = list.find(c => c.id === id); return one ? (key === "amount" ? num(one.amount, 0) : fmt(one.count)) : "–"; };
        const named = id => [...A.classes, ...B.classes].find(one => one.id === id);
        const unit = A.classes[0]?.unit || "";
        const show = one => `<button type="button" data-show-profile="${esc(one.id)}">${esc(t("an_show_on_map"))}</button>`;
        tiles.push(tile({ title: t("an_compare_title"), kindof: t("an_ov_compare"), sub: t("an_compare_sub"),
          body: `<div class="an-compare" id="an-compare"><div class="pair">${pickOf("a")}${pickOf("b")}</div>
            <table class="an-table"><thead><tr><th></th><th class="num">${esc(A.title)} (${esc(unit)})</th><th class="num">${esc(t("an_count"))}</th><th class="num">${esc(B.title)} (${esc(unit)})</th><th class="num">${esc(t("an_count"))}</th></tr></thead>
              <tbody>${ids.map(id => `<tr><td><i class="sw" style="background:var(${esc(named(id).colour)})"></i> ${esc(named(id).name)}</td><td class="num">${cell(A.classes, id, "amount")}</td><td class="num">${cell(A.classes, id, "count")}</td><td class="num">${cell(B.classes, id, "amount")}</td><td class="num">${cell(B.classes, id, "count")}</td></tr>`).join("")}
              <tr class="total"><td>${esc(t("an_total"))}</td><td class="num">${num(A.total?.amount, 0)}</td><td class="num">${fmt(A.total?.count)}</td><td class="num">${num(B.total?.amount, 0)}</td><td class="num">${fmt(B.total?.count)}</td></tr></tbody></table>
            <div class="acts"><span class="soft small">${esc(A.title)}</span>${show(A)}<span class="soft small">${esc(B.title)}</span>${show(B)}</div></div>` }, 'data-an-tile="compare"'));
      } else tiles.push(tile({ title: t("an_compare_title"), kindof: t("an_ov_compare"), sub: "", body: `<p class="soft" id="an-compare-none">${esc(t("an_compare_none"))}</p>` }, 'data-an-tile="compare"'));
    }
    // An analysis's own blocks (connections, 0.20.0): a list of sentences or
    // a small table each, drawn without knowing the analysis.
    for (const block of run?.overview || []) {
      const body = block.table ? `<table class="an-table" data-an-block-table="${esc(block.id)}"><thead><tr>${block.table.head.map((cell, i) => `<th${i ? ' class="num"' : ""}>${esc(cell)}</th>`).join("")}</tr></thead><tbody>${block.table.rows.map(cells => `<tr>${cells.map((cell, i) => `<td${i ? ' class="num"' : ""}>${esc(cell)}</td>`).join("")}</tr>`).join("")}</tbody></table>`
        : `<ul class="an-list">${(block.lines || []).map(line => `<li class="small">${esc(line)}</li>`).join("")}</ul>`;
      tiles.push(tile({ title: block.title, kindof: "", sub: block.sub || "", body: `<div id="an-ov-${esc(block.id)}">${body}</div>` }, `data-an-tile="${esc(block.id)}"`));
    }
    hero.innerHTML = head + `<div class="herobody"><div class="tiles an-ov" id="tiles">${tiles.join("")}</div></div>`;
    document.body.dataset.overview = ana;
  }

  let jobJustRan = false;
  async function analysisSend(path, values) {
    const answer = await send("/analysis" + path, { id: ana, profile, ...values });
    if (answer.stamp) lastStamp = answer.stamp;      // our own change: not "changed elsewhere"
    if (answer.profile && answer.profile !== profile) setProfile(answer.profile);
    if (answer.card) { details[ana] = answer.card; details[ana].language = lang; }
    jobJustRan = false;
    renderLeft(); renderHero();
    return answer;
  }
  function setProfile(name) {
    profile = name;
    if (ana) anProfiles[ana] = name;
    try {
      localStorage.setItem("nb-profiles", JSON.stringify(anProfiles));
      if (ana === "habitat_quality" || !ana) localStorage.setItem("nb-profile", name);
    } catch (e) { /* no storage */ }
  }
  async function changeSetting(el) {
    const d = el.dataset, detail = details[ana];
    const entry = detail?.groups?.flatMap(group => group.entries).find(one => one.id === d.anSetting);
    const one = entry?.fields.find(field => field.key === d.anKey);
    if (!one) return;
    let value;
    if (one.kind === "switch") value = el.checked;
    else if (one.kind === "ticks") value = one.choices.map(c => c.value).filter(v => (v === d.anTick ? el.checked : one.value.includes(v)));
    else if (one.kind === "number") { value = Number(el.value); if (el.value === "" || !Number.isFinite(value)) { el.value = one.value; return; } }
    else value = el.value;
    try {
      await analysisSend("/setting", { setting: entry.id, key: one.key, value });
      // Keep the keyboard where it was.
      const again = document.querySelector(`[data-an-setting="${CSS.escape(entry.id)}"][data-an-key="${CSS.escape(one.key)}"]${d.anTick ? `[data-an-tick="${CSS.escape(d.anTick)}"]` : ""}`);
      if (again) again.focus();
    } catch (error) { renderHero(); if ($("an-err")) $("an-err").textContent = error.message; }
  }
  async function backToStart(id) {
    const entry = details[ana]?.groups?.flatMap(group => group.entries).find(one => one.id === id);
    if (!entry) return;
    // The app's whole table back, with its source (0.19.0, core areas).
    if (entry.back === "table") {
      try { await analysisSend("/back", { setting: id }); } catch (error) { renderHero(); if ($("an-err")) $("an-err").textContent = error.message; }
      return;
    }
    try { for (const one of entry.fields.filter(field => field.changed)) await analysisSend("/setting", { setting: id, key: one.key, value: one.start }); }
    catch (error) { renderHero(); if ($("an-err")) $("an-err").textContent = error.message; }
  }
  // Another profile: the card, the Table, the Overview and the map all show it.
  async function chooseProfile(name) {
    setProfile(name); jobJustRan = false;
    delete details[ana]; rowsPage = null; rowsQuery.id = null;
    renderLeft(); renderHero();
    if (mapReady) { removeDataset(ana); drawDatasets(); }
    await loadDetail(ana);
  }

  function renderLeft() {
    if (!state?.collection) { $("left").innerHTML = ""; return; }
    const scroller = $("left").querySelector(".scroll"), top = scroller ? scroller.scrollTop : 0;
    if (panel === "area") $("left").innerHTML = '<div class="scroll"><div class="an" id="card"></div></div>', renderArea();
    else if (mode === "analysis") renderAnalysis();
    else renderData();
    const again = $("left").querySelector(".scroll"); if (again) again.scrollTop = top;
    // The map is fitted beside the card: a mark for tests that the card is drawn.
    document.body.dataset.left = panel || mode;
    // A phone's panel: its small height follows the card's heading line.
    if (isPhone()) applyPanel();
  }

  // ---------------------------------------------------------- the Table view
  // The opened dataset's rows in a large card: the pieces inside the study
  // area, each with its size there, largest first. In the app the server
  // sorts, searches and keeps only what is in the map's view (/rows with
  // inside=1); published, the rows are saved files in that same order, a
  // hundred to a file, and only the paging works.
  let rowsQuery = { id: null, offset: 0, search: "", sort: "", desc: false, inView: false, feature: "" };
  let rowsPage = null;        // the last /rows answer, for rowsQuery.id
  let rowsAsked = 0, rowsLoading = false, rowsTimer = null;
  let picked = null;          // the row (on this page) shown on the map
  let columnsMenu = false;
  const hiddenColumns = {};   // dataset id -> Set of the columns not shown
  // A new dataset starts on its first page, unsearched; "only what's in view" stays.
  function rowsFor(id) {
    if (rowsQuery.id === id) return;
    rowsQuery = { id, offset: 0, search: "", sort: "", desc: false, inView: rowsQuery.inView, feature: "" };
    rowsPage = null; picked = null; showPicked(null);
  }
  // How many rows fit the card: the app asks for exactly that many; a published file holds a hundred.
  const rowsFit = () => (FILES ? 100 : Math.max(8, Math.min(100, Math.floor(($("hero").clientHeight - 62 - 38 - 46) / 38))));
  async function loadRows() {
    const q = rowsQuery; if (!q.id) return;
    const asked = ++rowsAsked; rowsLoading = true;
    const values = { ...about(q.id), offset: q.offset, inside: 1, size: rowsFit(), first: colourColumn(q.id) || "" };
    if (q.search) values.search = q.search;
    if (q.sort) { values.sort = q.sort; if (q.desc) values.desc = 1; }
    // An analysis's rows, largest first unless another order was chosen (the card names the column).
    else if (rowOf(q.id)?.analysis && details[q.id]?.order) { values.sort = details[q.id].order.column; if (details[q.id].order.desc) values.desc = 1; }
    if (q.feature !== "") values.feature = q.feature;
    else if (q.inView && mapReady) { const b = map.getBounds(); values.box = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()].map(v => v.toFixed(5)).join(","); }
    let answer;
    try { answer = await ask("/rows", values); } catch (error) { answer = { problem: error.message }; }
    if (asked !== rowsAsked) return;
    rowsLoading = false;
    rowsPage = { ...answer, id: q.id };
    picked = null;
    if (view === "table") renderTable();
  }
  // Which columns the table starts with: the colour-by column, the size,
  // who made it, when it entered the source and its number plate. The rest
  // is one click away under "Columns".
  function startColumns(id, columns) {
    // An analysis: every column, but its reasons only in the page's language.
    if (rowOf(id)?.analysis) return new Set(columns.filter(name => /^(reasons|words)_[a-z]{2}$/.test(name) && !name.endsWith("_" + lang)));
    const p = profileOf(id) || {};
    const wanted = [columns[0], "nb_size", p.holders?.column, p.dates?.column, "feature_id"].filter(name => name && columns.includes(name));
    const first = [...new Set(wanted)];
    for (const name of columns) if (first.length < 5 && !first.includes(name)) first.push(name);
    return new Set(columns.filter(name => !first.includes(name)));
  }
  function renderTable() {
    const row = rowOf(subject()), hero = $("hero");
    const analysis = !!row?.analysis, style = analysis ? styleOf(row.id) : null;
    if (!row) { hero.innerHTML = `<div class="herohead"><h1>${esc(t("table"))}</h1></div><div class="herobody"><p class="empty">${esc(t("table_choose"))}</p></div>`; return; }
    rowsFor(row.id);
    const p = profileOf(row.id), q = rowsQuery, page = rowsPage && rowsPage.id === row.id ? rowsPage : null;
    // Published: a dataset too large for pages, or without rows to tell apart.
    // An analysis has a Table per profile (0.23.0).
    const table = FILES && row.tables_by_profile ? row.tables_by_profile[profileFor(row.id)] : row.table;
    if (FILES && (!table || table.too_large)) {
      hero.innerHTML = `<div class="herohead"><h1>${esc(title(row))}</h1></div><div class="herobody"><p class="empty" id="table-download">${esc(t("table_download"))}<br><br>
        ${row.download ? `<a class="button main" href="${esc(row.download.file)}" download>${esc(t("download"))} (${bytes(row.download.bytes)})</a>` : ""}</p></div>`;
      return;
    }
    if (!page && !rowsLoading) loadRows();
    const column = colourColumn(row.id);
    const unitWord = { ha: t("col_area"), km: t("col_length"), count: t("col_count") }[page?.unit || p?.unit || "ha"];
    const sub = !page || page.problem ? "" : analysis ? (details[row.id]?.table_sub ? details[row.id].table_sub.replaceAll("{count}", fmt(page.total)) : t("an_table_sub", { what: countText(details[row.id], page.total), profile: details[row.id]?.profile_title || "" })) : page.inside
      ? t("table_sub", { count: fmt(page.total), area: areaWord() }) + (q.sort && q.sort !== "nb_size" ? "" : " · " + t("table_largest_first"))
      : t("table_sub_all", { count: fmt(page.total) });
    const tools = CAN.sort ? `<div class="tools"><input type="search" class="rows-q" value="${esc(q.search)}" placeholder="${esc(t("rows_search"))}" aria-label="${esc(t("rows_search"))}">
        <label><input type="checkbox" data-rows-view ${q.inView ? "checked" : ""}><span>${esc(t("rows_in_view"))}</span></label>
        <div class="menu"><button type="button" data-do="columns-menu" aria-expanded="${columnsMenu}">${esc(t("columns"))}</button>${columnsMenu && page?.columns ? `<div class="menulist wide" id="columnlist">${page.columns.filter(name => name !== "nb_size").map(name => `<label class="pick"><input type="checkbox" data-column="${esc(name)}" ${hiddenColumns[row.id]?.has(name) ? "" : "checked"}><span>${esc(capital(columnLabel(row.id, name)))}</span></label>`).join("")}</div>` : ""}</div></div>`
      : `<div class="tools"><span class="soft small">${esc(t("table_published"))}</span></div>`;
    let body = `<p class="empty">${esc(t("loading"))}</p>`, foot = "";
    if (page?.problem) body = `<p class="empty badtext">${esc(page.problem)}</p>`;
    else if (page && !page.columns.length) body = `<p class="empty">${esc(t("rows_none"))}</p>`;
    else if (page) {
      if (!hiddenColumns[row.id]) hiddenColumns[row.id] = startColumns(row.id, page.columns);
      const hidden = hiddenColumns[row.id];
      const dateColumn = p?.dates?.column;
      // Left to right: what it is, how big, who made it, when, then the rest; its number plate last.
      const place = name => { const at = [page.columns[0], "nb_size", p?.holders?.column, dateColumn].indexOf(name); return at >= 0 ? at : name === (page.key || "feature_id") ? 99 : 10; };
      // An analysis keeps the order of its columns (the card's); a dataset: what it is, its size, who, when.
      const at = page.columns.map((name, i) => [name, i]).filter(([name]) => !hidden.has(name)).sort((a, b) => (analysis ? a[1] - b[1] : place(a[0]) - place(b[0])));
      const head = at.map(([name]) => {
        const sorted = (q.sort || (analysis ? details[row.id]?.order?.column || "" : page.inside ? "nb_size" : "")) === name ? ((name === "nb_size" && !q.sort) || (analysis && !q.sort && details[row.id]?.order?.desc) || q.desc ? " ↓" : " ↑") : "";
        const label = name === "nb_size" ? unitWord : columnLabel(row.id, name);
        const inner = `${esc(label)}${sorted}`;
        return `<th class="${name === "nb_size" ? "num" : ""}">${CAN.sort ? `<button type="button" data-sort="${esc(name)}">${inner}</button>` : `<button type="button" disabled style="opacity:1;cursor:default">${inner}</button>`}</th>`;
      }).join("");
      const cell = (name, value, first) => {
        // An analysis's class: its colour and its name, as the run calls it.
        if (style && name === style.column) {
          // A state that is no class of the result (connections: a place, a bottleneck) takes its group's colour and word.
          const one = classOf(row.id, String(value)), group = (style.groups || []).find(g => (g.values || []).includes(String(value)));
          const fill = one ? `var(${esc(one.colour)})` : group?.colour ? `var(${esc(group.colour)})` : colour("--c-other");
          return `<td class="first"><i class="sw" style="background:${fill}"></i>${esc(one ? one.name : group ? t((style.words || "") + value) : String(value ?? ""))}</td>`;
        }
        // A word an analysis keeps as a code (connections' "where" and "item"): said in the page's language.
        if (analysis && typeof value === "string" && (WORDS[lang]?.["an_value_" + name + "_" + value] ?? WORDS.en["an_value_" + name + "_" + value])) return `<td>${esc(t("an_value_" + name + "_" + value))}</td>`;
        if (name === "nb_size") return `<td class="num size"><b>${esc(fmtExact(Number(value)))}</b> ${esc(page.unit === "count" ? "" : page.unit)}</td>`;
        if (first && column === name) { const words = valueWords(row.id, name, value === null || value === undefined || value === "" ? EMPTY_VALUE : String(value)); const fill = valueColour(row.id, name, value === null || value === undefined || value === "" ? EMPTY_VALUE : String(value));
          return `<td class="first"><i class="sw" style="background:${fill}${isPale(fill) ? `;box-shadow:inset 0 0 0 1px ${edgeOf(fill)}` : ""}"></i>${esc(words.own)}<span class="tr">${esc(words.tr)}</span></td>`; }
        if (analysis && typeof value === "boolean") return `<td>${esc(value ? t("an_yes") : t("an_no"))}</td>`;
        const text = value === null || value === undefined ? "" : String(value);
        if (name === dateColumn || /^\d{4}-\d\d-\d\d[T ]/.test(text)) return `<td class="num" style="text-align:left">${esc(text.slice(0, 10))}</td>`;
        if (/(^|_)id$/.test(name) || name === "version") return `<td class="id" title="${esc(text)}">${esc(text.length > 26 ? text.slice(0, 25) + "…" : text)}</td>`;
        return `<td${text.length > 28 ? ` title="${esc(text.slice(0, 2000))}"` : ""}>${esc(text.slice(0, 200))}</td>`;
      };
      const can = i => page.has_shape && (page.shapes?.[i] || page.boxes?.[i]);
      const lines = page.rows.map((r, i) => `<tr${i === picked ? ' class="picked"' : ""}${can(i) ? ` data-pick="${i}"` : ""}>${at.map(([name, index], n) => cell(name, r[index], n === 0 && !analysis)).join("")}</tr>`).join("");
      body = `<table class="rows" id="rows"><thead><tr>${head}</tr></thead><tbody>${lines}</tbody></table>`;
      const size = page.size || 100, last = Math.max(1, Math.ceil(page.total / size)), now = Math.floor(page.offset / size) + 1;
      const near = [...new Set([1, 2, 3, now - 1, now, now + 1, last].filter(n => n >= 1 && n <= last))].sort((a, b) => a - b);
      const pages = near.map((n, i) => (i && n - near[i - 1] > 1 ? '<span class="soft">…</span>' : "") + `<button type="button" data-page="${n}" aria-current="${n === now}">${fmt(n)}</button>`).join("");
      foot = `<div class="tablefoot"><span id="rows-range">${esc(page.total ? t("rows_range", { from: fmt(page.offset + 1), to: fmt(page.offset + page.rows.length), total: fmt(page.total) }) : t("rows_found_none"))}${page.has_shape && page.total ? " · " + esc(t("rows_click")) : ""}</span>
        ${q.feature !== "" ? `<button type="button" data-do="rows-all">${esc(t("rows_show_all"))}</button>` : ""}
        <span class="pages"><button type="button" data-page="${now - 1}" ${now <= 1 ? "disabled" : ""} aria-label="${esc(t("rows_previous"))}">‹</button>${pages}<button type="button" data-page="${now + 1}" ${now >= last ? "disabled" : ""} aria-label="${esc(t("rows_next"))}">›</button></span></div>`;
    }
    const keep = document.activeElement?.classList?.contains("rows-q") ? document.activeElement.selectionStart : null;
    hero.innerHTML = `<div class="herohead"><h1>${esc(title(row))}</h1><span class="soft" id="table-sub">${esc(sub)}</span>${tools}</div><div class="tablewrap">${body}</div>${foot}`;
    if (keep !== null) { const input = hero.querySelector(".rows-q"); input.focus(); input.setSelectionRange(keep, keep); }
    document.body.dataset.table = page ? row.id : "";
  }
  function rowsFollowMap() {
    if (Date.now() < rowsKeepUntil || !rowsQuery.inView || rowsQuery.feature !== "" || view !== "table") return;
    rowsQuery.offset = 0; loadRows();
  }
  let rowsKeepUntil = 0;      // a move made by picking a row does not reload the rows
  // A row on the map: drawn over everything, and the map goes to it.
  function showPicked(shape, go = true) {
    onTop.picked = shape ? { type: "FeatureCollection", features: [{ type: "Feature", geometry: shape, properties: {} }] } : EMPTY;
    if (!mapReady) return;
    map.getSource("picked").setData(onTop.picked);
    if (!shape || !go) return;
    const box = boxOf({ features: [{ geometry: shape }] }); if (!box) return;
    rowsKeepUntil = Date.now() + 2500;
    opening = false;
    setTimeout(() => {
      map.resize();
      if (box[0][0] === box[1][0] && box[0][1] === box[1][1]) map.flyTo({ center: box[0], zoom: Math.max(map.getZoom(), 16) });
      else map.fitBounds(box, { padding: mapPadding(60), maxZoom: 17 });
    }, 0);
  }
  // A click on a row: the Map view, with that shape marked. Published, a
  // row carries the shape's rectangle instead of the shape.
  function pickRow(index) {
    const b = rowsPage?.boxes?.[index];
    const shape = rowsPage?.shapes?.[index] || (b ? { type: "Polygon", coordinates: [[[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]], [b[0], b[1]]]] } : null);
    if (!shape) return;
    picked = index;
    setView("map");
    showPicked(shape);
    document.body.dataset.picked = String(index);
  }

  // ------------------------------------------------------------ the Overview
  // Charts instead of the map. With no dataset opened: one tile per
  // dataset, each with the one chart that says most about it. With a
  // dataset opened: its key figures, up to six charts and the things to
  // know. Which chart is drawn is the server's choice (the rules in
  // website/profile.py); this part only gives each chart its words,
  // its colours and its numbers.
  const pct = share => (share >= 0.95 ? Math.round(share) : share > 0 ? "<1" : "0") + "%";
  // The parts of a share chart: every value up to seven, else the six
  // largest and "other" (the values themselves, never merged into groups).
  function shareParts(row, p, column, most = 7) {
    const kept = valuesOf(row.id, column), byCount = p.unit === "count";
    const sizeOf = one => (byCount ? one.count : one.amount);
    const list = kept.values.map(one => ({ value: one.value, size: sizeOf(one), label: valueName(row.id, column, one.value), colour: valueColour(row.id, column, one.value) }));
    const empty = sizeOf(kept.empty);
    const total = list.reduce((sum, one) => sum + one.size, 0) + empty || 1;
    let parts = list;
    if (list.length + (empty ? 1 : 0) > most) {
      parts = list.slice(0, 6);
      parts.push({ value: null, size: total - parts.reduce((sum, one) => sum + one.size, 0), label: t("other"), colour: colour("--c-other") });
    } else if (empty) parts = [...list, { value: EMPTY_VALUE, size: empty, label: t("value_empty"), colour: colour("--c-empty") }];
    return { parts: parts.filter(one => one.size > 0), total };
  }
  const shareLegend = (parts, total, text) => `<div class="clegend">${parts.map(one => `<i class="sw" style="background:${one.colour}${isPale(one.colour) ? `;box-shadow:inset 0 0 0 1px ${edgeOf(one.colour)}` : ""}"></i><span>${esc(one.label)}</span><span class="pc num">${esc(text(one, total))}</span>`).join("")}</div>`;
  // One chart as a tile's content: { title, kindof, sub, body, note }.
  function chartOf(kind, row, p, v) {
    const column = v?.column || null, by = column ? lower(columnLabel(row.id, column)) : "";
    const whole = fmtAmount(p.total, p.unit), where = areaWord();
    const chart = nbCharts;
    if (kind === "donut") {
      const { parts, total } = shareParts(row, p, column);
      return { title: t("ch_share"), kindof: t("ch_k_share") + " · " + t("ch_k_donut"), sub: t("ch_share_sub", { what: t("amount_" + p.unit), by }),
               body: `<div class="chart" data-chart="donut">${chart.donut({ parts: parts.map(one => ({ value: one.size, colour: one.colour })), centre: fmt(Math.round(p.unit === "count" ? p.count : p.total)), under: p.unit === "count" ? "" : p.unit, label: t("ch_share") })}${shareLegend(parts, total, (one, sum) => pct(one.size / sum * 100))}</div>` };
    }
    if (kind === "treemap") {
      const { parts } = shareParts(row, p, column);
      return { title: t("ch_treemap"), kindof: t("ch_k_size") + " · " + t("ch_k_treemap"), sub: t("ch_by", { total: whole, area: where, by }),
               body: `<div class="chart col" data-chart="treemap">${chart.treemap({ items: parts.map(one => ({ label: one.label, value: one.size, sub: fmtAmount(one.size, p.unit), colour: one.colour })), label: t("ch_treemap") })}</div>` };
    }
    if (kind === "waffle") {
      const kept = valuesOf(row.id, column), unit = v.waffle.unit;
      const list = [...kept.values, ...(kept.empty.count ? [{ value: EMPTY_VALUE, ...kept.empty }] : [])];
      const parts = list.map(one => ({ squares: Math.round(one.count / unit), colour: valueColour(row.id, column, one.value), label: valueName(row.id, column, one.value), count: one.count }));
      return { title: t("ch_waffle"), kindof: t("ch_k_count") + " · " + t("ch_k_waffle"), sub: t("ch_waffle_sub", { count: fmt(p.count), by }),
               body: `<div class="chart col" data-chart="waffle">${chart.waffle({ parts, label: t("ch_waffle") })}<div class="clegend two">${parts.slice(0, 8).map(one => `<i class="sw" style="background:${one.colour}"></i><span>${esc(one.label)}</span><span class="pc num">${fmt(one.count)}</span>`).join("")}</div></div>`,
               note: t("ch_waffle_note", { unit: fmt(unit) }) };
    }
    if (kind === "dates") {
      const d = p.dates;
      return { title: t("ch_dates"), kindof: t("ch_k_time") + " · " + t("ch_k_area"), sub: t("ch_dates_sub", { column: lower(columnLabel(row.id, d.column)) }),
               body: `<div class="chart col" data-chart="dates">${chart.area({ years: d.years, peakLabel: t("ch_dates_peak", { count: fmt(d.peak.count), year: d.peak.year }), label: t("ch_dates") })}</div>` };
    }
    if (kind === "sizes") {
      const names = SIZE_CLASSES[p.kind] || [], classes = p.size_classes;
      const last = classes[classes.length - 1];
      return { title: t("ch_sizes"), kindof: t("ch_k_spread") + " · " + t("ch_k_paired"), sub: t("ch_sizes_sub"),
               body: `<div class="chart col" data-chart="sizes">${chart.paired({ rows: classes.map(one => ({ label: names[one.class] || "", pieces: one.pieces_share, amount: one.amount_share })), heads: [t("ch_share_pieces"), t(p.kind === "lines" ? "ch_share_length" : "ch_share_area")], colours: ["var(--c-other)", "var(--ok)"], label: t("ch_sizes") })}</div>`,
               note: t("ch_sizes_note", { count: fmt(last.count), size: names[names.length - 1].replace(">", ""), share: pct(last.amount_share), what: t("amount_" + p.unit), median: fmtSize(p.median_size, p.kind) }) };
    }
    if (kind === "boxes") {
      return { title: t("ch_boxes"), kindof: t("ch_k_spread") + " · " + t("ch_k_box"), sub: t("ch_boxes_sub"),
               body: `<div class="chart col" data-chart="boxes">${chart.boxes({ rows: v.boxes.map(one => { const fill = valueColour(row.id, column, one.value); return { ...one, label: valueName(row.id, column, one.value), colour: fill, edge: isPale(fill) ? edgeOf(fill) : "none" }; }), tick: size => fmtSize(size, p.kind), label: t("ch_boxes") })}</div>`,
               note: t("ch_boxes_note") };
    }
    if (kind === "holders") {
      const h = p.holders, list = h.values.slice(0, 6), total = h.values.reduce((sum, one) => sum + one.amount, 0) || 1;
      const tone = i => `color-mix(in srgb, var(--ok) ${Math.max(12, 100 - i * 19)}%, var(--raised))`;
      const two = h.values.slice(0, 2).reduce((sum, one) => sum + one.amount, 0) / total * 100;
      return { title: t("ch_holders"), kindof: t("ch_k_share") + " · " + t("ch_k_stacked"), sub: t("ch_holders_sub", { what: t("amount_" + p.unit), column: lower(columnLabel(row.id, h.column)) }),
               body: `<div class="chart col" data-chart="holders" style="justify-content:flex-start"><div class="sharebar" style="margin:4px 0 6px;height:20px">${list.map((one, i) => `<i style="flex:${one.amount} 0 0;background:${tone(i)}"></i>`).join("")}</div>
                 <div class="clegend">${list.map((one, i) => `<i class="sw" style="background:${tone(i)}"></i><code>${esc(one.value)}</code><span class="pc num">${esc(fmtAmount(one.amount, p.unit))}</span>`).join("")}</div></div>`,
               note: h.values.length > 2 ? t("ch_holders_note", { share: pct(two) }) : "" };
    }
    if (kind === "places") {
      const frame = p.places_scope === "frame";
      return { title: t("ch_places"), kindof: t("ch_k_size") + " · " + t("ch_k_circles"), sub: frame ? t("places_frame", { count: fmt(p.frame.count), km: fmt((state.area?.buffer_metres || 0) / 1000) }) : t("places_inside", { area: where }),
               body: `<div class="chart col" data-chart="places">${chart.circles({ items: p.places.map(one => ({ label: one.name, value: one.amount, sub: fmtAmount(one.amount, p.unit) })), colour: isProtection(row) ? `color-mix(in srgb, var(--ink) ${Math.round(number("--p-" + levelOf(row)) * 100 + 8)}%, var(--raised))` : markColour(row), label: t("ch_places") })}</div>` };
    }
    if (kind === "versions") {
      // The change is said in the same whole numbers the points show.
      const list = p.versions, change = Math.round(list[list.length - 1].amount) - Math.round(list[0].amount);
      return { title: t("ch_versions"), kindof: t("ch_k_change") + " · " + t("ch_k_slope"), sub: t("ch_versions_sub", { unit: p.unit === "ha" ? t("unit_hectares") : p.unit, area: where }),
               body: `<div class="chart col" data-chart="versions">${chart.slope({ points: list.map(one => ({ label: String(one.year || one.id), value: one.amount, text: fmt(Math.round(one.amount)) })), change: (change >= 0 ? "+" : "−") + fmtAmount(Math.abs(change), p.unit), up: change >= 0, label: t("ch_versions") })}</div>` };
    }
    if (kind === "ranked") {
      const r = p.ranked;
      return { title: capital(columnLabel(row.id, r.column)), kindof: t("ch_k_ranked"), sub: t("ch_ranked_sub", { count: fmt(r.different) }),
               body: `<div class="chart col" data-chart="ranked">${chart.ranked({ items: r.top.map(one => ({ label: one.value, value: one.count, text: fmt(one.count) })) })}</div>` };
    }
    if (kind === "histogram") {
      // A lopsided spread has log bins over the values above 0; the values of 0 and below are counted apart.
      const h = p.numbers[p.histogram], tick = value => fmt(Math.abs(value) >= 100 ? Math.round(value) : Math.round(value * 10) / 10);
      return { title: capital(columnLabel(row.id, p.histogram)), kindof: t("ch_k_spread") + " · " + t("ch_k_histogram"), sub: t(h.log ? "ch_histogram_log_sub" : "ch_histogram_sub"),
               body: `<div class="chart col" data-chart="histogram"${h.log ? ' data-log="true"' : ""}>${chart.histogram({ edges: h.edges, counts: h.counts, tick, label: p.histogram })}</div>`,
               note: h.below ? t("ch_histogram_below", { count: fmt(h.below) }) : "" };
    }
    return { title: title(row), kindof: "", sub: "", body: `<div class="chart col" data-chart="figure"><b class="serif" style="font-size:34px">${esc(p.unit === "count" ? fmt(p.count) : whole)}</b><span class="soft">${esc(t("fig_count", { area: where }))}</span></div>` };
  }
  const tile = (content, attributes = "") => `<div class="tile" ${attributes}><div class="th"><h3>${esc(content.title)}</h3><span class="kindof">${esc(content.kindof || "")}</span></div><p class="sub">${esc(content.sub || "")}</p>${content.by || ""}${content.body}${content.note ? `<p class="note">${esc(content.note)}</p>` : ""}</div>`;
  // "by …" on the donut and box plot tiles: the columns Colour by offers
  // that can draw them (the text columns). A choice here is the same as
  // one under Colour by on the card: one choice for the whole screen.
  function tileBy(row, p, v, name) {
    const offered = p.colour_columns || [];
    if (offered.length < 2 || !v?.column) return "";
    const open = tileMenu === name;
    return `<div class="colourby tileby" data-tile-by="${name}"><button type="button" data-do="tile-by" data-which="${name}" aria-haspopup="listbox" aria-expanded="${open}"><span>${esc(t("tile_by"))} <b>${esc(lower(columnLabel(row.id, v.column)))}</b></span>${ICON.down}</button>
      ${open ? `<div class="menulist" role="listbox">${offered.map(column => `<button type="button" role="option" data-colour-by="${esc(column)}" aria-selected="${column === v.column}" aria-checked="${column === v.column}">${esc(lower(columnLabel(row.id, column)))}</button>`).join("")}</div>` : ""}</div>`;
  }
  // A sentence worth knowing: its numbers filled in, its values in the reader's language.
  function thingText(row, p, thing, column) {
    // A value in the middle of a sentence is written small ("Farm grassland and arable land").
    const names = Object.fromEntries(Object.entries(thing.names || {}).map(([key, value], i) => [key, i ? lower(valueName(row.id, column, value)) : valueName(row.id, column, value)]));
    const key = thing.key === "know_small_pieces" && p.kind === "lines" ? "know_small_pieces_lines" : thing.key === "know_old" && p.kind !== "areas" ? "know_old_other" : thing.key;
    const text = t(key, { ...thing.values, ...names, column: column ? lower(columnLabel(row.id, column)) : "" });
    return capital(text);
  }
  function figureOf(row, p, figure, column) {
    const where = areaWord(), km = fmt((state.area?.buffer_metres || 0) / 1000);
    const what = { count: [fmt(figure.value), t("fig_count", { area: where })],
                   total: [fmtAmount(figure.value, figure.unit), t("fig_total_" + p.kind)],
                   median: [fmtSize(figure.value, p.kind), t("fig_median")],
                   largest: [fmtAmount(figure.value, figure.unit), figure.of && column ? t("fig_largest_of", { value: lower(valueName(row.id, column, figure.of)) }) : t("fig_largest")],
                   old: [pct(figure.value), t(p.kind === "areas" ? "fig_old_area" : "fig_old", { year: figure.year })],
                   inside: [fmtAmount(figure.value, figure.unit), t("fig_inside", { area: where })],
                   frame: [fmtAmount(figure.value, figure.unit), t("fig_frame", { km })],
                   frame_count: [fmt(figure.value), t("fig_frame_count", { km })],
                   inside_count: [fmt(figure.value), t("fig_inside_count", { area: where })] }[figure.key];
    return what ? `<div data-figure="${figure.key}"><b>${esc(what[0])}</b><span>${esc(what[1])}</span></div>` : "";
  }
  function renderOverview() {
    const hero = $("hero"), row = rowOf(sel);
    if (!row) {
      // All data: one tile per dataset (versions of one dataset share a tile).
      const all = listed();
      const mine = faces(all.filter(one => harvested(one) && hasShapes(one)));
      const account = all.filter(one => one.needs_account).length;
      const not = all.filter(one => !harvested(one) && !one.needs_account).length;
      const line = [t("ov_harvested", { count: fmt(all.filter(harvested).length) }), ...(CAN.change && account ? [t(account === 1 ? "ov_account_one" : "ov_account", { count: fmt(account) })] : []), ...(CAN.change ? [t("ov_not_fetched", { count: fmt(not) })] : [])].join(" · ");
      const tiles = mine.map(one => {
        const p = profileOf(one.id);
        if (!p) return tile({ title: title(one), body: `<div class="chart col"><span class="soft">${esc(t("working_out"))}</span></div>` }, `role="button" tabindex="0" data-tile="${esc(one.id)}"`);
        if (p.failed) return "";
        // Each dataset's saved default (the catalogue's column, else the app's guess), never a card's choice.
        const v = defaultView(one.id), main = v?.main_chart || p.main_chart;
        const content = chartOf(main, one, p, v);
        const whole = p.protection && p.frame ? fmtAmount(p.total, p.unit) : fmtAmount(p.unit === "count" ? p.count : p.total, p.unit);
        const sub = ["versions", "places", "waffle"].includes(main) ? content.sub
          : v?.column ? t("ch_by", { total: whole, area: areaWord(), by: lower(columnLabel(one.id, v.column)) }) : t("fact_inside", { count: whole, area: areaWord() });
        const name = main === "versions" && versionsOf(one).length > 1 ? title(one).replace(/[\s,]*\b(19|20)\d\d\b/, "") : title(one);
        return tile({ ...content, title: name, sub }, `role="button" tabindex="0" data-tile="${esc(one.id)}" data-main="${esc(main)}"`);
      }).join("");
      hero.innerHTML = `<div class="herohead"><h1>${esc(t("ov_all", { area: areaWord() }))}</h1><span class="soft" id="ov-line">${esc(line)}</span></div>
        <div class="herobody"><div class="tiles" id="tiles">${tiles || `<p class="empty">${esc(t("nothing_harvested"))}</p>`}</div></div>`;
      document.body.dataset.overview = mine.every(one => profileOf(one.id)) ? "all" : "";
      return;
    }
    const p = profileOf(row.id);
    const head = `<div class="herohead"><button type="button" class="crumb" data-do="overview-all">${esc(t("ov_all_data"))} ›</button><h1>${esc(title(row))}</h1><span class="soft">${esc(t("ov_inside", { area: areaWord() }))}</span></div>`;
    if (!hasShapes(row)) { hero.innerHTML = head + `<div class="herobody"><p class="empty">${esc(harvested(row) ? t("ov_no_shapes") : t("ov_not_fetched_one"))}</p></div>`; return; }
    if (!p) { hero.innerHTML = head + `<div class="herobody"><p class="empty">${esc(t("working_out"))}</p></div>`; document.body.dataset.overview = ""; return; }
    if (p.failed) { hero.innerHTML = head + `<div class="herobody"><p class="empty badtext">${esc(p.failed)}</p></div>`; return; }
    // One choice for the whole screen: the view of the column the card is
    // coloured by. Six tiles at most: the things to know are the last one, when there are any.
    const v = viewOf(row.id) || { column: null, charts: [], figures: [], things: [], boxes: [] };
    const charts = v.charts.filter(kind => kind !== "histogram" || p.histogram), things0 = v.things || [];
    const tiles = charts.slice(0, things0.length ? 5 : 6).map(kind => { const content = chartOf(kind, row, p, v); if (kind === "donut" || kind === "boxes") content.by = tileBy(row, p, v, kind); return tile(content, `data-chart-tile="${kind}"`); }).join("");
    const things = things0.length ? tile({ title: t("things_to_know"), body: `<ul class="know" id="things">${things0.map(thing => `<li data-thing="${thing.key}">${esc(thingText(row, p, thing, v.column))}</li>`).join("")}</ul>` }, 'data-chart-tile="things"') : "";
    hero.innerHTML = head + `<div class="herobody"><div class="figures" id="figures" data-n="${v.figures.length}" style="grid-template-columns:repeat(${Math.max(1, v.figures.length)},1fr)">${v.figures.map(figure => figureOf(row, p, figure, v.column)).join("")}</div>
      <div class="tiles" id="tiles">${tiles}${things}</div></div>`;
    document.body.dataset.overview = row.id;
    document.body.dataset.overviewBy = v.column || "";
  }
  function renderHero() {
    if (!state?.collection || view === "map") return;
    if (mode === "analysis" && view === "settings") renderAnalysisSettings();
    else if (view === "table") renderTable();
    else if (mode === "analysis") renderAnalysisOverview();
    else renderOverview();
  }
  // The views: Map, Table, Overview in both tabs; Settings only for an analysis.
  function setView(name) {
    const was = view;
    view = name === "settings" && mode !== "analysis" ? "map" : name;
    if (view !== "settings") delete document.body.dataset.anSettings;
    columnsMenu = false;
    renderBar(); renderHero();
    if (view === "map" && map) setTimeout(() => map.resize(), 0);
    viewHistory(was);
  }
  function setMode(name) {
    if (name === "analysis" && !rows.some(row => row.analysis)) name = "data";
    mode = name;
    if (mode === "analysis") { ana = ana && rowOf(ana) ? ana : (rows.find(row => row.analysis) || {}).id || null; syncProfile(); panel = null; }
    if (view === "settings" && mode !== "analysis") view = "map";
    showPicked(null);
    if (popup) popup.remove();
    renderAll();
    if (mapReady) drawDatasets();
    if (mode === "analysis" && ana && (!details[ana] || details[ana].language !== lang)) loadDetail(ana);
  }
  // Open a dataset in the Data tab (null: close the opened one).
  async function openDataset(id) {
    mode = "data"; panel = null; colourMenu = false; columnsMenu = false;
    if (view === "settings") view = "map";
    const row = id ? rowOf(id) : null;
    sel = row ? row.id : null;
    if (row) {
      raisePanel();
      if (!isProtection(row)) shown.add(row.id);
      if (!harvested(row) && !needsAttention(row)) showMore = true;
      loadProfile(row.id);
    }
    showPicked(null);
    renderAll();
    if (mapReady) drawDatasets();
    if (row && (!details[row.id] || details[row.id].language !== lang)) await loadDetail(row.id);
  }

  // ------------------------------------------------------------- the map
  // Every map is drawn in the same six layers, bottom to top, so the map
  // has an order of importance instead of everything competing:
  //
  //   1 base        the street map (basemap.js): grey, with blue water. A
  //                 wash in the ground colour outside the study area, the
  //                 bright paper of the study area inside.
  //   2 protection  Natura 2000 and the nature network as grey paper
  //   3 context     (not used since 0.14.0; kept so the order stays)
  //   4 subject     the opened dataset or the chosen analysis in colour,
  //                 and the other datasets whose eye is on, quieter; all
  //                 drawn only inside the study area
  //   5 outline     the study area's outline, the edge of Natura 2000 on
  //                 top of the data, and whatever is selected
  //   6 names       place and road names and the names of protected areas
  //
  // The order is kept by five empty, invisible layers (ANCHORS) that are
  // added once per street map. Every layer of ours is added "before" the
  // anchor of the group above its own, so it lands at the top of its
  // group whenever it is added.
  //
  // When the street map or light/dark changes, the map gets a whole new
  // style (setBase) and all of our layers are added again (onStyle).
  // MapLibre only does that reliably when it is told not to compare the
  // old and the new style ({ diff: false }).
  let map = null, mapReady = false, popup = null;
  const EMPTY = { type: "FeatureCollection", features: [] };
  const drawn = new Map();       // dataset id -> its sources and layers on the map
  let look = null;               // the look in use: the collection's own (state.style)
  let base = null;               // the street map in use: what nbBasemap.build answered
  let around = EMPTY;            // protected nature in and around the area (surroundings)
  let aroundKey = null;          // which surroundings "around" holds
  const onTop = { picked: EMPTY, removed: EMPTY };   // what the small sources hold, to put back after a new style
  // A dataset with more shapes than the map gets at once is drawn from a
  // tile file the app makes (website/drawing.py): key -> the file's address.
  const tiled = new Map(), waitingTiles = new Set(), noTiles = new Set();
  const tileKey = id => (rowOf(id)?.analysis ? `${id}|${profileFor(id)}` : id);
  // The letter shapes are kept with the app. A range of letters the app
  // does not have (a rare sign) must not stop a map piece from drawing,
  // so a missing file is answered as "no letters" (the "nbfont" protocol).
  const GLYPHS = "nbfont://" + new URL("vendor/fonts/", document.baseURI).href + "{fontstack}/{range}.pbf";
  // The first view is the area itself; the buffer around it is context.
  const outlineBox = () => {
    const outlines = state?.area?.outlines || {};
    return (outlines.core && boxOf(outlines.core)) || (outlines.with_buffer ? boxOf(outlines.with_buffer) : null);
  };
  // The area's name in a sentence: its parts' names, without their codes
  // ("Assen (GM0106)" -> "Assen"). An area drawn in a file of one's own has
  // no name but the file's: the collection's name stands for it.
  const areaName = () => [...new Set((state?.area?.parts || []).map(part => part.name || (part.kind === "file" ? state?.collection?.name : String(part.label || "").replace(/\s*\([A-Z]{2}\d+\)$/, ""))).filter(Boolean))].join(" + ");
  // A shape, or a piece of one, lies inside the area (nb_inside 1) or in
  // the buffer around it (0). A subject is drawn inside only: the
  // surroundings are a frame, not a second map. No mark counts as inside.
  const INSIDE = ["==", ["coalesce", ["get", "nb_inside"], 1], 1];
  function boxOf(collection) {
    let west = 180, south = 90, east = -180, north = -90;
    const walk = c => { if (typeof c[0] === "number") { west = Math.min(west, c[0]); east = Math.max(east, c[0]); south = Math.min(south, c[1]); north = Math.max(north, c[1]); } else c.forEach(walk); };
    for (const feature of collection.features || []) if (feature.geometry) walk(feature.geometry.coordinates);
    return west <= east ? [[west, south], [east, north]] : null;
  }
  // Room kept free around what the map is fitted to: 30 px, plus what the
  // cards cover. The left card floats over the map's left side and the
  // row of cards over its top, so the study area is fitted (and centred)
  // in the part of the map that can be seen beside and below them. On a
  // phone the card is a panel at the bottom: then the room under the map
  // is the panel's height as it is now (0.17.0).
  function mapPadding(free = 30) {
    const room = { top: free, bottom: free, left: free, right: free };
    const left = $("panel").getBoundingClientRect(), top = $("top").getBoundingClientRect();
    const wide = window.innerWidth, high = window.innerHeight;
    if (left.width && left.height && left.width < wide * 0.7) room.left += left.right;
    else if (left.height && left.top > high * 0.3) room.bottom += high - left.top;
    if (top.height) room.top += top.bottom;
    return room;
  }
  // Everything outside the study area as one shape: the whole world with the area cut out.
  function outsideOf(core) {
    const holes = [];
    for (const feature of core?.features || []) {
      const shape = feature.geometry; if (!shape) continue;
      for (const polygon of shape.type === "Polygon" ? [shape.coordinates] : shape.type === "MultiPolygon" ? shape.coordinates : []) holes.push(polygon[0]);
    }
    if (!holes.length) return EMPTY;
    return { type: "FeatureCollection", features: [{ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [[[-180, -85], [180, -85], [180, 85], [-180, 85], [-180, -85]], ...holes] } }] };
  }
  // What the street map is built from (basemap.js): its kind, the theme's colours, light or dark.
  // The street map is the collection's choice (Map look, style.toml)
  // unless the person chose one for themselves under Settings, For you
  // (0.15.0): remembered in this browser only, never saved in the
  // collection. On localhost one browser serves every collection, so the
  // choice holds for all of them; that is meant: it is "for you".
  const STREETS = ["grey", "pdok", "aerial"];
  const myStreet = () => { const kept = remembered("nb-street-map", "same"); return STREETS.includes(kept) ? kept : "same"; };
  // (When PDOK's style files could not be read, the map falls back to a
  // picture street map, and a choice of one's own cannot be followed.)
  let noVector = false;
  const streetKind = () => (myStreet() === "same" || noVector ? look.street_map.kind : myStreet());
  const baseLook = () => ({
    kind: streetKind(), strength: look.street_map.strength, aerialStrength: look.street_map.aerial_strength,
    aerialTiles: look.street_map.aerial_tiles, ownTiles: state?.basemap, ownAttribution: state?.basemap_attribution,
    dark: theme() === "dark", ground: colour("--map"), ink: colour("--ink"), water: colour("--base-water"), glyphs: GLYPHS });
  async function startMap() {
    if (map || typeof maplibregl === "undefined") return;
    // A tile file (a published dataset, or one the app made) is read in pieces; this teaches the map how.
    if (typeof pmtiles !== "undefined") maplibregl.addProtocol("pmtiles", new pmtiles.Protocol().tile);
    maplibregl.addProtocol("nbfont", async request => {
      const answer = await fetch(request.url.slice("nbfont://".length)).catch(() => null);
      return { data: answer && answer.ok ? await answer.arrayBuffer() : new ArrayBuffer(0) };
    });
    try { await nbBasemap.load(); } catch (error) { look.street_map.kind = "own"; noVector = true; }
    if (map) return;
    base = nbBasemap.build(baseLook());
    map = new maplibregl.Map({ container: "map", attributionControl: false, center: [6.56, 52.99], zoom: 10, style: base.style });
    // Every new style (the first one, and each change of street map or light/dark).
    let first = true;
    map.on("style.load", () => { onStyle(first); first = false; });
    map.on("moveend", () => { fetchShapes(); rowsFollowMap(); });
    // While nobody has moved the map it shows the opening view, and keeps
    // showing it when the window is resized: the study area is fitted again.
    map.on("movestart", event => { if (event.originalEvent) opening = false; });
    new ResizeObserver(() => { map.resize(); if (opening && mapReady) fitArea(); }).observe($("map"));
    // One click handler for every dataset: the top shape under the click.
    map.on("click", event => {
      const layers = [...drawn.values()].flatMap(kept => kept.clickable || []).filter(id => map.getLayer(id));
      const found = layers.length ? map.queryRenderedFeatures(event.point, { layers }) : [];
      const of = found.length && [...drawn].find(([, kept]) => kept.layers.includes(found[0].layer.id));
      if (of) showFeature(of[0], { features: found, lngLat: event.lngLat });
    });
    map.on("mousemove", event => {
      const layers = [...drawn.values()].flatMap(kept => kept.clickable || []).filter(id => map.getLayer(id));
      map.getCanvas().style.cursor = layers.length && map.queryRenderedFeatures(event.point, { layers }).length ? "pointer" : "";
    });
    // A tile or picture that did not come: the map draws what it has. What
    // the map said is kept, for tests and for anyone looking in the console.
    window.naturebaseMap = map; window.naturebaseMapSaid = [];
    map.on("error", event => { window.naturebaseMapSaid.push(String(event?.error?.message || event?.error || "error")); });
    map.on("idle", baseNote);
  }
  // The street map could not be loaded: the map shows its ground colour
  // and the data, and says so. (Told from the map's own list of pieces:
  // a piece that failed and none that came.)
  function baseNote() {
    let failed = false;
    try {
      for (const id of base.sources) {
        const pieces = Object.values(map.style.sourceCaches[id]?._tiles || {});
        if (pieces.some(piece => piece.state === "loaded")) { failed = false; break; }
        if (pieces.some(piece => piece.state === "errored")) failed = true;
      }
    } catch (error) { failed = false; }
    $("basenote").hidden = !failed;
    $("basenote").textContent = failed ? t("base_failed") : "";
    $("map").dataset.base = failed ? "failed" : "ok";      // a mark for tests
  }
  // A new street map, scheme or light/dark: the map gets a new style, and
  // onStyle adds our layers to it again.
  function setBase() {
    if (!map) return;
    mapReady = false;
    base = nbBasemap.build(baseLook());
    map.setStyle(base.style, { diff: false });
  }
  const recolour = setBase;      // the map's colours are real values, read from the theme again
  const strengthOf = (on, share) => (on ? share / 100 : 0);
  // "Always" and "never" as MapLibre filters. (Written with "literal",
  // because MapLibre reads ["==", word, word] as its older kind of filter.)
  const ALWAYS = ["==", ["literal", 1], 1], NEVER = ["==", ["literal", 1], 0];
  const when = condition => (condition ? ALWAYS : NEVER);
  // The grey of protection: the ink at a low strength; inside the study area a share of that.
  const greyOf = name => { const inside = number(name) * look.protection.inside_strength / 100; return ["case", ["==", ["get", "inside"], 1], inside, number(name)]; };
  // Which protection is shown: a level whose eye is on (the rows under
  // "Protected nature" in the left card).
  const levelShown = level => when(!protOff.has(level));
  const shownAround = () => ["in", ["get", "level"], ["literal", ["strict", "network"].filter(level => !protOff.has(level))]];
  function onStyle(fit) {
    const top = base.names[0];        // the street map's first name layer, when it has names of its own
    const add = (layer, before = top) => map.addLayer(layer, before);
    const anchor = id => add({ id, type: "background", layout: { visibility: "none" } });
    const ground = colour("--map"), text = colour("--ink");
    for (const name of ["area-core", "area-outside", "around", "draft", "removed", "picked"]) map.addSource(name, { type: "geojson", data: EMPTY });
    // 1 base: the two calming layers over the street map
    add({ id: "calm-outside", type: "fill", source: "area-outside", paint: { "fill-color": ground, "fill-opacity": strengthOf(look.street_map.calm_outside, look.street_map.calm_outside_strength) } });
    add({ id: "paper-inside", type: "fill", source: "area-core", paint: { "fill-color": colour("--area"), "fill-opacity": strengthOf(look.street_map.calm_inside, look.street_map.calm_strength) } });
    // 2 protection: the nature network, and Natura 2000 on top of it (darker means stricter)
    anchor("nb-protection");
    for (const [level, width] of [["network", 0.6], ["strict", 0.8]]) {
      const which = ["all", ["==", ["get", "kind"], "protection"], ["==", ["get", "level"], level], levelShown(level)];
      add({ id: `prot-${level}`, type: "fill", source: "around", filter: which, paint: { "fill-color": text, "fill-opacity": greyOf(`--p-${level}`), "fill-antialias": false } });
      add({ id: `prot-${level}-edge`, type: "line", source: "around", filter: which, paint: { "line-color": text, "line-width": width, "line-opacity": greyOf(`--p-${level}-edge`) } });
    }
    // 3 context: the large nature areas outside, in the colours of the same kinds inside
    anchor("nb-context");
    add({ id: "context-nature", type: "fill", source: "around", filter: ["all", ["==", ["get", "kind"], "nature"], when(look.surroundings.kind === "protection_and_landscape")],
          paint: { "fill-color": ["match", ["get", "nature"], "forest", colour("--v-forest"), "heath_marsh", colour("--v-heath_marsh"), colour("--v-grassland")], "fill-opacity": look.surroundings.landscape_strength / 100, "fill-antialias": false } });
    // 4 subject: pictures (a map service) at the bottom, shapes above them; drawDatasets fills it
    anchor("nb-subject");
    anchor("nb-subject-shapes");
    // 5 outline: Natura 2000's edge on top of the data, the study area's outline, what is selected
    anchor("nb-outline");
    const strictInside = ["all", ["==", ["get", "kind"], "protection"], ["==", ["get", "level"], "strict"], ["==", ["get", "inside"], 1], levelShown("strict")];
    add({ id: "prot-strict-top-halo", type: "line", source: "around", filter: strictInside, paint: { "line-color": ground, "line-width": 6.2, "line-opacity": 0.6 } });
    add({ id: "prot-strict-top", type: "line", source: "around", filter: strictInside, paint: { "line-color": text, "line-width": 1.2, "line-opacity": 0.7 } });
    add({ id: "outline-halo", type: "line", source: "area-core", paint: { "line-color": ground, "line-width": 7.6, "line-opacity": 0.85 } });
    add({ id: "outline", type: "line", source: "area-core", paint: { "line-color": text, "line-width": 1.6 } });
    const select = colour("--select");
    add({ id: "draft-ring", type: "fill", source: "draft", filter: ["==", ["get", "part"], "buffer"], paint: { "fill-color": select, "fill-opacity": 0.15 } });
    add({ id: "draft-halo", type: "line", source: "draft", filter: ["==", ["get", "part"], "outline"], paint: { "line-color": ground, "line-width": 7 } });
    add({ id: "draft-line", type: "line", source: "draft", filter: ["==", ["get", "part"], "outline"], paint: { "line-color": select, "line-width": 3, "line-dasharray": [2, 1.5] } });
    add({ id: "removed-area", type: "line", source: "removed", filter: ["!=", ["geometry-type"], "Point"], paint: { "line-color": colour("--bad"), "line-width": 1.4, "line-dasharray": [1, 1] } });
    add({ id: "removed-point", type: "circle", source: "removed", filter: ["==", ["geometry-type"], "Point"], paint: { "circle-radius": 3.5, "circle-color": colour("--raised"), "circle-stroke-color": colour("--bad"), "circle-stroke-width": 1.6 } });
    // The row picked in the Rows table, or a clicked shape: the text colour with a halo, never the accent.
    add({ id: "picked-fill", type: "fill", source: "picked", filter: ["==", ["geometry-type"], "Polygon"], paint: { "fill-color": select, "fill-opacity": 0.15 } });
    add({ id: "picked-halo", type: "line", source: "picked", filter: ["!=", ["geometry-type"], "Point"], paint: { "line-color": ground, "line-width": 7 } });
    add({ id: "picked-line", type: "line", source: "picked", filter: ["!=", ["geometry-type"], "Point"], paint: { "line-color": select, "line-width": 3 } });
    add({ id: "picked-point", type: "circle", source: "picked", filter: ["==", ["geometry-type"], "Point"], paint: { "circle-radius": 9, "circle-color": "rgba(0,0,0,0)", "circle-stroke-color": select, "circle-stroke-width": 3 } });
    // 6 names: the street map's own names lie above this anchor already; the names of protected areas go on the very top
    anchor("nb-names");
    const bold = { "text-font": ["literal", ["Liberation Sans Bold"]] }, small = { "text-font": ["literal", ["Liberation Sans Regular"]], "font-scale": 11 / 13 };
    const official = t("prot_network_official");
    map.addLayer({ id: "prot-labels", type: "symbol", source: "around",
      filter: ["all", ["==", ["get", "kind"], "label"], when(look.protection.labels), shownAround()],
      layout: { "text-field": ["case", ["==", ["get", "level"], "strict"],
                                ["format", ["get", "name"], bold, "\n", {}, t("prot_strict_kind"), small],
                                ["format", t("prot_network"), bold, ...(official && official !== "prot_network_official" ? ["\n", {}, official, small] : [])]],
                "text-size": 13, "text-font": ["Liberation Sans Bold"], "text-line-height": 1.15, "text-max-width": 12, "text-allow-overlap": true, "text-ignore-placement": false },
      paint: { "text-color": text, "text-halo-color": ground, "text-halo-width": 3 } });
    mapReady = true;
    $("map").dataset.base = "ok";
    $("map").dataset.style = `${theme()} ${streetKind()}`;   // a mark for tests
    $("attribution").textContent = Object.values(base.style.sources).map(source => source.attribution).filter(Boolean).join(" · ");
    map.getSource("picked").setData(onTop.picked);
    map.getSource("removed").setData(onTop.removed);
    map.getSource("around").setData(around);
    if (preview?.shapes) map.getSource("draft").setData(preview.shapes);
    drawArea(fit);
    drawn.clear();
    drawDatasets();
  }
  // An eye of protection was switched: the layers stay, their filters change.
  function repaint() {
    if (!mapReady) return;
    for (const level of ["network", "strict"]) {
      const which = ["all", ["==", ["get", "kind"], "protection"], ["==", ["get", "level"], level], levelShown(level)];
      map.setFilter(`prot-${level}`, which); map.setFilter(`prot-${level}-edge`, which);
    }
    const strictInside = ["all", ["==", ["get", "kind"], "protection"], ["==", ["get", "level"], "strict"], ["==", ["get", "inside"], 1], levelShown("strict")];
    map.setFilter("prot-strict-top", strictInside); map.setFilter("prot-strict-top-halo", strictInside);
    map.setFilter("prot-labels", ["all", ["==", ["get", "kind"], "label"], when(look.protection.labels), shownAround()]);
  }
  // Protected nature in and around the study area (the server's
  // surroundings file; published: a saved file). Fetched again only when
  // what it must hold changes.
  async function loadAround() {
    const landscape = look.surroundings.kind === "protection_and_landscape";
    const wanted = look.protection.show || look.surroundings.kind !== "none";
    const key = !wanted ? "none" : `${landscape ? look.surroundings.smallest_area : 0} ${state?.stamp || ""}`;
    if (key === aroundKey) return;
    aroundKey = key;
    let found = EMPTY;
    if (wanted) {
      try { found = await ask("/surroundings", landscape ? { landscape: "yes", smallest: look.surroundings.smallest_area } : {}); }
      catch (error) { found = EMPTY; }
    }
    if (key !== aroundKey) return;           // another one was asked for meanwhile
    around = found;
    if (mapReady) map.getSource("around").setData(around);
  }
  let opening = true;            // is the map still on its opening view (nobody moved it)?
  function fitArea() {
    const box = outlineBox();
    if (box) map.fitBounds(box, { padding: mapPadding(), duration: 0 });
  }
  function drawArea(fit) {
    if (!mapReady) return;
    const outlines = state?.area?.outlines || {};
    map.getSource("area-core").setData(outlines.core || EMPTY);
    map.getSource("area-outside").setData(outsideOf(outlines.core));
    if (fit) { opening = true; fitArea(); }
  }
  function drawDraft() {
    if (!mapReady) return;
    map.getSource("draft").setData(preview?.shapes || EMPTY);
    if (preview?.shapes) { const box = boxOf(preview.shapes); if (box) { opening = false; map.fitBounds(box, { padding: mapPadding(), duration: 300 }); } }
  }
  // What is drawn. Data: the datasets whose eye is on, the opened one last
  // (so it lies on top). A protection dataset is the grey frame already;
  // it is drawn as a subject only while it is the opened one. Analysis:
  // the chosen analysis, and nothing of the Data tab.
  function onMap() {
    if (mode === "analysis") return ana && rowOf(ana) ? [ana] : [];
    const eyes = [...shown].filter(id => id !== sel && rowOf(id) && !isProtection(rowOf(id)));
    const open = sel && rowOf(sel) && (isProtection(rowOf(sel)) ? eyeOn(rowOf(sel)) : shown.has(sel)) ? [sel] : [];
    return [...eyes, ...open];
  }
  function removeDataset(id) {
    const kept = drawn.get(id); if (!kept) return;
    for (const layer of kept.layers) if (map.getLayer(layer)) map.removeLayer(layer);
    if (map.getSource(kept.source)) map.removeSource(kept.source);
    drawn.delete(id);
  }
  // How a dataset is painted:
  //   fill, edge   a colour, or a "match" that gives every value its own;
  //                a pale fill has an edge colour, the others have none
  //   solid        how solid its areas are: 1 for a dataset coloured by a
  //                column or a class, 0.85 for one colour, 0.15 for a plan
  // A dataset is coloured by one of its own columns, with the colours of
  // value_labels.csv (valueColour); an analysis by its classes.
  const clear = "rgba(0, 0, 0, 0)";
  // The edge of a pale kind is 0.6 px. Seen from far away a dataset is thousands of
  // small shapes (public green is mostly strips along streets), and their edges
  // together would paint the whole town in the edge colour. So the edge fades in
  // while zooming in: none at zoom 11.5, in full from zoom 13.5.
  const edgeFade = ["interpolate", ["linear"], ["zoom"], 11.5, 0, 13.5, 1];
  function paintOf(row) {
    const style = styleOf(row.id);
    if (style) {
      // A group marked "outline" (water core areas) is drawn as an outline, not filled;
      // its lines are drawn as lines in its colour.
      const what = ["to-string", ["get", style.column]];
      const filled = style.groups.filter(group => !group.outline), outlined = style.groups.filter(group => group.outline);
      const fill = ["match", what, ...filled.flatMap(group => [group.values, groupColour(style, group.id)]), ...outlined.flatMap(group => [group.values, clear]), colour("--v-other")];
      const line = ["match", what, ...style.groups.flatMap(group => [group.values, groupColour(style, group.id)]), colour("--v-other")];
      const pale = filled.filter(group => hasToken(tokenOf(style, group.id) + "-edge"));
      const edge = pale.length ? ["match", what, ...pale.flatMap(group => [group.values, colour(tokenOf(style, group.id) + "-edge")]), clear] : null;
      const outline = outlined.length ? ["match", what, outlined.flatMap(group => group.values), true, false] : null;
      // Lines of a group marked "dash" (connections, 0.20.0: a gap too wide
      // dashed, a blocked link dotted) get a layer of their own; points of a
      // group marked "ring" (a bottleneck on a known list) get a dark ring.
      const dashedGroups = style.groups.filter(group => group.dash);
      const dashed = dashedGroups.map(group => ({ id: group.id, dash: group.dash, only: ["match", what, group.values, true, false] }));
      const plain = dashedGroups.length ? ["match", what, dashedGroups.flatMap(group => group.values), false, true] : null;
      const ringed = style.groups.filter(group => group.ring);
      const ring = ringed.length ? ["match", what, ringed.flatMap(group => group.values), true, false] : null;
      return { fill, edge, edgeWidth: 0.6, edgeFade, solid: 1, line, outline, dashed, plain, ring };
    }
    const role = row.role || "subject";
    const column = colourColumn(row.id), p = profileOf(row.id);
    if (column && p && isNumberColumn(row.id, column)) {
      // A number: five steps of equal counts, sand to brown, every area with the edge.
      const cuts = p.numbers[column].breaks, first = 5 - cuts.length;
      const fill = ["step", ["to-number", ["get", column], cuts[0]], colour(`--n-${first}`), ...cuts.flatMap((cut, i) => [cut, colour(`--n-${first + i + 1}`)])];
      return { fill, edge: colour("--n-edge"), edgeWidth: 0.6, edgeFade, solid: 1, line: fill };
    }
    if (column && p && p.columns[column]) {
      const values = p.columns[column].values.map(one => one.value);
      const what = ["to-string", ["get", column]];
      const pairs = values.map(value => [value, valueColour(row.id, column, value)]);
      const fill = ["match", what, ...pairs.flatMap(pair => pair), EMPTY_VALUE, colour("--c-empty"), colour("--c-other")];
      const pale = [...pairs.filter(([, fill]) => isPale(fill)).map(([value, fill]) => [value, edgeOf(fill)]), ...(isPale(colour("--c-empty")) ? [[EMPTY_VALUE, colour("--c-empty-edge")]] : [])];
      const edge = pale.length ? ["match", what, ...pale.flatMap(pair => pair), clear] : null;
      return { fill, edge, edgeWidth: 0.6, edgeFade, solid: 1, line: fill };
    }
    if (role.startsWith("protection")) {
      // A protection dataset opened as the subject: its grey at full strength, with its edge.
      const level = role === "protection_strict" ? "strict" : "network";
      const grey = nbBasemap.written(nbBasemap.mixed(nbBasemap.parse(colour("--area")), nbBasemap.parse(colour("--ink")), number(`--p-${level}`)));
      const line = nbBasemap.written(nbBasemap.mixed(nbBasemap.parse(colour("--area")), nbBasemap.parse(colour("--ink")), number(`--p-${level}-edge`)));
      return { fill: grey, edge: line, edgeWidth: level === "strict" ? 0.8 : 0.6, solid: 1, line };
    }
    const one = markColour(row);
    if (role === "outline") return { fill: clear, edge: one, edgeWidth: 1.4, solid: 1, line: one, everywhere: true };
    return row.group === "plans" ? { fill: one, edge: one, edgeWidth: 1.5, solid: 0.15, line: one } : { fill: one, edge: one, edgeWidth: 1, solid: 0.85, line: one };
  }
  // The subject is drawn in full and the others quieter. With no dataset
  // opened there is no subject to give way to: all are drawn in full.
  const isFocus = id => id === subject() || (mode === "data" && !sel);
  // What a dataset's paint depends on: when this changes it is drawn again.
  const paintKey = id => `${colourColumn(id) || ""}|${profileOf(id) ? "p" : ""}|${rowOf(id)?.analysis ? `${showAround ? "around" : ""}|${[...partsOff].join(",")}` : ""}`;
  // An analysis with several layers (overlap, 0.21.0): the card names them
  // (parts: id and the column that tells them apart); a layer switched off
  // is left out of every layer of the map, inside and around.
  function partFilter(id) {
    const parts = rowOf(id)?.analysis ? (details[id]?.parts || []) : [];
    const off = parts.filter(one => partsOff.has(one.id));
    return off.length ? ["!", ["in", ["get", off[0].column], ["literal", off.map(one => one.value)]]] : null;
  }
  // The surroundings of an analysis (0.21.0): the pieces outside Assen
  // (nb_inside 0) as layers of their own, in exactly the style of the
  // layers inside: the same colours, no fading, no lighter tone. Kept apart
  // here so a later build can draw the surroundings another way without
  // touching the layers of Assen or any analysis.
  const OUTSIDE = ["==", ["coalesce", ["get", "nb_inside"], 1], 0];
  function aroundLayers(source, from, dataset, paint, quiet, parted) {
    const around = kind => ["all", ["==", ["geometry-type"], kind], OUTSIDE, ...(paint.where ? [paint.where] : []), ...(parted ? [parted] : [])];
    const ids = [`${source}-around-fill`, `${source}-around-line`, `${source}-around-point`];
    map.addLayer({ id: ids[0], type: "fill", ...from, metadata: dataset, filter: around("Polygon"), paint: { "fill-color": paint.fill, "fill-opacity": paint.solid * quiet } }, "nb-outline");
    map.addLayer({ id: ids[1], type: "line", ...from, metadata: dataset, filter: paint.plain ? ["all", around("LineString"), paint.plain] : around("LineString"), paint: { "line-color": paint.line, "line-width": 2, "line-opacity": quiet } }, "nb-outline");
    map.addLayer({ id: ids[2], type: "circle", ...from, metadata: dataset, filter: around("Point"), paint: { "circle-color": paint.line, "circle-radius": paint.ring ? ["case", paint.ring, 5, 4.2] : 4.2, "circle-opacity": quiet, "circle-stroke-color": paint.ring ? ["case", paint.ring, colour("--ink"), colour("--paper")] : colour("--paper"), "circle-stroke-width": paint.ring ? ["case", paint.ring, 2.4, 1] : 1, "circle-stroke-opacity": quiet } }, "nb-outline");
    for (const one of paint.dashed || []) {
      const id = `${source}-around-dash-${one.id}`;
      ids.push(id);
      map.addLayer({ id, type: "line", ...from, metadata: dataset, filter: ["all", around("LineString"), one.only], layout: { "line-cap": "round" }, paint: { "line-color": paint.line, "line-width": 2.4, "line-opacity": quiet, "line-dasharray": one.dash } }, "nb-outline");
    }
    if (paint.outline) {
      ids.push(`${source}-around-outline`);
      map.addLayer({ id: `${source}-around-outline`, type: "line", ...from, metadata: dataset, filter: ["all", around("Polygon"), paint.outline], paint: { "line-color": paint.line, "line-width": 1.8, "line-opacity": quiet } }, "nb-outline");
    }
    return ids;
  }
  function drawDatasets() {
    if (!mapReady) return;
    const wanted = onMap();
    // The chosen one is drawn in full; any other kept on the map is drawn
    // quieter (45%, no edge). When the choice changes, both are drawn again.
    // Published: an analysis has a tile file per profile (0.23.0), a dataset one.
    const tilesOf = id => { if (!FILES) return tiled.get(tileKey(id)) || null; const row = rowOf(id), file = row.tiles_by_profile?.[profileFor(id)] || row.tiles; return file ? new URL(file, document.baseURI).href : null; };
    for (const [id, kept] of [...drawn]) if (!wanted.includes(id) || kept.focus !== isFocus(id) || kept.tiles !== tilesOf(id) || kept.paint !== paintKey(id)) removeDataset(id);
    for (const id of wanted) {
      if (drawn.has(id)) continue;
      const row = rowOf(id), source = `ds-${id}`, focus = isFocus(id);
      const tiles = tilesOf(id);
      if (row.kind === "view") {
        // A map service is shown as a picture, at the bottom of the subject group (its tiles pass through naturebase's server).
        const layers = (details[id]?.layers) || [];
        if (!layers.length) { drawn.set(id, { source, layers: [], focus, tiles, paint: paintKey(id) }); continue; }
        const address = layers[layers.length - 1].tiles;
        map.addSource(source, { type: "raster", tiles: [address.startsWith("/") ? location.origin + address : address], tileSize: 256 });
        map.addLayer({ id: `${source}-photo`, type: "raster", source, paint: { "raster-opacity": focus ? 1 : 0.45 } }, "nb-subject-shapes");
        drawn.set(id, { source, layers: [`${source}-photo`], focus, tiles, paint: paintKey(id) });
        continue;
      }
      // The shapes come as GeoJSON (the app: what is in view), or from a
      // tile file with one layer, "data" (published; or the app's own file
      // for a dataset too large to send).
      const from = tiles ? { source, "source-layer": "data" } : { source };
      if (FILES && !tiles) { drawn.set(id, { source, layers: [], focus, tiles, paint: paintKey(id) }); continue; }
      if (tiles) map.addSource(source, { type: "vector", url: "pmtiles://" + tiles });
      else map.addSource(source, { type: "geojson", data: EMPTY });
      const paint = paintOf(row), quiet = focus ? 1 : 0.45, dataset = { dataset: id };
      const parted = partFilter(id);
      const inside = kind => ["all", ["==", ["geometry-type"], kind], ...(paint.everywhere ? [] : [INSIDE]), ...(paint.where ? [paint.where] : []), ...(parted ? [parted] : [])];
      const layers = [`${source}-fill`, `${source}-edge`, `${source}-line`, `${source}-point`];
      // Under the outline's anchor: the border, the selection and the names stay on top.
      map.addLayer({ id: layers[0], type: "fill", ...from, metadata: dataset, filter: inside("Polygon"), paint: { "fill-color": paint.fill, "fill-opacity": paint.solid * quiet } }, "nb-outline");
      map.addLayer({ id: layers[1], type: "line", ...from, metadata: dataset, filter: inside("Polygon"), paint: { "line-color": paint.edge || "rgba(0, 0, 0, 0)", "line-width": paint.edgeWidth, "line-opacity": focus && paint.edge ? (paint.edgeFade || 1) : 0 } }, "nb-outline");
      map.addLayer({ id: layers[2], type: "line", ...from, metadata: dataset, filter: paint.plain ? ["all", inside("LineString"), paint.plain] : inside("LineString"), paint: { "line-color": paint.line, "line-width": 2, "line-opacity": quiet } }, "nb-outline");
      map.addLayer({ id: layers[3], type: "circle", ...from, metadata: dataset, filter: inside("Point"), paint: { "circle-color": paint.line, "circle-radius": paint.ring ? ["case", paint.ring, 5, 4.2] : 4.2, "circle-opacity": quiet, "circle-stroke-color": paint.ring ? ["case", paint.ring, colour("--ink"), colour("--paper")] : colour("--paper"), "circle-stroke-width": paint.ring ? ["case", paint.ring, 2.4, 1] : 1, "circle-stroke-opacity": quiet } }, "nb-outline");
      for (const one of paint.dashed || []) {
        // A dashed or dotted line (connections): its own layer, round ends so a dot is a dot.
        const id = `${source}-dash-${one.id}`;
        layers.push(id);
        map.addLayer({ id, type: "line", ...from, metadata: dataset, filter: ["all", inside("LineString"), one.only], layout: { "line-cap": "round" }, paint: { "line-color": paint.line, "line-width": 2.4, "line-opacity": quiet, "line-dasharray": one.dash } }, "nb-outline");
      }
      if (paint.outline) {
        // Areas drawn as an outline only (water core areas): a line along their edge.
        layers.push(`${source}-outline`);
        map.addLayer({ id: `${source}-outline`, type: "line", ...from, metadata: dataset, filter: ["all", inside("Polygon"), paint.outline], paint: { "line-color": paint.line, "line-width": 1.8, "line-opacity": quiet } }, "nb-outline");
      }
      if (row.analysis && showAround && !paint.everywhere) layers.push(...aroundLayers(source, from, dataset, paint, quiet, parted));
      drawn.set(id, { source, layers, clickable: layers, focus, tiles, paint: paintKey(id) });
    }
    // In the order they are wanted: the subject last, so it lies on top
    // whichever was added first.
    for (const id of wanted) for (const layer of drawn.get(id)?.layers || []) if (map.getLayer(layer)) map.moveLayer(layer, "nb-outline");
    $("map").dataset.drawn = [...drawn.keys()].join(" ");      // a mark for tests
    fetchShapes();
  }
  // A dataset whose shapes in view did not all fit: ask for its tile file,
  // and switch to it when it is ready (the server makes it in the background).
  function wantTiles(id) {
    const key = tileKey(id);
    if (FILES || tiled.has(key) || waitingTiles.has(key) || noTiles.has(key)) return;
    waitingTiles.add(key);
    const again = async () => {
      let told = null;
      try { told = await ask("/drawing", about(id)); } catch (error) { told = { failed: error.message }; }
      if (told.ready) {
        waitingTiles.delete(key);
        tiled.set(key, new URL("/api/viewer/drawing/file/" + told.file, location.origin).href);
        $("map").dataset.tiled = [...tiled.keys()].join(" ");       // a mark for tests
        if (mapReady && onMap().includes(id)) drawDatasets();
      } else if (told.failed) { waitingTiles.delete(key); noTiles.add(key); }
      else setTimeout(again, 2500);
    };
    again();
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
      if (drawn.get(id)?.tiles) continue;      // drawn from its tile file: nothing to fetch
      try {
        const found = await ask("/shapes", { ...about(id), box });
        if (asked !== shapeAsk) return;
        if (map.getSource(`ds-${id}`) && !drawn.get(id)?.tiles) map.getSource(`ds-${id}`).setData(found);
        if (found.cut) wantTiles(id);
        cut = cut || found.cut;
      } catch (error) { /* the legend says what cannot be drawn */ }
    }
    cutCount = cut ? 5000 : 0;
    $("mapnote").hidden = !cut;
    // While the whole dataset is being prepared the note says so; when that failed, it says to zoom in.
    const waiting = onMap().some(id => waitingTiles.has(tileKey(id)));
    $("mapnote").textContent = cut ? t(waiting ? "map_cut_wait" : "map_cut", { count: fmt(5000) }) : "";
  }
  function showFeature(id, event) {
    const feature = event.features && event.features[0]; if (!feature) return;
    const labels = Object.fromEntries((details[id]?.columns || []).map(c => [c.column_name, c[`label_${lang}`] || c.label_en || c.column_name]));
    const analysis = rowOf(id)?.analysis;
    // An analysis: the class and its reasons in words come first, the numbers behind them under it.
    const said = feature.properties || {};
    const style = analysis ? styleOf(id) : null, picked = style ? classOf(id, said[style.column]) : null;
    // Connections (0.20.0) says its words in words_*, and names a state that is no class of its result (a place, a bottleneck).
    const reason = said["reasons_" + lang] || said.reasons_en || said["words_" + lang] || said.words_en || "";
    const named = picked ? picked.name : (style && said[style.column] ? t((style.words || "") + said[style.column]) : "");
    const why = picked || (style && reason) ? `<p class="why">${named ? `<b>${esc(named)}</b>: ` : ""}${esc(reason)}</p>` : "";
    const yesNo = value => (value === true || value === "true" ? t("an_yes") : value === false || value === "false" ? t("an_no") : String(value).slice(0, 200));
    const cells = Object.entries(said).filter(([k, v]) => v !== null && v !== "" && k !== "nb_inside" && k !== "mvt_id" && !(analysis && (k.startsWith("reasons_") || k.startsWith("words_") || k === style?.column)))
      .map(([k, v]) => `<tr><td class="soft">${esc(labels[k] || k)}</td><td>${esc(analysis ? yesNo(v) : String(v).slice(0, 200))}</td></tr>`).join("");
    // The column that numbers a dataset's rows; an analysis numbers its green areas.
    const key = analysis ? (details[id]?.key || "feature_id") : "feature_id";
    const fid = said[key];
    // The pop-up never grows taller than half the map, so MapLibre can
    // always place it above or below the click without cutting it off.
    const box = map.getContainer();
    box.style.setProperty("--popup-room", Math.max(140, Math.floor(box.clientHeight / 2) - 34) + "px");
    if (popup) popup.remove();
    popup = new maplibregl.Popup({ maxWidth: Math.max(220, Math.min(380, box.clientWidth - 40)) + "px" }).setLngLat(event.lngLat)
      .setHTML(`<div class="pophead"><b>${esc(title(rowOf(id)))}</b>${!analysis && fid !== undefined && fid !== null ? `<button type="button" data-feature-rows="${esc(fid)}" data-feature-of="${esc(id)}">${esc(t("popup_in_rows"))}</button>` : ""}</div>${why}<table>${cells}</table>`).addTo(map);
  }
  async function toggleRemoved(id) {
    if (!mapReady) return;
    if (removedOf === id) { removedOf = null; onTop.removed = EMPTY; map.getSource("removed").setData(EMPTY); }
    else {
      removedOf = id;
      let found = EMPTY;
      try { found = await ask("/removed", { id }); onTop.removed = found; if (mapReady) map.getSource("removed").setData(found); } catch (error) { removedOf = null; }
      // Show the study area and every removed feature together.
      const boxes = [outlineBox(), boxOf(found)].filter(Boolean);
      opening = false;
      if (boxes.length) map.fitBounds([[Math.min(...boxes.map(b => b[0][0])), Math.min(...boxes.map(b => b[0][1]))],
                                       [Math.max(...boxes.map(b => b[1][0])), Math.max(...boxes.map(b => b[1][1]))]], { padding: mapPadding(), duration: 300 });
    }
    closeSheet();
  }


  // ------------------------------------------------------------ the sheets
  // A sheet is a card in the middle of the screen, over everything. All
  // that used to be a page or a panel of its own opens as one: About a
  // dataset, the accounts, the map's look, Publish, Share, Settings, the
  // Guide, starting or opening a collection, what an analysis can't tell.
  // One sheet at a time; Escape or its cross closes it.
  const closeButton = () => `<button type="button" class="icon x" data-do="sheet-close" aria-label="${esc(t("close"))}" title="${esc(t("close"))}">${ICON.close}</button>`;
  function openSheet(name, values = {}) {
    sheet = { name, ...values };
    $("sheet").hidden = false;
    $("sheetbody").className = "card" + (["guide", "about", "settings", "collection", "gear"].includes(name) ? " wide" : "");
    $("sheetbody").scrollTop = 0;
    renderSheet();
    document.body.dataset.sheet = name;
    const first = $("sheetbody").querySelector("[data-do=sheet-close]"); if (first) first.focus();
  }
  function closeSheet() {
    // Without a collection there is nothing behind the setup: it stays.
    if (sheet?.name === "collection" && !state?.collection) return;
    // A review card closed in any way (its cross, Escape, Cancel) leaves no trace (0.18.0).
    const leaving = sheet?.name === "own" ? ownCard : null;
    sheet = null; $("sheet").hidden = true; delete document.body.dataset.sheet;
    if (leaving) ownCancel(leaving);
  }
  function renderSheet() {
    if (!sheet) return;
    const draw = { about: renderAbout, accounts: renderAccounts, look: renderLook, publish: renderPublish, settings: renderSettings,
                   collection: renderCollection, guide: renderGuide, limits: renderLimits, gear: renderGear,
                   own: renderOwn, ownDetails: renderOwnDetails, ownRemove: renderOwnRemove }[sheet.name];
    if (draw) draw();
  }

  // About a dataset: what the catalogue and the harvester know about it.
  const kindWord = kind => kind ? t("kind_" + kind) : "–";
  function renderAbout() {
    const row = rowOf(sheet.id); if (!row) return closeSheet();
    const detail = details[row.id];
    // Published: no Read more or History, and Cleaning only when there are numbers.
    const tabs = ["about", "columns", "cleaning", "docs", "history"].filter(key => CAN[key] !== false && (key !== "cleaning" || CAN.change || !detail || detail.audit));
    if (!tabs.includes(tab)) tab = "about";
    let body = `<p class="soft">${esc(t("loading"))}</p>`;
    if (detail) body = ({ about: aboutTab, columns: columnsTab, cleaning: cleaningTab, docs: docsTab, history: historyTab })[tab](row, detail);
    $("sheetbody").innerHTML = `${closeButton()}<h2 id="sheet-title">${esc(title(row))}</h2><p class="soft" style="margin-top:-6px">${esc(row[`title_${other()}`] || "")}</p>
      <div class="tabs" role="tablist">${tabs.map(key => `<button type="button" role="tab" data-tab="${key}" aria-selected="${tab === key}">${esc(t(key))}</button>`).join("")}</div><div id="aboutbody">${body}</div>`;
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
        ${download}</div>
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
      if (!draft) return;                  // the panel was closed meanwhile
      if (!draft.parts.length) { preview = null; drawDraft(); renderArea(); return; }
      try { preview = await send("/area/preview", { parts: draft.parts, buffer: draft.buffer }); }
      catch (error) { preview = null; if ($("areaerr")) $("areaerr").textContent = error.message; return; }
      if (!draft) { preview = null; return; }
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
    openSheet("accounts");
    try { accounts = await ask("/accounts"); } catch (error) { accounts = []; }
    if (sheet?.name === "accounts") renderSheet();
  }
  function renderAccounts() {
    $("sheetbody").innerHTML = `${closeButton()}<h2 id="sheet-title">${esc(t("accounts_title"))}</h2><p class="soft">${esc(t("accounts_hint"))}</p>
      ${(accounts || []).map(account => `<div class="account"><div style="display:flex;justify-content:space-between;gap:8px"><b>${esc(account.name)}</b>
        <span class="${account.complete ? "good" : "badtext"} small">${esc(account.complete ? t("account_complete") : t("account_incomplete"))}</span></div>
        <p class="soft small" style="margin:4px 0 0">${esc(t("used_by"))}: ${account.datasets.map(d => esc(d.title)).join(", ") || "–"}</p>
        ${account.keys.map(key => `<div class="key"><label for="key-${esc(key.name)}">${esc(key.label)}</label>
          <span class="soft small"> ${esc(key.set ? `${t("key_set")} (${key.shown})` : t("key_not_set"))}</span>
          <p class="soft small" style="margin:2px 0">${esc(key.about)} ${linked(key.where)}</p>
          <div class="pair"><input type="${key.secret ? "password" : "text"}" id="key-${esc(key.name)}" autocomplete="off"><button type="button" data-save-key="${esc(key.name)}">${esc(t("save"))}</button></div></div>`).join("")}
        <div class="acts"><button type="button" data-test-account="${esc(account.id)}">${esc(t("test"))}</button></div><p class="small" id="test-${esc(account.id)}"></p></div>`).join("")}`;
  }

  // ------------------------------------------------------- the share dialog
  function openShare() {
    const can = rows.filter(row => row.shareable);
    if (!can.length) { stripMessage(t("share_nothing")); return; }
    $("sheetbody").innerHTML = `<h2 id="sheet-title">${esc(t("share_title"))}</h2><p class="soft">${esc(t("share_hint"))}</p>${ownTermsNote(can)}
      <p class="small soft">${esc(t("share_relevant_note"))}</p>
      <div class="acts" style="margin-top:4px"><button type="button" data-share-all="1">${esc(t("select_all"))}</button><button type="button" data-share-all="0">${esc(t("select_none"))}</button></div>
      <div class="ticks">${can.map(row => `<label><input type="checkbox" data-share="${esc(row.id)}" ${row.relevant ? "checked" : ""}><span class="grow">${esc(title(row))}</span><span class="soft small num">${row.count === null ? "" : fmt(row.count)}</span></label>`).join("")}</div>
      <label class="check" style="margin-top:6px"><input type="checkbox" id="share-raw"><span>${esc(t("share_raw"))}</span></label>
      <p style="margin:14px 0 0">${esc(t("share_always"))}</p><ul class="inc"><li>${esc(t("inc_overview"))}</li><li>${esc(t("inc_log"))}</li><li>${esc(t("inc_names"))}</li><li>${esc(t("inc_docs"))}</li></ul>
      <p>${esc(t("share_file"))}: <code>${esc(state.exports_folder)}</code></p>
      <p class="small badtext" id="share-err"></p>
      <div class="acts"><button type="button" class="main" data-do="share-now">${esc(t("share_do"))}</button><button type="button" data-do="share-cancel">${esc(t("cancel"))}</button></div>`;
    sheet = { name: "static" }; $("sheetbody").className = "card"; $("sheet").hidden = false;
    $("sheetbody").querySelector("[data-do=share-now]").focus();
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
      closeSheet();
    } catch (error) { $("share-err").textContent = error.message; }
  }

  // ---------------------------------------------- bring your own data (0.18.0)
  // The problem this solves: a file of your own (from a colleague, from
  // QGIS, a GPS track) had no way into the collection but a hand-written
  // catalogue row. Now it is dropped on the Data tab, or picked with Add
  // data, and comes in like this:
  //
  //   the upload      each file goes to the app on its own, as it is
  //                   (/api/viewer/upload); the app keeps it in a waiting
  //                   folder and checks what it really is
  //   the cards       what waits there, one source at a time
  //                   (/incoming): each gets a review card with what the
  //                   app read and guessed (/incoming/look)
  //   Save, Cancel    Save runs "harvest add <file> --save ..." (the
  //                   terminal's own command); Cancel leaves no trace
  //   Details, Remove on the card of a dataset you added: change what the
  //                   card said, or take it out again ("harvest remove")
  //
  // None of this exists on the published website (CAN.change).
  let ownQueue = [];         // the sources still waiting for their card
  let ownCard = null;        // the open review card
  let ownSaving = null;      // what the running "harvest add" or "harvest remove" is about
  let ownInput = null;       // the hidden file picker behind Add data
  let ownCount = 0;          // how many sources this drop brought (the card's "File n of m")
  const OWN_ACCEPT = ".gpkg,.geojson,.json,.zip,.gpx,.shp,.shx,.dbf,.prj,.cpg,.xml";
  const ownShape = shape => (shape ? t("kind_" + shape) : t("kind_table"));
  // The picker: several files at once (the parts of a shapefile belong together).
  function ownPick() {
    if (!ownInput) {
      ownInput = document.createElement("input");
      Object.assign(ownInput, { type: "file", multiple: true, accept: OWN_ACCEPT, hidden: true, id: "own-files" });
      ownInput.addEventListener("change", () => ownBring([...ownInput.files]));
      document.body.append(ownInput);
    }
    ownInput.value = "";
    ownInput.click();
  }
  // One file to the app, as it is, with its name in a header; the strip shows how far it is.
  function ownSend(file, token) {
    return new Promise((resolve, reject) => {
      const request = new XMLHttpRequest();
      request.open("POST", "/api/viewer/upload");
      request.setRequestHeader("X-Naturebase-Name", encodeURIComponent(file.name));
      request.setRequestHeader("X-Naturebase-Language", lang);
      if (token) request.setRequestHeader("X-Naturebase-Folder", token);
      request.upload.onprogress = event => { if (event.lengthComputable) stripMessage(t("own_sending", { file: file.name, percent: Math.round(event.loaded / event.total * 100) })); };
      request.onload = () => {
        let told = {};
        try { told = JSON.parse(request.responseText || "{}"); } catch (error) { /* not an answer of ours */ }
        if (request.status === 200) resolve(told); else reject(new Error(told.problem || request.statusText));
      };
      request.onerror = () => reject(new Error(t("failed")));
      request.send(file);
    });
  }
  async function ownBring(files) {
    if (!files.length || !CAN.change || !state?.collection) return;
    if (mode !== "data") setMode("data");
    const problems = [];
    let token = "";
    for (const file of files) {
      // A file over the limit is not sent at all (the app would refuse it before reading it).
      if (state.upload_limit && file.size > state.upload_limit) {
        problems.push(t("own_too_large", { file: file.name, most: (state.upload_limit / 1024 ** 3).toFixed(1).replace(/\.0$/, "") }));
        continue;
      }
      try { token = (await ownSend(file, token)).token || token; }
      catch (error) { problems.push(error.message); }
    }
    if (!token) { stripMessage(problems.join(" ") || t("failed"), "busy"); return; }
    let waiting = { sources: [], problems: [] };
    try { waiting = await ask("/incoming", { token }); } catch (error) { problems.push(error.message); }
    problems.push(...(waiting.problems || []));
    if (problems.length) stripMessage(problems.join(" "), "busy");
    else if (!jobActive) $("strip").hidden = true;
    if (!waiting.sources?.length) { send("/incoming/cancel", { token }).catch(() => {}); return; }
    ownQueue.push(...waiting.sources.map(one => ({ token, ...one })));
    ownCount = ownQueue.length + (ownCard ? 1 : 0);
    if (!ownCard && !ownSaving) ownNext();
    else if (ownCard) renderSheet();
  }
  // The next source's card, or nothing more.
  async function ownNext() {
    const next = ownQueue.shift();
    if (!next) { ownCard = null; ownCount = 0; return; }
    ownCard = { ...next, look: null, crs: null, error: "", cleared: new Set(), layers: {}, shared: null, n: ownCount - ownQueue.length, m: ownCount };
    openSheet("own");
    await ownLook();
  }
  async function ownLook() {
    const card = ownCard;
    if (!card) return;
    card.look = null; card.error = ""; renderSheet();
    try { card.look = await ask("/incoming/look", { token: card.token, main: card.main, ...(card.crs ? { crs: card.crs } : {}) }); }
    catch (error) { card.error = error.message; }
    if (ownCard !== card) return;
    if (card.look) ownPrepare(card);
    if (sheet?.name === "own") renderSheet();
  }
  // What the card starts with: the file's own values and the app's guesses.
  // A value typed earlier (before the coordinate system was changed) stays.
  function ownPrepare(card) {
    for (const layer of card.look.layers) {
      const before = card.layers[layer.name] || {};
      card.layers[layer.name] = {
        ticked: layer.can_add && (before.ticked ?? layer.ticked),
        kind: before.kind || (layer.match ? "version" : "new"), of: before.of ?? (layer.match ? layer.match.id : ""),
        version: before.version ?? layer.version, title: before.title ?? layer.title, title_other: before.title_other ?? "",
        description: before.description ?? layer.description, description_other: before.description_other ?? "",
        colour_by: before.colour_by ?? (layer.colour_by || ""), choosing: !!before.choosing };
    }
    card.shared = card.shared || { owner: "", licence: "", licence_other: "", group: "", group_new: "", public: false };
  }
  // Values typed into the card are read back before it is drawn again.
  function ownCapture() {
    const card = ownCard; if (!card || !card.look) return;
    for (const el of $("sheetbody").querySelectorAll("[data-own-field]")) {
      const [layer, name] = [el.dataset.ownLayer, el.dataset.ownField];
      const value = el.type === "checkbox" ? el.checked : el.type === "radio" ? (el.checked ? el.value : undefined) : el.value;
      if (value === undefined) continue;
      if (layer === undefined) card.shared[name] = name === "public" ? value === "yes" : value;
      else if (card.layers[layer]) card.layers[layer][name] = value;
    }
  }
  // "guessed": shown beside a value the app guessed, until it is confirmed (OK) or changed.
  const ownGuessed = (key, guessed) => (!guessed || ownCard?.cleared.has(key) ? "" :
    `<span class="guessed" data-guess="${esc(key)}">${esc(t("own_guessed"))} <button type="button" class="linklike" data-own-keep="${esc(key)}" title="${esc(t("own_keep_about"))}">${esc(t("own_keep"))}</button></span>`);
  const ownTermsMissing = shared => !shared.owner.trim() || !(shared.licence === "other" ? shared.licence_other : shared.licence).trim() || /^(unknown|onbekend)$/i.test((shared.licence === "other" ? shared.licence_other : shared.licence).trim());
  function ownLayerTitle(layer) { const one = ownCard.layers[layer.name]; return (one && one.title) || layer.title || layer.name || ownCard.name; }
  function renderOwn() {
    const card = ownCard;
    if (!card) return closeSheet();
    const head = `${closeButton()}<h2 id="sheet-title">${esc(t("own_card_title", { file: card.name }))}</h2>${card.m > 1 ? `<p class="soft small" id="own-n">${esc(t("own_card_of", { n: card.n, m: card.m }))}</p>` : ""}`;
    if (!card.look) {
      $("sheetbody").innerHTML = head + (card.error ? `<p class="notice warn" id="own-error">${esc(card.error)}</p><div class="acts"><button type="button" data-do="own-cancel">${esc(t("close"))}</button></div>`
        : `<p class="soft" id="own-reading">${esc(t("own_reading", { file: card.name }))}</p>`);
      return;
    }
    const look = card.look, layers = look.layers;
    const addable = layers.filter(layer => layer.can_add);
    // 1. What's in the file.
    const asked = layers.find(layer => layer.crs_asked);
    const crsNow = card.crs || "EPSG:28992";
    let part = `<h3>${esc(t("own_h_file"))}</h3>`;
    if (layers.length > 1) part += `<div class="ticks" id="own-layers">${layers.map(layer => `<label${layer.can_add ? "" : ` class="soft"`}><input type="checkbox" data-own-tick="${esc(layer.name)}" ${card.layers[layer.name]?.ticked ? "checked" : ""} ${layer.can_add ? "" : "disabled"}><span class="grow"><b>${esc(layer.name || look.main)}</b> · ${esc(t("own_layer_count", { count: fmt(layer.count), shapes: ownShape(layer.shape) }))}${layer.where ? `<br><small>${esc(layer.where)}</small>` : ""}</span></label>`).join("")}</div>`;
    else part += `<p id="own-count">${esc(t("own_layer_count", { count: fmt(layers[0].count), shapes: ownShape(layers[0].shape) }))}${layers[0].name ? ` <span class="soft">(${esc(layers[0].name)})</span>` : ""}</p>`;
    if (asked) {
      const pick = (value, label) => `<label class="radio"><input type="radio" name="own-crs" data-own-crs="${value}" ${crsNow === value || (value === "code" && !["EPSG:28992", "EPSG:4326"].includes(crsNow)) ? "checked" : ""}><span><b>${esc(label)}</b></span></label>`;
      part += `<div class="notice warn" id="own-crs"><p style="margin-top:0">${esc(t("own_crs_ask"))} ${ownGuessed("crs", !card.crs)}</p>${pick("EPSG:28992", t("own_crs_rd"))}${pick("EPSG:4326", t("own_crs_lonlat"))}${pick("code", t("own_crs_code"))}
        ${!["EPSG:28992", "EPSG:4326"].includes(crsNow) ? `<input type="text" id="own-crs-code" inputmode="numeric" value="${esc(crsNow.replace("EPSG:", ""))}" placeholder="3035">` : ""}<p class="small" style="margin-bottom:0">${esc(t("own_crs_warn"))}</p></div>`;
    } else part += `<p class="soft small" id="own-crs-read">${esc(t("own_crs_read", { crs: layers[0].crs || "?" }))}</p>`;
    if (layers.length === 1 && layers[0].where) part += `<p class="notice ${layers[0].can_add ? "" : "warn"}" id="own-where">${esc(layers[0].where)}</p>`;
    part += ownPreview(look);
    if (!addable.length) {
      $("sheetbody").innerHTML = head + part + `<div class="acts"><button type="button" data-do="own-cancel" id="own-close">${esc(t("close"))}</button></div>`;
      return;
    }
    // 2 to 5, per ticked layer: new or a version, title, description, colour by.
    const ticked = layers.filter(layer => layer.can_add && card.layers[layer.name]?.ticked);
    const perLayer = ticked.map(layer => {
      const one = card.layers[layer.name], key = layer.name, attr = `data-own-layer="${esc(key)}"`;
      const matchTitle = layer.match ? (layer.match.title?.[lang] || layer.match.id) : "";
      let kind = `<h3>${esc(t("own_h_kind"))}</h3>`;
      if (layer.match && !one.choosing) {
        kind += `<p>${esc(t("own_version_q", { title: matchTitle }))}</p>
          <label class="radio"><input type="radio" name="own-kind-${esc(key)}" value="version" ${attr} data-own-field="kind" data-own-redraw ${one.kind === "version" ? "checked" : ""}><span><b>${esc(t("own_as_version", { title: matchTitle }))}</b> ${ownGuessed(key + "|kind", one.kind === "version")}</span></label>
          <label class="radio"><input type="radio" name="own-kind-${esc(key)}" value="new" ${attr} data-own-field="kind" data-own-redraw ${one.kind === "new" ? "checked" : ""}><span><b>${esc(t("own_as_new"))}</b></span></label>`;
      } else if (one.kind === "version") {
        kind += `<label class="field"><span>${esc(t("own_existing"))}</span><select ${attr} data-own-field="of" data-own-redraw>${look.existing.map(row => `<option value="${esc(row.id)}" ${row.id === one.of ? "selected" : ""}>${esc(row["title_" + lang] || row.title_en || row.id)}</option>`).join("")}</select></label>
          <button type="button" class="linklike" data-own-new="${esc(key)}">${esc(t("own_as_new"))}</button>`;
      } else {
        kind += `<p><b>${esc(t("own_new_dataset"))}</b>${look.existing.length ? ` · <button type="button" class="linklike" data-own-choose="${esc(key)}">${esc(t("own_choose_existing"))}</button>` : ""}</p>`;
      }
      if (one.kind === "version") kind += `<label class="field"><span>${esc(t("own_version"))} ${ownGuessed(key + "|version", !!layer.version && one.version === layer.version)}</span><input type="text" ${attr} data-own-field="version" value="${esc(one.version)}" placeholder="2026"></label><p class="small soft">${esc(t("own_version_about"))}</p>`;
      const offered = layer.offered || [];
      return `<div class="ownlayer" data-own-block="${esc(key)}">${ticked.length > 1 ? `<h3 class="ownlayername">${esc(layer.name)}</h3>` : ""}${kind}
        <label class="field"><span>${esc(t("own_title"))} ${ownGuessed(key + "|title", layer.title_guessed && one.title === layer.title)}</span><input type="text" ${attr} data-own-field="title" value="${esc(one.title)}"></label>
        <label class="field"><span class="soft">${esc(t("own_title_other"))}</span><input type="text" ${attr} data-own-field="title_other" value="${esc(one.title_other)}" placeholder="${esc(t("own_other_same"))}"></label>
        <label class="field"><span>${esc(t("own_description"))}</span><textarea rows="3" ${attr} data-own-field="description">${esc(one.description)}</textarea></label>
        <label class="field"><span class="soft">${esc(t("own_description_other"))}</span><textarea rows="2" ${attr} data-own-field="description_other">${esc(one.description_other)}</textarea></label>
        ${offered.length ? `<label class="field"><span>${esc(t("own_colour_by"))} ${ownGuessed(key + "|colour", !!layer.colour_by && one.colour_by === layer.colour_by)}</span><select ${attr} data-own-field="colour_by">${offered.map(name => `<option value="${esc(name)}" ${name === one.colour_by ? "selected" : ""}>${esc(name.replace(/_/g, " "))}</option>`).join("")}</select></label>` : ""}</div>`;
    }).join("");
    // 6 to 9: owner, licence, group, public (one for the whole file).
    const shared = card.shared;
    const licences = look.licences || [];
    const licenceSelect = `<select data-own-field="licence" data-own-redraw id="own-licence"><option value="" ${!shared.licence ? "selected" : ""}>–</option>${licences.map(one => `<option value="${esc(one)}" ${shared.licence === one ? "selected" : ""}>${esc(one)}</option>`).join("")}<option value="other" ${shared.licence === "other" ? "selected" : ""}>${esc(t("own_licence_other"))}</option></select>`;
    const groupOptions = [["", t("group_other")], ...groupsShown().map(one => [one.id, groupWord(one.id)])];
    const groupSelect = `<select data-own-field="group" data-own-redraw id="own-group">${groupOptions.map(([id, word]) => `<option value="${esc(id)}" ${shared.group === id ? "selected" : ""}>${esc(word)}</option>`).join("")}<option value="new" ${shared.group === "new" ? "selected" : ""}>${esc(t("own_group_new"))}</option></select>`;
    const sharedPart = `<div class="ownshared">
      <label class="field"><span>${esc(t("own_owner"))}</span><input type="text" data-own-field="owner" id="own-owner" value="${esc(shared.owner)}"></label>
      <label class="field"><span>${esc(t("own_licence"))}</span>${licenceSelect}</label>
      ${shared.licence === "other" ? `<label class="field"><span class="soft">${esc(t("own_licence_typed"))}</span><input type="text" data-own-field="licence_other" id="own-licence-other" value="${esc(shared.licence_other)}"></label>` : ""}
      <p class="notice warn small" id="own-terms" ${ownTermsMissing(shared) ? "" : "hidden"}>${esc(t("own_missing_terms"))}</p>
      <label class="field"><span>${esc(t("own_group"))}</span>${groupSelect}</label>
      ${shared.group === "new" ? `<label class="field"><span class="soft">${esc(t("own_group_typed"))}</span><input type="text" data-own-field="group_new" id="own-group-new" value="${esc(shared.group_new)}"></label>` : ""}
      <div class="field" role="radiogroup" aria-labelledby="own-public-label"><span id="own-public-label">${esc(t("own_public"))}</span>
        <label class="radio inline"><input type="radio" name="own-public" value="no" data-own-field="public" ${shared.public ? "" : "checked"}><span>${esc(t("own_no"))}</span></label>
        <label class="radio inline"><input type="radio" name="own-public" value="yes" data-own-field="public" ${shared.public ? "checked" : ""}><span>${esc(t("own_yes"))}</span></label></div>
      <p class="small soft">${esc(t("own_public_about"))}</p></div>`;
    $("sheetbody").innerHTML = head + part + perLayer + sharedPart + `<p class="small" id="own-copy-note">${esc(look.copy_note)}</p><p class="small badtext" id="own-err"></p>
      <div class="acts"><button type="button" class="main" data-do="own-save" id="own-save">${esc(t("own_save"))}</button><button type="button" data-do="own-cancel" id="own-cancel">${esc(t("own_cancel"))}</button></div>`;
  }
  // The small preview map: the file's shapes and the collection's area, drawn as a picture.
  function ownPreview(look) {
    const shapes = look.layers.filter(layer => !ownCard.layers[layer.name] || ownCard.layers[layer.name].ticked || look.layers.length === 1).flatMap(layer => layer.preview || []);
    const area = look.area_shapes || {};
    const all = [...shapes, area.whole, area.core].filter(Boolean);
    if (!all.length) return "";
    const points = [];
    const walk = coords => (typeof coords[0] === "number" ? points.push(coords) : coords.forEach(walk));
    for (const one of all) walk(one.coordinates);
    if (!points.length) return "";
    const lat = points.reduce((sum, one) => sum + one[1], 0) / points.length, k = Math.cos(lat * Math.PI / 180);
    // Many points: the extent is found by walking them, not by spreading them into Math.min.
    let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const one of points) { const x = one[0] * k, y = -one[1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const w = 320, h = 200, scale = Math.min((w - 12) / Math.max(x1 - x0, 1e-9), (h - 12) / Math.max(y1 - y0, 1e-9));
    const at = one => `${((one[0] * k - x0) * scale + (w - (x1 - x0) * scale) / 2).toFixed(1)},${((-one[1] - y0) * scale + (h - (y1 - y0) * scale) / 2).toFixed(1)}`;
    const ring = coords => "M" + coords.map(at).join("L") + "Z";
    const line = coords => "M" + coords.map(at).join("L");
    const path = geometry => {
      const c = geometry.coordinates;
      switch (geometry.type) {
        case "Polygon": return c.map(ring).join("");
        case "MultiPolygon": return c.flatMap(poly => poly.map(ring)).join("");
        case "LineString": return line(c);
        case "MultiLineString": return c.map(line).join("");
        case "Point": { const [x, y] = at(c).split(","); return `M${x - 1.6},${y}a1.6,1.6 0 1,0 3.2,0a1.6,1.6 0 1,0 -3.2,0`; }
        case "MultiPoint": return c.map(one => { const [x, y] = at(one).split(","); return `M${x - 1.6},${y}a1.6,1.6 0 1,0 3.2,0a1.6,1.6 0 1,0 -3.2,0`; }).join("");
        default: return "";
      }
    };
    const kind = geometry => (/Polygon/.test(geometry.type) ? "a" : /Line/.test(geometry.type) ? "l" : "p");
    return `<svg class="ownpreview" id="own-preview" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(t("own_h_file"))}">
      ${area.whole ? `<path class="whole" d="${path(area.whole)}"/>` : ""}
      ${shapes.map(geometry => `<path class="s${kind(geometry)}" d="${path(geometry)}"/>`).join("")}
      ${area.core ? `<path class="core" d="${path(area.core)}"/>` : ""}</svg>`;
  }
  async function ownSave() {
    const card = ownCard; if (!card || !card.look) return;
    ownCapture();
    const chosen = card.look.layers.filter(layer => layer.can_add && card.layers[layer.name]?.ticked);
    if (!chosen.length) { $("own-err").textContent = t("own_tick_one"); return; }
    const shared = card.shared;
    const choices = chosen.map(layer => {
      const one = card.layers[layer.name];
      return { layer: layer.name, title: one.title, title_other: one.title_other, description: one.description, description_other: one.description_other,
               colour_by: one.colour_by === (layer.colour_by || "") ? "" : one.colour_by,
               version_of: one.kind === "version" ? one.of : "", version: one.kind === "version" ? one.version : "" };
    });
    const values = { token: card.token, main: card.main, crs: card.look.layers.some(layer => layer.crs_asked) ? (card.crs || "EPSG:28992") : "",
                     choices, owner: shared.owner, licence: shared.licence === "other" ? shared.licence_other : shared.licence,
                     group: shared.group === "new" ? shared.group_new : shared.group, public: shared.public, original: card.name };
    ownSaving = { kind: "add", title: chosen.length === 1 ? (card.layers[chosen[0].name].title || chosen[0].title) : card.name };
    card.saving = true;
    ownSaving.token = card.token; ownSaving.main = card.main;
    try { await startAction("/incoming/save", values); }
    catch (error) { card.saving = false; ownSaving = null; $("own-err").textContent = error.message; return; }
    closeSheet();
    ownCard = null;
  }
  // Cancel: the source leaves the waiting folder (no trace), then the next card.
  function ownCancel(card) {
    if (!card || card.saving) return;
    send("/incoming/cancel", { token: card.token, main: card.main }).catch(() => {});
    if (ownCard === card) ownCard = null;
    setTimeout(ownNext, 0);
  }
  // After "harvest add" or "harvest remove" ended: open what was added, then the next card.
  async function ownAfter(told) {
    const result = told.result || {}, was = ownSaving;
    ownSaving = null;
    // A Save that failed: its file leaves the waiting folder (no trace).
    if (told.action === "harvest_add" && result.failed && was?.token) send("/incoming/cancel", { token: was.token, main: was.main }).catch(() => {});
    if (told.action === "harvest_add" && !result.failed && result.added?.length) {
      for (const id of result.added) if (rowOf(id)) shown.add(id);
      setView("map");
      await openDataset(result.added[0]);
      if (mapReady) drawDatasets();
      stripMessage(t("own_added", { title: title(rowOf(result.added[0]) || { id: result.added[0], title_en: was?.title }) }), "");
    }
    if (told.action === "harvest_remove" && !result.failed) stripMessage(t("own_removed", { title: was?.title || "" }), "");
    if (ownQueue.length && !ownCard) ownNext();
  }
  // Details: the card's values of a dataset you added, changed later.
  async function openOwnDetails(id) {
    const row = rowOf(id); if (!row) return;
    openSheet("ownDetails", { id, said: "" });
    if (!details[id] || details[id].language !== lang) await loadDetail(id);
    if (sheet?.name === "ownDetails") renderSheet();
  }
  function renderOwnDetails() {
    const row = rowOf(sheet.id), d = details[sheet.id];
    if (!row) return closeSheet();
    const head = `${closeButton()}<h2 id="sheet-title">${esc(t("own_details_title", { title: title(row) }))}</h2>`;
    if (!d) { $("sheetbody").innerHTML = head + `<p class="soft">${esc(t("loading"))}</p>`; return; }
    // The other language: the page speaks English or Dutch, and the card names the other one.
    const other = lang === "en" ? "nl" : "en";
    const p = profileOf(row.id), offered = p && !p.failed ? [...(p.colour_columns || []), ...(p.number_columns || [])] : [];
    const licences = ["CC0 1.0", "CC BY 4.0", "CC BY-SA 4.0", "ODbL", "All rights reserved", "Unknown"];
    const typedLicence = d.licence && !licences.includes(d.licence);
    const field = (name, label, value, area) => `<label class="field"><span>${esc(label)}</span>${area ? `<textarea rows="3" data-detail="${name}">${esc(value || "")}</textarea>` : `<input type="text" data-detail="${name}" value="${esc(value || "")}">`}</label>`;
    $("sheetbody").innerHTML = head + field("title_" + lang, t("own_title"), d["title_" + lang]) + field("title_" + other, t("own_title_other"), d["title_" + other])
      + field("description_" + lang, t("own_description"), d["description_" + lang], true) + field("description_" + other, t("own_description_other"), d["description_" + other], true)
      + (offered.length ? `<label class="field"><span>${esc(t("own_colour_by"))}</span><select data-detail="colour_by"><option value="" ${!d.colour_by ? "selected" : ""}>${esc(p.guess ? `${p.guess.replace(/_/g, " ")} (${t("own_guessed")})` : t("own_colour_one"))}</option>${offered.map(name => `<option value="${esc(name)}" ${name === d.colour_by ? "selected" : ""}>${esc(name.replace(/_/g, " "))}</option>`).join("")}</select></label>` : "")
      + field("owner", t("own_owner"), d.owner)
      + `<label class="field"><span>${esc(t("own_licence"))}</span><select data-detail="licence_pick" data-own-redraw-details><option value="" ${!d.licence ? "selected" : ""}>–</option>${licences.map(one => `<option value="${esc(one)}" ${d.licence === one ? "selected" : ""}>${esc(one)}</option>`).join("")}<option value="other" ${typedLicence ? "selected" : ""}>${esc(t("own_licence_other"))}</option></select></label>
         <label class="field" id="detail-licence-other" ${typedLicence ? "" : "hidden"}><span class="soft">${esc(t("own_licence_typed"))}</span><input type="text" data-detail="licence_other" value="${esc(typedLicence ? d.licence : "")}"></label>`
      + `<label class="field"><span>${esc(t("own_group"))}</span><input type="text" data-detail="group" list="own-group-list" value="${esc(d.group || "")}"><datalist id="own-group-list">${groupsShown().map(one => `<option value="${esc(one.id)}">${esc(groupWord(one.id))}</option>`).join("")}</datalist></label>`
      + `<div class="field"><span>${esc(t("own_public"))}</span><label class="radio inline"><input type="radio" name="detail-public" value="no" data-detail="public" ${d.public ? "" : "checked"}><span>${esc(t("own_no"))}</span></label><label class="radio inline"><input type="radio" name="detail-public" value="yes" data-detail="public" ${d.public ? "checked" : ""}><span>${esc(t("own_yes"))}</span></label></div>
         <p class="small soft">${esc(t("own_public_about"))}</p>
         <p class="small" id="details-said" aria-live="polite">${esc(sheet.said || "")}</p>
         <div class="acts"><button type="button" class="main" data-do="own-details-save" id="details-save">${esc(t("own_save"))}</button><button type="button" data-do="sheet-close">${esc(t("close"))}</button></div>`;
  }
  async function ownDetailsSave() {
    const id = sheet.id, values = {};
    for (const el of $("sheetbody").querySelectorAll("[data-detail]")) {
      if (el.type === "radio") { if (el.checked) values.public = el.value === "yes"; continue; }
      values[el.dataset.detail] = el.value;
    }
    values.licence = values.licence_pick === "other" ? values.licence_other : values.licence_pick;
    delete values.licence_pick; delete values.licence_other;
    try {
      const told = await send("/own/details", { id, values });
      sheet.said = told.changed.length ? t("own_details_saved", { columns: told.changed.join(", ") }) : t("own_details_nothing");
      if (told.changed.length) { lastStamp = null; await reload(false); }
    } catch (error) { sheet.said = error.message; }
    if (sheet?.name === "ownDetails") renderSheet();
  }
  // Remove: asked once, then "harvest remove <id>".
  function renderOwnRemove() {
    const row = rowOf(sheet.id); if (!row) return closeSheet();
    $("sheetbody").innerHTML = `${closeButton()}<h2 id="sheet-title">${esc(t("own_remove"))}</h2><p id="own-remove-q">${esc(t("own_remove_q", { title: title(row) }))}</p><p class="small badtext" id="remove-err"></p>
      <div class="acts"><button type="button" class="main" data-do="own-remove-yes" id="own-remove-yes">${esc(t("own_remove"))}</button><button type="button" data-do="sheet-close">${esc(t("cancel"))}</button></div>`;
  }
  async function ownRemove() {
    const row = rowOf(sheet.id); if (!row) return;
    ownSaving = { kind: "remove", title: title(row) };
    try { await startAction("/own/remove", { id: row.id }); }
    catch (error) { ownSaving = null; $("remove-err").textContent = error.message; return; }
    closeSheet();
  }
  // The datasets of your own that have no owner or licence yet (said again on Export).
  const ownWithoutTerms = list => (list || rows).filter(row => row.added && row.terms_missing?.length);
  function ownTermsNote(list) {
    const missing = ownWithoutTerms(list);
    return missing.length ? `<p class="notice warn" id="own-terms-warn">${esc(t("own_terms_warn", { count: fmt(missing.length), titles: missing.map(row => title(row)).join(", ") }))}</p>` : "";
  }
  // Dropping files: anywhere on the page, while the Data tab is open (the app only).
  if (!FILES) {
    const veil = document.createElement("div");
    veil.id = "dropveil"; veil.hidden = true;
    veil.innerHTML = `<div class="card"><b id="dropword"></b></div>`;
    document.body.append(veil);
    let depth = 0;
    const hasFiles = event => [...(event.dataTransfer?.types || [])].includes("Files");
    const canDrop = () => !!state?.collection && CAN.change;
    window.addEventListener("dragenter", event => {
      if (!hasFiles(event) || !canDrop()) return;
      event.preventDefault(); depth += 1;
      const word = mode === "data" ? "own_drop" : "own_drop_analysis";
      $("dropword").textContent = t(word);
      veil.classList.toggle("refuse", mode !== "data"); veil.hidden = false;
    });
    window.addEventListener("dragover", event => {
      if (!hasFiles(event) || !canDrop()) return;
      event.preventDefault(); event.dataTransfer.dropEffect = mode === "data" ? "copy" : "none";
    });
    window.addEventListener("dragleave", event => { if (!hasFiles(event)) return; depth = Math.max(0, depth - 1); if (!depth) veil.hidden = true; });
    window.addEventListener("drop", event => {
      if (!hasFiles(event)) return;
      event.preventDefault(); depth = 0; veil.hidden = true;
      if (!canDrop() || mode !== "data") return;     // on the Analysis tab the overlay only says where to go
      ownBring([...event.dataTransfer.files]);
    });
  }

  // ------------------------------------------------- the app on your computer
  // What a published page says about using naturebase on your own data:
  // install it, start it, and from then on open it. The page does not
  // reach the app; "Open my naturebase" is an ordinary link to the address
  // where the app's own page is while it runs. The install command comes
  // from the website's maker ([site] install in publish.toml).
  const code = text => `<pre class="cmd"><code>${esc(text)}</code></pre>`;
  // The steps themselves: also shown under Settings, "How you're using naturebase".
  function setupSteps() {
    const install = state?.install || "";
    return `<p>${esc(t("setup_text"))}</p><p class="soft">${esc(t("setup_private"))}</p>
      <ol class="steps"><li>${esc(t("setup_step_install"))}${install ? code(install) : `<br><span class="soft">${esc(t("setup_install_ask"))}</span>`}</li>
        <li>${esc(t("setup_step_start"))}${code("naturebase site")}<span class="soft small">${esc(t("setup_not_found"))}</span></li>
        <li>${esc(t("setup_step_open"))}<br><a class="button main" id="open-app" href="${APP_ADDRESS}" target="_blank" rel="noopener">${esc(t("setup_open"))}</a><br><span class="soft small">${esc(t("setup_open_hint"))}</span></li></ol>`;
  }
  function openSetup() {
    $("sheetbody").innerHTML = `<h2 id="sheet-title">${esc(t("setup_title"))}</h2>${setupSteps()}
      <div class="acts"><button type="button" data-do="share-cancel">${esc(t("close"))}</button></div>`;
    sheet = { name: "static" }; $("sheetbody").className = "card"; $("sheet").hidden = false;
    $("sheetbody").querySelector("[data-do=share-cancel]").focus();
  }
  // "How this fits your work": what is true of the app today, for someone
  // deciding whether they could use it. "Open source" is only said when
  // the website's maker switched it on ([site] open_source in publish.toml).
  function openFit() {
    const points = ["fit_gpkg", "fit_postgis", "fit_own", "fit_card", ...(state?.open_source ? ["fit_open_source"] : [])];
    $("sheetbody").innerHTML = `<h2 id="sheet-title">${esc(t("fit_title"))}</h2><p>${esc(t("fit_text"))}</p>
      <ul class="fits">${points.map(key => `<li>${esc(t(key))}</li>`).join("")}</ul>
      <div class="acts"><button type="button" class="main" data-do="share-cancel">${esc(t("close"))}</button></div>`;
    sheet = { name: "static" }; $("sheetbody").className = "card"; $("sheet").hidden = false;
    $("sheetbody").querySelector("[data-do=share-cancel]").focus();
  }

  // ------------------------------------------------------- the Settings card
  // The gear (0.15.0): one card for every setting, on the website and in
  // the app. A setting changes things either for you (remembered in this
  // browser: a visitor may change these) or for the collection (saved in
  // its folder, seen by everyone, also when published: only in the app).
  //
  //   For you                 the street map (the collection's choice, or
  //                           one of your own), light or dark, the language;
  //                           the last two are also the top bar's buttons
  //   For this collection     the four panels that change the collection:
  //                           Study area, Accounts, Map look, General (app)
  //   How you're using        the public showcase, or your own private copy:
  //   naturebase              how to get one, where its data lives
  //
  // The three ways in to the last part (the gear, the two links at the
  // bottom of the website's Data panel, the Guide's start page in the app)
  // lead to the same content: setupSteps, storageText.
  async function openGear(part) {
    openSheet("gear", { part: part || "", told: null });
    if (part) { const box = $(part === "use" ? "gear-use" : "gear-you"); if (box) box.scrollIntoView({ block: "start" }); }
    // In the app: which storage this collection uses now (the same facts General shows).
    if (!FILES && state?.collection) {
      try { sheet.told = await site("/settings"); } catch (error) { sheet.problem = error.message; }
      if (sheet?.name === "gear") { const top = $("sheetbody").scrollTop; renderSheet(); $("sheetbody").scrollTop = top; }
    }
  }
  const choice = (name, value, checked, label, about = "", extra = "") => `<label class="radio"><input type="radio" name="${name}" value="${esc(value)}" ${checked ? "checked" : ""} ${extra}><span><b>${esc(label)}</b>${about ? `<small>${esc(about)}</small>` : ""}</span></label>`;
  // Where the data lives: one GeoPackage file, or PostGIS.
  const storageText = () => `<h4>${esc(t("use_storage_title"))}</h4><ul class="fits"><li><b>${esc(t("use_gpkg"))}</b> ${esc(t("use_gpkg_about"))}</li><li><b>${esc(t("use_postgis"))}</b> ${esc(t("use_postgis_about"))}</li></ul>`;
  function renderGear() {
    const mine = myStreet(), collectionKind = look?.street_map?.kind || "grey";
    const own = state?.own_basemap || collectionKind === "own";
    const collectionWord = own ? t("gear_street_own") : t("look_" + collectionKind);
    const you = `<section class="setbox" id="gear-you"><h3 style="margin-top:0">${esc(t("gear_for_you"))}</h3><p class="soft small">${esc(t("gear_for_you_about"))}</p>
      <h4>${esc(t("gear_street"))}</h4><div id="gear-street">
        ${choice("my-street", "same", mine === "same", t("gear_street_same"), t("gear_street_same_about", { kind: lower(collectionWord) }), "data-my-street=\"same\"")}
        ${STREETS.map(kind => choice("my-street", kind, mine === kind, t("look_" + kind), t("look_" + kind + "_about"), `data-my-street="${kind}"`)).join("")}</div>
      <h4>${esc(t("gear_theme"))}</h4><div id="gear-theme">${["light", "dark"].map(name => choice("my-theme", name, theme() === name, t("gear_theme_" + name), "", `data-my-theme="${name}"`)).join("")}</div>
      <h4>${esc(t("gear_language"))}</h4><div id="gear-language">${LANGUAGES.map(([code, name]) => choice("my-language", code, lang === code, name, "", `data-my-language="${code}" lang="${code}"`)).join("")}</div>
      ${CAN.change ? `<p class="soft small" id="gear-language-hint">${esc(t("gear_language_hint"))}</p>` : ""}</section>`;
    const entry = (action, label, about) => `<button type="button" class="gearline" data-do="${action}"><b>${esc(label)}</b><small>${esc(about)}</small>${ICON.right}</button>`;
    const collection = !CAN.change ? "" : `<section class="setbox" id="gear-collection"><h3 style="margin-top:0">${esc(t("gear_for_collection"))}</h3><p class="soft small">${esc(t("gear_for_collection_about"))}</p>
      ${entry("open-area", t("menu_area"), t("gear_area_about"))}${entry("open-accounts", t("accounts"), t("gear_accounts_about"))}
      ${entry("open-look", t("menu_look"), t("gear_look_about"))}${entry("open-settings", t("menu_settings"), t("gear_general_about"))}</section>`;
    let use;
    if (FILES) use = `<h4>${esc(t("use_showcase"))}</h4><p>${esc(t("use_showcase_about"))}</p>
      <h4>${esc(t("use_own_copy"))}</h4>${setupSteps()}${storageText()}
      <p><button type="button" class="linklike" data-do="open-fit">${esc(t("fit_button"))}</button></p>`;
    else {
      const storage = sheet.told?.storage;
      const now = !storage ? `<p class="soft">${esc(sheet.problem || t("loading"))}</p>`
        : `<dl class="facts" id="gear-storage"><dt>${esc(t("use_storage_now"))}</dt><dd><b>${esc(ts("storage_" + storage.kind))}</b></dd>
            ${storage.kind === "postgis" ? `<dt>${esc(ts("settings_storage_where"))}</dt><dd><code>${esc(String(storage.where).replace(/^PostGIS[:,]?\s*/i, ""))}</code></dd>` : `<dt>${esc(ts("settings_storage_file"))}</dt><dd><code>${esc(storage.gpkg_path)}</code></dd>`}</dl>
          <p class="soft small">${esc(t("use_switch", { kind: ts("storage_" + storage.other) }))}</p>${code("naturebase storage copy --to " + storage.other)}`;
      use = `<h4>${esc(t("use_own_copy_here"))}</h4><p>${esc(t("use_own_copy_here_about"))}</p>${now}${storageText()}`;
    }
    $("sheetbody").innerHTML = `${closeButton()}<h2 id="sheet-title">${esc(t("gear"))}</h2>${you}${collection}
      <section class="setbox" id="gear-use"><h3 style="margin-top:0">${esc(t("gear_use"))}</h3>${use}</section>`;
  }
  function chooseStreet(kind) {
    if (kind === "same") { try { localStorage.removeItem("nb-street-map"); } catch (e) { /* no storage */ } }
    else remember("nb-street-map", kind);
    setBase();
  }

  // The map's look: the two choices that are still a choice (style.toml).
  async function saveLook(change) {
    const wanted = { street_map: { kind: look.street_map.kind }, protection: { labels: look.protection.labels } };
    if (change.kind) wanted.street_map.kind = change.kind;
    if (change.labels !== undefined) wanted.protection.labels = change.labels;
    try {
      const told = await send("/style", { style: wanted });
      state.style = told.style; lastStamp = told.stamp;
      const before = look.street_map.kind;
      look = JSON.parse(JSON.stringify(told.style));
      if (look.street_map.kind !== before) setBase(); else repaint();
      sheet.said = t("look_saved", { file: told.file });
    } catch (error) { sheet.said = error.message; }
    renderSheet();
  }
  function renderLook() {
    const own = state.own_basemap, kind = look.street_map.kind;
    const pick = name => `<label class="radio"><input type="radio" name="street" value="${name}" data-look-kind="${name}" ${kind === name ? "checked" : ""} ${own ? "disabled" : ""}><span><b>${esc(t("look_" + name))}</b><small>${esc(t("look_" + name + "_about"))}</small></span></label>`;
    $("sheetbody").innerHTML = `${closeButton()}<h2 id="sheet-title">${esc(t("menu_look"))}</h2><p class="soft">${esc(t("look_intro"))}</p>
      <h3>${esc(t("look_street"))}</h3>${["grey", "pdok", "aerial"].map(pick).join("")}
      ${own ? `<p class="notice">${esc(t("look_own"))}</p>` : ""}
      <h3>${esc(t("look_protection"))}</h3>
      <label class="radio"><input type="checkbox" data-look-labels ${look.protection.labels ? "checked" : ""}><span><b>${esc(t("look_labels"))}</b><small>${esc(t("look_labels_about"))}</small></span></label>
      <p class="small soft" id="look-said" aria-live="polite">${esc(sheet.said || "")}</p>`;
  }

  // Publish: the public part of the collection as a website folder.
  async function openPublish() {
    openSheet("publish", { told: null, folder: remembered("nb-publish-folder", "") });
    try { sheet.told = await ask("/publish"); } catch (error) { sheet.told = { listed: [], problem: error.message, file: "publish.toml" }; }
    if (sheet?.name === "publish") renderSheet();
  }
  function renderPublish() {
    const told = sheet.told;
    $("sheetbody").innerHTML = `${closeButton()}<h2 id="sheet-title">${esc(t("menu_publish"))}</h2><p class="soft">${esc(t("publish_intro"))}</p>${told && !told.problem ? ownTermsNote(rows.filter(row => told.listed.some(one => one.id === row.id))) : ""}
      ${!told ? `<p class="soft">${esc(t("loading"))}</p>` : told.problem ? `<p class="notice warn" id="publish-problem">${esc(told.problem)}</p>`
        : `<h3>${esc(t("publish_list", { file: told.file }))}</h3><ul id="publish-list">${told.listed.map(one => `<li>${esc(one.title)}</li>`).join("")}</ul>
           <h3><label for="publish-folder">${esc(t("publish_folder"))}</label></h3><input type="text" id="publish-folder" autocomplete="off" value="${esc(sheet.folder || "")}" placeholder="${esc(t("publish_folder_hint"))}">
           <p class="small soft">${esc(t("publish_upgrades"))}</p><p class="small soft">${esc(t("publish_note"))}</p><p class="small badtext" id="publish-err"></p>
           <div class="acts"><button type="button" class="main" data-do="publish-now">${esc(t("publish_do"))}</button></div>`}`;
  }

  // What an analysis can't tell, and the rule it follows.
  function renderLimits() {
    const d = details[ana] || {};
    $("sheetbody").innerHTML = `${closeButton()}<h2 id="sheet-title">${esc(t("an_cant_tell"))}</h2>
      <ul id="an-limits">${(d.limits || []).map(line => `<li>${esc(line)}</li>`).join("")}</ul>
      <h3>${esc(t("an_h_choices"))}</h3><ul id="an-rule">${(d.rule || []).map(line => `<li>${esc(line)}</li>`).join("")}</ul>
      ${d.about ? `<p class="soft">${esc(d.about)}</p>` : ""}`;
  }

  // Settings: where the collection is kept, its keys, its language.
  async function openSettings() {
    openSheet("settings", { told: null, home: null });
    try { sheet.told = await site("/settings"); sheet.home = state.collection ? await site("/home") : null; } catch (error) { sheet.problem = error.message; }
    if (sheet?.name === "settings") renderSheet();
  }
  function renderSettings() {
    const told = sheet.told;
    if (!told) { $("sheetbody").innerHTML = `${closeButton()}<h2 id="sheet-title">${esc(t("menu_settings"))}</h2><p class="${sheet.problem ? "badtext" : "soft"}">${esc(sheet.problem || t("loading"))}</p>`; return; }
    const actions = sheet.home ? sheet.home.parts.flatMap(one => one.actions) : [];
    const button = (id, className = "") => { const action = actions.find(one => one.id === id); return action ? `<button type="button" class="${className}" data-run="${esc(id)}" title="${esc(action.command)}">${esc(action.label)}</button>` : ""; };
    let html = `${closeButton()}<h2 id="sheet-title">${esc(t("menu_settings"))}</h2><p class="soft">${esc(ts("settings_about"))}</p><p class="notice warn" id="settings-problem" ${sheet.problem ? "" : "hidden"}>${esc(sheet.problem || "")}</p>`;
    if (told.collection) {
      const storage = told.storage, otherKind = storage.other;
      html += `<div class="setbox" id="settings-collection"><h3 style="margin-top:0">${esc(ts("settings_collection"))}</h3>
          <dl class="facts"><dt>${esc(ts("glance_collection"))}</dt><dd>${esc(told.collection.name)}</dd><dt>${esc(ts("collection_folder"))}</dt><dd><code>${esc(told.collection.folder)}</code></dd></dl></div>
        <div class="setbox" id="settings-storage"><h3 style="margin-top:0">${esc(ts("settings_storage"))}</h3><p class="soft">${esc(ts("settings_storage_about"))}</p>
          <dl class="facts"><dt>${esc(ts("settings_storage_kind"))}</dt><dd><b>${esc(ts("storage_" + storage.kind))}</b> <span class="flag ${storage.ready ? "" : "warn"}">${esc(storage.ready ? ts("storage_ready") : ts("storage_not_ready"))}</span></dd>
            ${storage.kind === "postgis" ? `<dt>${esc(ts("settings_storage_where"))}</dt><dd><code>${esc(String(storage.where).replace(/^PostGIS[:,]?\s*/i, ""))}</code></dd>` : ""}
            ${storage.problem ? `<dt></dt><dd class="badtext">${esc(storage.problem)}</dd>` : ""}
            <dt>${esc(ts("settings_storage_file"))}</dt><dd><code>${esc(storage.gpkg_path)}</code> ${storage.gpkg_exists ? "" : `<span class="soft">(${esc(ts("not_made_yet"))})</span>`}</dd></dl>
          <p class="soft small">${esc(ts("settings_copy_about", { kind: ts("storage_" + otherKind) }))}</p>
          <div class="acts">${button("storage_copy_" + otherKind)}<button type="button" data-setting="storage_type" data-value="${esc(otherKind)}">${esc(ts("settings_use_other", { kind: ts("storage_" + otherKind) }))}</button>${button("upgrade")}</div></div>
        ${told.database.needed ? `<div class="setbox" id="settings-database"><h3 style="margin-top:0">${esc(ts("settings_database"))}</h3><p class="soft">${esc(ts("settings_database_about"))}</p>
          <dl class="facts"><dt>${esc(ts("settings_database_state"))}</dt><dd><span class="flag ${told.database.running ? "" : "warn"}">${esc(told.database.running ? ts("database_running") : ts("database_not_running"))}</span></dd>
            <dt>${esc(ts("settings_database_tool"))}</dt><dd>${told.database.tool ? esc(told.database.tool) : esc(ts("no_container_tool"))}</dd></dl>
          <div class="acts">${button("database_start")}${button("database_stop")}</div></div>` : ""}
        <div class="setbox" id="settings-keys"><h3 style="margin-top:0">${esc(ts("settings_keys"))}</h3><p class="soft">${esc(ts("settings_keys_about", { file: told.keys_file }))}</p>
          ${told.keys.map(key => `<div class="key" data-key="${esc(key.name)}"><b>${esc(key.label)}</b> <span class="flag ${key.set ? "" : "warn"}">${esc(key.set ? ts("key_set") : ts("key_not_set"))}</span> <code>${esc(key.shown)}</code>
            <p class="soft small" style="margin:2px 0 4px">${esc(key.about)} ${linked(key.where)}</p>
            <div class="pair"><input type="${key.secret ? "password" : "text"}" id="set-key-${esc(key.name)}" placeholder="${esc(ts("key_new_value"))}" autocomplete="off" aria-label="${esc(key.label)}"><button type="button" data-set-key="${esc(key.name)}">${esc(ts("save"))}</button></div></div>`).join("")}</div>
        <div class="setbox" id="settings-language"><h3 style="margin-top:0">${esc(ts("settings_language"))}</h3><p class="soft">${esc(ts("settings_language_about"))}</p><p class="soft small" id="settings-language-hint">${esc(t("general_language_hint"))}</p>
          <select id="collection-language" style="width:auto">${told.languages.map(code => `<option value="${code}"${code === told.collection.language ? " selected" : ""}>${code === "nl" ? "Nederlands" : "English"}</option>`).join("")}</select></div>`;
    }
    const app = told.app_settings;
    html += `<div class="setbox" id="settings-app"><h3 style="margin-top:0">${esc(ts("settings_app"))}</h3><p class="soft">${esc(ts("settings_app_about"))}</p>
      <dl class="facts"><dt>${esc(ts("settings_app_folder"))}</dt><dd><code>${esc(app.folder)}</code></dd><dt>${esc(ts("settings_app_in_use"))}</dt><dd><code>${esc(app.in_use)}</code></dd></dl>
      ${app.can_move ? `<p class="notice">${esc(ts("settings_app_old", { file: app.old }))}</p><button type="button" data-setting="move_app_settings">${esc(ts("settings_app_move"))}</button>` : ""}
      <p class="soft small" id="app-version">naturebase ${esc(siteConfig?.app_version || "")}</p></div>`;
    $("sheetbody").innerHTML = html;
  }
  async function changeSetting2(name, body) {
    sheet.problem = "";
    try { await site("/settings/" + name, body); sheet.told = await site("/settings"); await reload(false); }
    catch (error) { sheet.problem = error.message; }
    if (sheet?.name === "settings") renderSheet();
  }

  // Open another collection, or start a new one (the first-run setup).
  async function openCollection() {
    openSheet("collection", { setup: null });
    try { sheet.setup = await site("/setup"); } catch (error) { sheet.problem = error.message; }
    if (sheet?.name === "collection") renderSheet();
  }
  function renderCollection() {
    const setup = sheet.setup, has = !!state?.collection;
    if (!setup) { $("sheetbody").innerHTML = `${has ? closeButton() : ""}<h2 id="sheet-title">${esc(ts("setup_title"))}</h2><p class="${sheet.problem ? "badtext" : "soft"}">${esc(sheet.problem || t("loading"))}</p>`; return; }
    const storageChoice = prefix => ["gpkg", "postgis"].map(kind => `<label class="radio" style="padding:4px 2px"><input type="radio" name="${prefix}-storage" value="${kind}" ${kind === "gpkg" ? "checked" : ""}><span>${esc(ts("storage_" + kind))}<small>${esc(ts("setup_storage_" + kind))}</small></span></label>`).join("");
    $("sheetbody").innerHTML = `${has ? closeButton() : ""}<h2 id="sheet-title">${esc(has ? t("menu_collection") : ts("setup_title"))}</h2><p class="soft">${esc(ts("setup_about"))}</p>
      <p class="notice warn" id="setup-problem" ${sheet.problem ? "" : "hidden"}>${esc(sheet.problem || "")}</p>
      <div class="tiles" style="grid-template-columns:repeat(auto-fit,minmax(250px,1fr))">
        <form class="setbox" id="setup-open" style="margin:0"><h3 style="margin-top:0">${esc(ts("setup_open"))}</h3><p class="soft small">${esc(ts("setup_open_about"))}</p>
          <div class="formgrid"><label>${esc(ts("setup_folder"))}<input type="text" name="folder" required placeholder="${esc(setup.parent)}/…" autocomplete="off"></label></div>
          <button class="main" type="submit">${esc(ts("setup_open_do"))}</button>
          ${setup.recent.length ? `<p class="soft small" style="margin-top:12px">${esc(ts("setup_recent"))}</p><div class="acts" style="margin-top:4px">${setup.recent.map(one => `<button type="button" data-open-folder="${esc(one.folder)}" title="${esc(one.folder)}">${esc(one.name)}</button>`).join("")}</div>` : ""}</form>
        <form class="setbox" id="setup-example" style="margin:0"><h3 style="margin-top:0">${esc(ts("setup_example"))}</h3><p class="soft small">${esc(ts("setup_example_about"))}</p>
          <div class="formgrid"><label>${esc(ts("setup_name"))}<input type="text" name="name" required value="assen-example" autocomplete="off"></label>
            <label>${esc(ts("setup_parent"))}<input type="text" name="parent" value="${esc(setup.parent)}" autocomplete="off"></label></div>
          ${storageChoice("example")}<button class="main" type="submit" style="margin-top:8px">${esc(ts("setup_example_do"))}</button></form>
        <form class="setbox" id="setup-new" style="margin:0"><h3 style="margin-top:0">${esc(ts("setup_new"))}</h3><p class="soft small">${esc(ts("setup_new_about"))}</p>
          <div class="formgrid"><label>${esc(ts("setup_name"))}<input type="text" name="name" required value="my-collection" autocomplete="off"></label>
            <label>${esc(ts("setup_parent"))}<input type="text" name="parent" value="${esc(setup.parent)}" autocomplete="off"></label>
            <label>${esc(ts("setup_code"))}<input type="text" name="municipality_code" placeholder="GM0106" autocomplete="off"></label>
            <label>${esc(ts("setup_municipality"))}<input type="text" name="municipality_name" placeholder="Assen" autocomplete="off"></label></div>
          ${storageChoice("new")}<button class="main" type="submit" style="margin-top:8px">${esc(ts("setup_new_do"))}</button></form>
      </div>
      ${has ? `<div class="acts"><button type="button" data-do="close-collection">${esc(ts("settings_new_one"))}</button></div>` : `<p class="soft small" style="margin-top:14px">${esc(ts("setup_guide_hint"))} <button type="button" class="linklike" data-do="open-guide">${esc(t("help"))}</button></p>`}`;
  }
  async function useCollection(work) {
    sheet.problem = "";
    for (const button of $("sheetbody").querySelectorAll("button")) button.disabled = true;
    try { await work(); location.href = location.pathname; }
    catch (error) { sheet.problem = error.message; renderSheet(); }
  }

  // The Guide: how it works, the glossary, the handbook, every dataset's own README.
  async function openGuide(part) {
    openSheet("guide", { guide: null, part: part || "start", told: null });
    try { sheet.guide = await site("/guide"); if (!sheet.guide.parts.some(one => one.id === sheet.part)) sheet.part = sheet.guide.parts[0]?.id; sheet.told = await site("/guide/" + sheet.part); }
    catch (error) { sheet.problem = error.message; }
    if (sheet?.name === "guide") renderSheet();
  }
  async function showGuidePart(part, asked = {}) {
    sheet.part = part; sheet.told = null; renderSheet();
    const query = Object.entries(asked).map(([key, value]) => `${key}=${encodeURIComponent(value)}`).join("&");
    try { sheet.told = await site(`/guide/${part}` + (query ? "?" + query : "")); } catch (error) { sheet.problem = error.message; }
    if (sheet?.name === "guide") { renderSheet(); $("sheetbody").scrollTop = 0; }
  }
  function renderGuide() {
    const guide = sheet.guide, told = sheet.told;
    if (!guide) { $("sheetbody").innerHTML = `${closeButton()}<h2 id="sheet-title">${esc(t("help"))}</h2><p class="${sheet.problem ? "badtext" : "soft"}">${esc(sheet.problem || t("loading"))}</p>`; return; }
    let body = `<p class="soft">${esc(t("loading"))}</p>`;
    if (told) {
      body = `<h1>${esc(told.title)}</h1><p class="soft">${esc(told.about)}</p>`;
      if (told.note) body += `<p class="notice">${esc(told.note)}</p>`;
      if (told.file) body += `<p class="soft small">${esc(ts("guide_file"))} <code>${esc(told.file)}</code></p>`;
      if (told.rounds) body += `<div class="acts" id="guide-rounds" style="margin:8px 0">${told.rounds.map(row => `<button type="button" data-round="${row.round}" aria-pressed="${row.round === told.round}" title="${esc(row.title)}">${esc(ts("round", { number: row.round }))}</button>`).join("")}</div>` +
        (told.round ? "" : `<ul>${told.rounds.map(row => `<li><button type="button" class="linklike" data-round="${row.round}">${esc(row.title)}</button></li>`).join("")}</ul>`);
      if (told.terms) body += `<input type="search" id="glossary-search" placeholder="${esc(ts("glossary_search"))}" style="max-width:320px">
        <dl class="glossary" id="glossary">${told.terms.map(term => `<div data-text="${esc((term.word + " " + term.also.join(" ") + " " + term.meaning).toLowerCase())}"><dt id="term-${esc(term.id)}">${esc(term.word)}</dt><dd>${esc(term.meaning)}</dd></div>`).join("")}</dl>`;
      if (told.groups) body += told.groups.map(group => `<h2>${esc(group.group)}</h2>` + group.datasets.map(dataset => `
        <details class="fold" data-dataset="${esc(dataset.id)}"><summary><b>${esc(dataset.title)}</b><span class="about">${esc(dataset.description)}</span>
          <span class="state">${esc([dataset.owner, dataset.licence, dataset.update_frequency, dataset.active ? "" : ts("switched_off")].filter(Boolean).join(" · "))}</span></summary>
          <p class="soft small"><code>${esc(dataset.id)}</code> · ${esc(dataset.access_type)} · <button type="button" class="linklike" data-found="${esc(dataset.id)}">${esc(ts("open_in_data"))}</button></p>
          ${dataset.readme ? `<div class="readme">${dataset.readme}</div>` : `<p class="soft">${esc(ts("no_readme_yet"))}</p>`}</details>`).join("")).join("");
      // told.html is made on the server from Markdown and cleaned there
      // (core/markdown_text.py): only harmless tags are left in it.
      if (told.html) body += `<div class="made">${told.html}</div>`;
      // The start page leads to "How you're using naturebase" in Settings (0.15.0).
      if (sheet.part === "start") body += `<p class="notice" id="guide-use"><button type="button" class="linklike" data-do="open-gear-use">${esc(t("guide_use_link"))}</button> ${esc(t("guide_use_about"))}</p>`;
    }
    $("sheetbody").innerHTML = `${closeButton()}<h2 id="sheet-title">${esc(t("help"))}</h2>
      <div class="guide"><nav id="guide-parts">${guide.parts.map(one => `<button type="button" data-guide-part="${esc(one.id)}" aria-pressed="${one.id === sheet.part}"><b>${esc(one.title)}</b><small>${esc(one.about)}</small></button>`).join("")}</nav>
        <article class="prose" id="guide-body" data-part="${told ? esc(sheet.part) : ""}">${body}</article></div>`;
  }

  // ----------------------------------------------------- actions, the strip
  function stripMessage(text, kind) {
    $("strip").hidden = false; $("strip").className = "card " + (kind || "");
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
      $("strip").hidden = false; $("strip").className = "card " + ("");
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
        $("strip").className = "card " + (failed ? "busy" : "");
        if (told.action === "area_set" && !failed) { panel = null; draft = null; preview = null; drawDraft(); }
        // An analysis was run: the card opens on what changed since the run before.
        jobJustRan = ["habitat", "core-areas", "connections"].includes(told.action) && !failed;
        await reload(told.action === "area_set");
        if (told.action === "check" && !failed) $("stripmsg").textContent = summary(told);
        jobActive = false;
        if (told.action === "harvest_add" || told.action === "harvest_remove") {
          if (told.action === "harvest_remove" && !failed && (told.result?.removed || []).includes(sel)) sel = null;
          await ownAfter(told);
          if (failed) { $("stripmsg").textContent = summary(told); $("strip").className = "card busy"; }
        }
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
    if (told.action === "publish") return result.failed ? t("failed") : t("published_done", { folder: result.folder || "", count: fmt((result.datasets || []).length) });
    if (["habitat", "core-areas", "connections"].includes(told.action)) return result.failed ? t("failed") : result.said || t("done");
    if (told.action === "harvest_add") return result.failed ? (jobLines.filter(line => line.trim() && !line.startsWith("@@")).slice(-1)[0] || t("failed")) : t("own_added", { title: ownSaving?.title || (result.added || []).join(", ") });
    if (told.action === "harvest_remove") return result.failed ? (jobLines.filter(line => line.trim() && !line.startsWith("@@")).slice(-1)[0] || t("failed")) : t("own_removed", { title: ownSaving?.title || (result.removed || []).join(", ") });
    if (told.action === "fetch_new") {
      const done = (result.done || []).length + (result.skipped || []).length, failedList = result.failed || [];
      if (result.stopped) return t("stopped_summary", { done: fmt(done), left: fmt((result.not_done || []).length) });
      if (!done && !failedList.length) return t("fetch_new_none");
      return failedList.length ? t("update_failed", { done: fmt(done), failed: fmt(failedList.length), ids: failedList.join(", ") }) : t("fetch_new_done", { done: fmt(done) });
    }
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
    $("strip").hidden = false; $("strip").className = "card " + ("busy");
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
      olderResult(id, details[id]);
      // A remembered profile that is no longer in the file: the server answered for another one.
      if (details[id].analysis && !FILES && details[id].profile !== profile) setProfile(details[id].profile);
    }
    catch (error) { details[id] = { columns: [], rows: [], history: [], files: [], audit: null, audit_problem: error.message }; }
    if (id === subject()) { renderLeft(); renderHero(); document.body.dataset.card = id; }
    if (sheet?.name === "about" && sheet.id === id) renderSheet();
    const row = rowOf(id);
    if (row && row.kind === "view" && mapReady) { removeDataset(id); drawDatasets(); }
  }
  // An analysis card published before 0.15.0 has its result as sums per
  // class (run.summary) and no list of classes. The look (state.styles)
  // names the classes, their colours and their words, so the result is
  // still shown; nothing the data does not have is made up.
  function olderResult(id, d) {
    const run = d?.run, style = styleOf(id), sums = run?.summary?.hectares;
    if (dataSince("0.15.0") || !d?.analysis || !run || run.classes || !style || !sums) return;
    const counts = run.summary.patches || {};
    run.classes = style.groups.filter(group => group.id in sums).map(group => ({ id: group.id, name: groupWordOf(style, group.id), colour: tokenOf(style, group.id), amount: sums[group.id] || 0, unit: "ha", count: counts[group.id] || 0 }));
    run.total = { amount: Object.values(sums).reduce((sum, one) => sum + (Number(one) || 0), 0), unit: "ha", count: run.summary.patches_total ?? Object.values(counts).reduce((sum, one) => sum + one, 0) };
  }
  // Which version of naturebase made the published data (published.json's
  // made_by, "naturebase 0.14.0"); in the app the data is always current.
  async function loadMadeBy() {
    if (!FILES || madeBy !== null) return;
    try { const told = await (await fetch(ANSWERS + "../published.json", { cache: "no-cache" })).json(); madeBy = (String(told.made_by || "").match(/\d+\.\d+(\.\d+)?/) || [""])[0]; }
    catch (error) { madeBy = ""; }
    document.body.dataset.madeBy = madeBy;
  }
  let started = false;
  async function reload(fit) {
    try {
      state = await ask("/state");
      if (state.collection) {
        const catalogue = await ask("/catalogue");
        rows = catalogue.rows; hasArea = catalogue.has_area;
        groupList = Array.isArray(catalogue.group_list) ? catalogue.group_list : null;
      }
    } catch (error) { stripMessage(error.message, "busy"); return; }
    await loadMadeBy();
    lastStamp = state.stamp; lastFinished = state.finished;
    if (!state.collection) return renderNoCollection();
    if (sel && !rowOf(sel)) sel = null;
    if (ana && !rowOf(ana)) ana = null;
    for (const id of [...shown]) if (!rowOf(id)) shown.delete(id);
    if (!started) {
      // The first view. A published page opens with the layers its maker
      // chose (first_on_map in publish.toml); the app with its largest dataset.
      started = true;
      const first = (state.first_on_map || []).filter(id => rowOf(id) && !rowOf(id).analysis);
      sel = first.length ? first[0] : firstChoice();
      for (const id of first) shown.add(id);
      if (sel) shown.add(sel);
    }
    ana = ana || (rows.find(row => row.analysis) || {}).id || null;
    syncProfile();
    if (mode === "analysis" && !ana) mode = "data";
    details = {}; profiles = {}; profileWait.clear(); rowsPage = null;
    const changedLook = JSON.stringify(look) !== JSON.stringify(state.style);
    if (!look || changedLook) look = JSON.parse(JSON.stringify(state.style));
    tiled.clear(); noTiles.clear();        // the data may have changed: its tile files are asked for again
    renderAll();
    loadAround();
    loadProfiles();
    if (!map) await startMap();
    else if (changedLook) setBase();
    else if (mapReady) { drawArea(fit); for (const [id] of [...drawn]) removeDataset(id); drawDatasets(); }
    await Promise.all([sel, mode === "analysis" ? ana : null].filter(Boolean).map(loadDetail));
    if (sheet?.name === "accounts") { accounts = await ask("/accounts"); renderSheet(); }
    if (!state.running) busyNote();
  }
  // No collection yet: the map stays empty and the setup opens as a card.
  function renderNoCollection() {
    renderBar();
    $("left").innerHTML = "";
    if (!FILES && sheet?.name !== "collection") openCollection();
  }
  function renderAll() {
    renderBar(); renderLeft(); renderHero();
    if (sheet) renderSheet();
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

  // The page's language: the globe's list, or Settings, For you.
  async function setLanguage(code) {
    if (!isLanguage(code) || code === lang) return;
    lang = code; try { localStorage.setItem("nb-lang", lang); } catch (e) { /* no storage */ } details = {};
    if (sheet?.name === "accounts") accounts = await ask("/accounts");
    if (sheet && ["settings", "guide", "collection", "publish"].includes(sheet.name)) closeSheet();
    hiddenColumns[ana] = undefined; rowsPage = null;
    renderAll(); if (mapReady) setBase();
    await Promise.all([sel, mode === "analysis" ? ana : null].filter(Boolean).map(loadDetail));
  }

  // ------------------------------------------- every screen size (0.17.0)
  // One page for every screen. Three things keep it in order:
  //
  //   the row along the top never wraps   When it does not fit on one
  //       line, its cards fold into ☰, one step at a time and always in
  //       the same order: 1 the four icons, 2 Export, 3 "N need
  //       attention", 4 search becomes a magnifier. The row is measured,
  //       not guessed from the window's width, so it works the same in
  //       every language, in the app and on the website.
  //   the cards sit under the row's real height   --top (where the left
  //       card and the hero begin) is the row's bottom as measured.
  //   a phone is the same page   860 px wide or less, or 500 px high or
  //       less: the row holds the name, Data | Analysis and ☰; the left
  //       card becomes a panel at the bottom (#panel) with three heights,
  //       and the view switch moves into its head. Table, Overview and an
  //       analysis's Settings then fill the screen under the row, with
  //       Back. The same buttons move; nothing is drawn twice.
  //
  // The cards that fold are moved into ☰ themselves, so they look and
  // work as they do in the row. viewer.css has the looks.
  const PHONE = window.matchMedia("(max-width: 860px), (max-height: 500px)");
  const isPhone = () => PHONE.matches;
  const FOLDS = 4;                              // the most steps the row folds
  let fold = 0, placed = "", searchOpen = false, measuring = false;
  // Where each card goes: in the row, or in ☰ (in ☰'s order).
  function placeItems() {
    const phone = isPhone(), key = phone ? "phone" : "fold" + fold;
    if (placed === key) return;
    placed = key;
    const top = $("top"), list = $("morelist"), brand = top.querySelector(".brandcard");
    const folded = { collection: phone, attmenu: phone || fold >= 3, expmenu: phone || fold >= 2, icons: phone || fold >= 1 };
    // The row, in its own order: brand (with the collection), views, the
    // space between, search, attention, Export, the icons, ☰.
    if (!folded.collection && $("collection").parentElement !== brand) brand.insertBefore($("collection"), $("tabs"));
    if (phone) { if ($("views").parentElement !== $("grab")) $("grab").append($("views")); }
    else if ($("views").parentElement !== top) brand.after($("views"));
    let after = $("searchmenu");
    for (const id of ["attmenu", "expmenu", "icons"]) if (!folded[id]) { if (after.nextElementSibling !== $(id)) after.after($(id)); after = $(id); }
    // ☰: the collection and search (a phone), attention, Export, the icons.
    for (const id of ["collection", "b-search", "attmenu", "expmenu", "icons"]) if (id === "b-search" || folded[id]) list.append($(id));
    $("b-search").hidden = !phone;
    $("moremenu").hidden = !(phone || fold >= 1);
    document.body.dataset.layout = phone ? "phone" : "wide";
    document.body.dataset.fold = phone ? "phone" : String(fold);
    moreDot();
  }
  // The dot on ☰: something needs attention, and that is folded in.
  function moreDot() {
    $("more-dot").hidden = !($("attmenu").parentElement === $("morelist") && !$("b-attention").hidden);
  }
  // Does the row fit on one line? The space between its two halves is
  // what is left; when unfolding a step it must leave some room to spare,
  // so the row does not fold and unfold over and over at one width.
  function barFits(spare) {
    const top = $("top"), edge = top.getBoundingClientRect().right;
    const shown = [...top.children].filter(el => el.getBoundingClientRect().width > 0);
    const last = shown[shown.length - 1], gap = top.querySelector(".grow").getBoundingClientRect().width;
    return !last || (last.getBoundingClientRect().right <= edge + 0.5 && gap >= spare);
  }
  function measureBar() {
    if (measuring) return;
    measuring = true;
    try {
      if (isPhone()) placeItems();
      else if (!searchOpen) {
        // Unfold as far as fits, one step at a time.
        const was = fold;
        let level = 0;
        for (; level < FOLDS; level++) { fold = level; placeItems(); if (barFits(level < was ? 24 : 0)) break; }
        fold = level; placeItems();
      }
      // The cards start under the row as it really is.
      const bottom = $("top").getBoundingClientRect().bottom;
      document.documentElement.style.setProperty("--top", Math.round(bottom + (isPhone() ? 8 : 16)) + "px");
      if (isPhone()) applyPanel(); else document.documentElement.style.removeProperty("--panel");
      moreDot();
      stackNotes();
    } finally { measuring = false; }
  }

  // Search, when it is only a magnifier (a medium screen) or in ☰ (a
  // phone): opened, it lies over the row. On a medium screen it grows to
  // the left over Map | Table | Overview (the name and Data | Analysis stay
  // in sight); on a phone it covers the whole row. ✕, Escape, a click
  // elsewhere or picking a result closes it, and the row comes back.
  function openSearch() {
    const box = $("searchmenu");
    if (!isPhone()) {
      const top = $("top").getBoundingClientRect(), from = $("views").getBoundingClientRect(), more = $("moremenu").getBoundingClientRect();
      box.style.left = Math.round(from.left - top.left) + "px";
      box.style.right = Math.round(top.right - more.left + 14) + "px";
    }
    searchOpen = true; box.classList.add("open");
    $("q").focus();
  }
  function closeSearch() {
    if (!searchOpen) return;
    const box = $("searchmenu");
    searchOpen = false; box.classList.remove("open"); box.style.left = ""; box.style.right = "";
    $("found").hidden = true; $("q").value = ""; places = [];
    measureBar();
  }

  // The panel (a phone): three heights. Small shows the handle, the view
  // switch and the heading line; half is half the screen (and leaves at
  // least 120 px of map, for a phone on its side); full reaches up to just
  // below the row. The height is kept in this browser.
  const PANEL_AT = ["small", "half", "full"];
  let panelAt = PANEL_AT.includes(remembered("nb-panel", "small")) ? remembered("nb-panel", "small") : "small";
  let dragged = null, justDragged = false;
  function panelHeights() {
    const high = window.innerHeight;
    const top = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--top")) || 80;
    const foot = parseFloat(getComputedStyle($("panel")).paddingBottom) || 0;
    const head = $("left").querySelector(".cardhead")?.offsetHeight || 52;
    const small = Math.round($("grab").offsetHeight + head + foot);
    const full = Math.max(small, Math.round(high - top));
    const half = Math.max(small, Math.min(Math.round(high / 2), Math.round(high - top - 120)));
    return { small, half, full };
  }
  function applyPanel(height) {
    if (!isPhone()) return;
    const px = height ?? panelHeights()[panelAt];
    document.documentElement.style.setProperty("--panel", px + "px");
    document.body.dataset.panel = panelAt;
    stackNotes();
  }
  function setPanel(at) {
    panelAt = at; remember("nb-panel", at);
    applyPanel();
  }
  // Opening a dataset or an analysis raises a small panel to half; never higher by itself.
  function raisePanel() { if (isPhone() && panelAt === "small") setPanel("half"); }
  // The handle: a tap steps small → half → full → small; a drag follows the
  // finger and settles at the nearest of the three heights.
  $("handle").addEventListener("pointerdown", event => {
    if (!isPhone()) return;
    dragged = { y: event.clientY, from: $("panel").getBoundingClientRect().height, moved: false };
    $("handle").setPointerCapture(event.pointerId);
  });
  $("handle").addEventListener("pointermove", event => {
    if (!dragged) return;
    const by = dragged.y - event.clientY;
    if (Math.abs(by) > 6) dragged.moved = true;
    if (!dragged.moved) return;
    const heights = panelHeights();
    $("panel").classList.add("dragging");
    applyPanel(Math.round(Math.max(heights.small, Math.min(heights.full, dragged.from + by))));
  });
  function dropPanel() {
    if (!dragged) return;
    const moved = dragged.moved; dragged = null;
    $("panel").classList.remove("dragging");
    if (!moved) return;
    justDragged = true;
    const now = $("panel").getBoundingClientRect().height, heights = panelHeights();
    setPanel(PANEL_AT.reduce((best, at) => (Math.abs(heights[at] - now) < Math.abs(heights[best] - now) ? at : best), "small"));
  }
  $("handle").addEventListener("pointerup", dropPanel);
  $("handle").addEventListener("pointercancel", dropPanel);
  function stepPanel() {
    if (justDragged) { justDragged = false; return; }
    setPanel(PANEL_AT[(PANEL_AT.indexOf(panelAt) + 1) % PANEL_AT.length]);
  }

  // What lies on the map at the bottom: on a phone just above the panel,
  // stacked so nothing lies over anything else. The credits sit on the
  // panel's edge on the right; the running action and the map's notes go
  // one line higher, from the left. A full panel hides the map: then its
  // credits and notes are hidden too (viewer.css), and a running action
  // sits at the bottom of the screen.
  function stackNotes() {
    const notes = [$("mapnote"), $("basenote"), $("strip")];
    if (!isPhone()) { for (const note of notes) note.style.bottom = ""; return; }
    const full = panelAt === "full" && !$("panel").classList.contains("dragging");
    let bottom = full ? 10 : (parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--panel")) || 0) + 26;
    for (const note of notes) {
      if (note.hidden) { note.style.bottom = ""; continue; }
      note.style.bottom = bottom + "px";
      bottom += note.getBoundingClientRect().height + 8;
    }
  }

  // Back: Table, Overview and an analysis's Settings are a step in the
  // browser's history, so the phone's own back (a swipe, the browser's
  // button) does what ← Back does: return to the map as it was, with the
  // same dataset open, the same map position and the same panel height.
  let leaving = false, popping = false;
  function viewHistory(was) {
    if (popping || was === view) return;
    if (was === "map" && view !== "map") history.pushState({ nbOver: true }, "");
    else if (was !== "map" && view === "map" && history.state?.nbOver) { leaving = true; history.back(); }
  }
  window.addEventListener("popstate", () => {
    if (leaving) { leaving = false; return; }
    if (view === "map") return;
    popping = true;
    try { setView("map"); renderLeft(); } finally { popping = false; }
  });
  // ← Back in the head of Table, Overview and Settings (seen on a phone).
  function addBack() {
    const head = $("hero").querySelector(".herohead");
    if (!head || head.querySelector("[data-do=back]")) return;
    head.insertAdjacentHTML("afterbegin", `<button type="button" class="back" data-do="back">${ICON.back}${esc(t("back"))}</button>`);
  }
  new MutationObserver(addBack).observe($("hero"), { childList: true });
  // A card in the middle of the screen fills a phone's screen: each gets a close button.
  new MutationObserver(() => {
    const body = $("sheetbody");
    if (!sheet || body.querySelector("[data-do=sheet-close]") || (sheet.name === "collection" && !state?.collection)) return;
    body.insertAdjacentHTML("afterbegin", closeButton().replace('class="icon x"', 'class="icon x added"'));
  }).observe($("sheetbody"), { childList: true });

  // Measure again whenever something may have moved.
  new ResizeObserver(() => measureBar()).observe($("top"));
  for (const note of ["mapnote", "basenote", "strip"]) new ResizeObserver(() => stackNotes()).observe($(note));
  window.addEventListener("resize", () => measureBar());
  PHONE.addEventListener("change", () => { closeSearch(); closeMenus(); measureBar(); if (isPhone()) applyPanel(); if (map) map.resize(); });
  if (document.fonts?.ready) document.fonts.ready.then(() => { placed = ""; measureBar(); });

  // -------------------------------------------------------------- events
  const MENUS = [["langmenu", "langlist", "b-lang"], ["expmenu", "explist", "b-export"], ["attmenu", "attlist", "b-attention"], ["moremenu", "morelist", "b-more"]];
  // The menus a click lies in: a list in ☰ lies in two (since 0.17.0).
  function menusAround(el) {
    const around = new Set();
    for (let menu = el?.closest?.(".menu"); menu; menu = menu.parentElement?.closest(".menu")) around.add(menu.id);
    return around;
  }
  function closeMenus(except) {
    const keep = except instanceof Set ? except : new Set(except ? [except] : []);
    for (const [menu, list, button] of MENUS) if (!keep.has(menu)) { $(list).hidden = true; $(button).setAttribute("aria-expanded", "false"); }
    if (!keep.has("searchmenu")) $("found").hidden = true;
  }
  function toggleMenu(menu) {
    const [, list, button] = MENUS.find(one => one[0] === menu);
    const open = $(list).hidden;
    closeMenus(menusAround($(menu)));
    $(list).hidden = !open; $(button).setAttribute("aria-expanded", String(open));
    return open;
  }
  document.addEventListener("click", async event => {
    // A click anywhere outside an open list closes it.
    closeMenus(menusAround(event.target));
    // An opened search closes with a click elsewhere.
    if (searchOpen && !event.target.closest("#searchmenu, #b-search")) closeSearch();
    if (colourMenu && !event.target.closest(".colourby")) { colourMenu = false; renderLeft(); }
    if (tileMenu && !event.target.closest(".tileby")) { tileMenu = null; renderHero(); }
    if (columnsMenu && !event.target.closest("#columnlist, [data-do=columns-menu]")) { columnsMenu = false; if (view === "table") renderTable(); }
    if (event.target === $("sheet")) { closeSheet(); return; }
    const el = event.target.closest("button, .drow, [data-tile], tr[data-pick], input[type=checkbox], input[type=radio], a");
    if (!el || el.tagName === "A" || el.disabled) return;
    const d = el.dataset;
    // A choice in ☰ closes it, unless it opens a list of its own there.
    if (el.closest("#morelist") && !["b-lang", "b-export", "b-attention"].includes(el.id) && !el.closest("#langlist, #explist, #attlist")) closeMenus();
    try {
      if (d.tick) {
        event.stopPropagation();
        // The count on "Fetch the N ticked" follows the tick at once; the server then says what holds.
        const row = rowOf(d.tick);
        const on = el.checked;
        if (row) { row.ticked = on; if (row.state === "will_harvest" || row.state === "not_chosen") row.state = on ? "will_harvest" : "not_chosen"; renderLeft(); }
        // Ticks are saved one after another (saving one takes a moment, and
        // the collection is busy meanwhile); after the last the page reads
        // what holds, also when one was refused.
        ticksWaiting += 1;
        ticking = ticking.then(() => send("/tick", { id: d.tick, on })).catch(error => stripMessage(error.message, "busy"))
          .then(async () => { ticksWaiting -= 1; if (!ticksWaiting) await reload(false); });
        return;
      }
      if (d.relevant) { await send("/relevant", { id: d.relevant, on: el.checked }); const row = rowOf(d.relevant); if (row) row.relevant = el.checked; return; }
      if (d.share !== undefined || el.id === "share-raw" || d.rowsView !== undefined || d.column !== undefined || d.lookKind || d.lookLabels !== undefined
          || d.myStreet || d.myTheme || d.myLanguage) return;   // handled when they change
      // The globe's list: a language was picked.
      if (d.lang) { closeMenus(); await setLanguage(d.lang); $("b-lang").focus(); return; }
      // An eye: show or hide a dataset on the map (protection: its grey frame).
      if (d.eye) {
        event.stopPropagation();
        const row = rowOf(d.eye); if (!row) return;
        if (isProtection(row)) { const level = levelOf(row); protOff.has(level) ? protOff.delete(level) : protOff.add(level); repaint(); }
        else shown.has(row.id) ? shown.delete(row.id) : (shown.add(row.id), loadProfile(row.id));
        renderLeft(); drawDatasets(); return;
      }
      // The Table view: pick a row, sort by a heading, another page, a shape from the map.
      if (d.pick !== undefined) { pickRow(Number(d.pick)); return; }
      if (d.sort) { rowsQuery.desc = rowsQuery.sort === d.sort ? !rowsQuery.desc : d.sort === "nb_size"; rowsQuery.sort = d.sort; rowsQuery.offset = 0; await loadRows(); return; }
      if (d.page) { rowsQuery.offset = Math.max(0, (Number(d.page) - 1) * (rowsPage?.size || 100)); await loadRows(); $("hero").querySelector(".tablewrap").scrollTop = 0; return; }
      if (d.featureRows !== undefined) {
        if (popup) popup.remove();
        if (rowOf(d.featureOf)?.analysis) return;
        if (sel !== d.featureOf) await openDataset(d.featureOf);
        rowsFor(sel); rowsQuery.feature = d.featureRows; rowsQuery.offset = 0; rowsPage = null;
        setView("table"); return;
      }
      // The left card: open a dataset (a click on the opened one's name closes it), another version, a column to colour by.
      if (el.matches(".drow") && d.id) { await openDataset(el.dataset.id); return; }
      if (d.version) { await openDataset(d.version); return; }
      if (d.colourBy !== undefined) {
        colourMenu = false; tileMenu = null;
        if (d.colourBy === (profileOf(sel)?.colour_by || "")) delete colourChoice[sel]; else colourChoice[sel] = d.colourBy || "-";
        remember("nb-colour-by", colourChoice);
        rowsPage = null; renderLeft(); renderHero(); drawDatasets(); document.body.dataset.colourBy = colourColumn(sel) || ""; return;
      }
      if (d.found) { closeMenus(); closeSearch(); if (sheet) closeSheet(); $("q").value = ""; setView(view === "table" ? "table" : "map"); await openDataset(d.found); const card = $("left").querySelector("[data-opened]"); if (card) card.scrollIntoView({ block: "nearest" }); return; }
      if (d.place !== undefined) { const place = places[Number(d.place)]; closeMenus(); closeSearch(); if (place && map) { setView("map"); opening = false; map.flyTo({ center: place.at, zoom: { gemeente: 11, woonplaats: 12.5, wijk: 13.5, buurt: 14.5, weg: 15.5 }[place.kind] || 13 }); } return; }
      if (d.tile) { await openDataset(d.tile); setView("overview"); return; }
      if (d.analysis) { if (d.analysis !== ana) freshAnalysisMap(); ana = d.analysis; syncProfile(); rowsPage = null; raisePanel(); setMode("analysis"); return; }
      // Made from: a dataset opens in Data; an analysis (core areas is made from habitat quality) is chosen here.
      if (d.madeFrom && rowOf(d.madeFrom)?.analysis) { if (d.madeFrom !== ana) freshAnalysisMap(); ana = d.madeFrom; syncProfile(); rowsPage = null; setMode("analysis"); setView("map"); return; }
      if (d.madeFrom) { await openDataset(d.madeFrom); setView("map"); return; }
      // Overview's compare: show one of the two profiles on the map (it becomes the chosen one everywhere).
      if (d.showProfile) { setView("map"); await chooseProfile(d.showProfile); return; }
      // Bring your own data (0.18.0): the review card's own controls.
      if (d.ownTick !== undefined) { ownCapture(); if (ownCard?.layers[d.ownTick]) ownCard.layers[d.ownTick].ticked = el.checked; renderSheet(); return; }
      if (d.ownKeep) { ownCapture(); ownCard?.cleared.add(d.ownKeep); renderSheet(); return; }
      if (d.ownChoose !== undefined) { ownCapture(); const one = ownCard?.layers[d.ownChoose]; if (one) { one.kind = "version"; one.choosing = true; one.of = one.of || ownCard.look.existing[0]?.id || ""; } renderSheet(); return; }
      if (d.ownNew !== undefined) { ownCapture(); const one = ownCard?.layers[d.ownNew]; if (one) { one.kind = "new"; one.choosing = false; } renderSheet(); return; }
      if (d.ownField !== undefined || d.ownCrs !== undefined || d.detail !== undefined) return;     // a control: handled when its value changes
      // "Needs attention": each line has its one fix.
      if (d.fix) {
        closeMenus();
        if (d.fix === "fill") { await openAccounts(); return; }
        if (d.fix === "details") { await openDataset(d.fixId); await openOwnDetails(d.fixId); return; }
        await startAction("/run", { action: "update", id: d.fixId }); return;
      }
      // The analysis card: open one group of settings (and close the one that was open), put a setting back.
      // Settings of an analysis: open one group (and close the one that was open), put a setting back.
      if (d.anGroup) { openGroup = openGroup === d.anGroup ? null : d.anGroup; renderHero(); const box = document.querySelector(`[data-an-group-box="${CSS.escape(d.anGroup)}"]`); if (box && openGroup) box.scrollIntoView({ block: "nearest" }); return; }
      if (d.anBack) { await backToStart(d.anBack); return; }
      if (d.anSetting || d.compare) return;        // a control: handled when its value changes
      if (d.tab) { tab = d.tab; renderSheet(); return; }
      if (d.addPart !== undefined) { const s = suggestions[Number(d.addPart)]; draft.parts.push({ kind: s.kind, name: s.name, code: s.code }); suggestions = []; renderArea(); $("placeq").focus(); previewSoon(); return; }
      if (d.removePart !== undefined) { draft.parts.splice(Number(d.removePart), 1); renderArea(); previewSoon(); return; }
      if (d.saveKey) { const input = $("key-" + d.saveKey); await send("/account", { name: d.saveKey, value: input.value }); input.value = ""; accounts = await ask("/accounts"); renderSheet(); await reload(false); return; }
      if (d.testAccount) { const out = $("test-" + d.testAccount); out.textContent = t("testing"); const r = await send("/account/test", { kind: d.testAccount }); out.textContent = r.said; out.className = "small " + (r.ok ? "good" : "badtext"); return; }
      if (d.shareAll !== undefined) { for (const box of document.querySelectorAll("[data-share]")) box.checked = d.shareAll === "1"; return; }
      // Settings, the Guide, the setup.
      if (d.run) { const action = (sheet.home?.parts || []).flatMap(one => one.actions).find(one => one.id === d.run); closeSheet(); await site("/run", { action: d.run }); jobFrom = 0; jobLines = []; showLog = false; jobActive = true; followJob(action); return; }
      if (d.setting) { await changeSetting2(d.setting, d.value ? { value: d.value } : {}); return; }
      if (d.setKey) { await changeSetting2("key", { name: d.setKey, value: $("set-key-" + d.setKey).value }); return; }
      if (d.openFolder) { await useCollection(() => site("/setup/open", { folder: d.openFolder })); return; }
      if (d.guidePart) { await showGuidePart(d.guidePart); return; }
      if (d.round) { await showGuidePart("history", { round: d.round }); return; }
      switch (d.do || el.id) {
        case "t-data": setMode("data"); break;
        case "t-analysis": setMode("analysis"); break;
        case "v-map": setView("map"); break;
        case "v-table": setView("table"); break;
        case "v-overview": setView("overview"); break;
        case "overview-all": await openDataset(null); setView("overview"); break;
        case "z-in": if (map) map.zoomIn(); break;
        case "z-out": if (map) map.zoomOut(); break;
        case "b-lang": if (toggleMenu("langmenu")) $("l-" + lang)?.focus(); break;
        case "b-export": renderExportMenu(); toggleMenu("expmenu"); break;
        case "collection": if (CAN.change) await openCollection(); break;
        case "b-gear": await openGear(); break;
        case "open-gear-use": await openGear("use"); break;
        case "b-attention": renderAttention(); toggleMenu("attmenu"); break;
        case "b-more": toggleMenu("moremenu"); break;
        case "b-search": case "b-searchgo": openSearch(); break;
        case "b-searchx": closeSearch(); break;
        case "handle": stepPanel(); break;
        case "back": setView("map"); renderLeft(); break;
        case "b-theme": setTheme(theme() === "dark" ? "light" : "dark", true); renderAll(); break;
        case "b-help": if (FILES) openFit(); else await openGuide(); break;
        case "more": showMore = !showMore; renderLeft(); break;
        case "colour-menu": colourMenu = !colourMenu; renderLeft(); break;
        case "tile-by": tileMenu = tileMenu === el.dataset.which ? null : el.dataset.which; renderHero(); break;
        case "keep-colour": await keepColour(false); break;
        case "auto-colour": await keepColour(true); break;
        case "columns-menu": columnsMenu = !columnsMenu; renderTable(); break;
        case "open-area": closeMenus(); closeSheet(); if (CAN.change) { if (mode !== "data") setMode("data"); openArea(); } break;
        case "use-area": if (!draft.parts.length) { $("areaerr").textContent = t("area_needs_part"); break; } await startAction("/area/set", { parts: draft.parts, buffer: draft.buffer }); break;
        case "cancel-area": closeArea(); break;
        case "open-accounts": closeMenus(); await openAccounts(); break;
        case "open-look": closeMenus(); openSheet("look"); break;
        case "open-publish": closeMenus(); await openPublish(); break;
        case "open-share": closeMenus(); openShare(); break;
        case "open-settings": closeMenus(); await openSettings(); break;
        case "open-collection": closeMenus(); await openCollection(); break;
        case "open-guide": await openGuide(); break;
        case "open-about": tab = "about"; openSheet("about", { id: sel }); if (!details[sel] || details[sel].language !== lang) await loadDetail(sel); break;
        case "open-limits": openSheet("limits"); break;
        case "open-fit": openFit(); break;
        case "open-setup": openSetup(); break;
        case "close-collection": await useCollection(() => site("/setup/close", {})); break;
        case "sheet-close": case "share-cancel": closeSheet(); break;
        case "rows-all": rowsQuery.feature = ""; rowsQuery.offset = 0; showPicked(null); await loadRows(); break;
        case "update-changed": closeMenus(); await startAction("/run", { action: "update" }); break;
        case "fetch-new": await ticking; await startAction("/run", { action: "fetch_new", ids: waitingToFetch().map(row => row.id) }); break;
        case "check-all": closeMenus(); await startAction("/run", { action: "check" }); break;
        case "update-one": await startAction("/run", { action: "update", id: sel }); break;
        case "check-one": await startAction("/run", { action: "check", id: sheet?.id || sel }); break;
        case "clean-one": await startAction("/run", { action: "clean", id: sheet?.id || sel }); break;
        case "download-one": await startAction("/share", { ids: [sel], raw: false }); break;
        case "removed": await toggleRemoved(sheet?.id || sel); break;
        case "publish-now": { const folder = $("publish-folder").value.trim(); if (!folder) { $("publish-err").textContent = t("publish_needs_folder"); break; }
          remember("nb-publish-folder", folder);
          try { await startAction("/publish", { folder }); closeSheet(); } catch (error) { if ($("publish-err")) $("publish-err").textContent = error.message; } break; }
        case "an-run": jobJustRan = false; await startAction("/analysis/run", { id: ana, profile }); break;
        case "an-around": case "an-part": {
          if (d.do === "an-around") showAround = !showAround;
          else if (partsOff.has(d.part)) partsOff.delete(d.part); else partsOff.add(d.part);
          if (mapReady) { removeDataset(ana); drawDatasets(); }
          // An analysis whose counts follow the switch (overlap) is asked again: its card and its rows.
          if (d.do === "an-around" && details[ana]?.uses_around) { rowsPage = null; await loadDetail(ana); if (view === "table") await loadRows(); }
          renderLeft(); break; }
        case "an-settings": setView(view === "settings" ? "map" : "settings"); renderLeft(); break;
        case "an-settings-close": setView("map"); renderLeft(); break;
        case "an-save": { const name = $("an-save-name").value.trim(); if (!name) { $("an-save-name").focus(); break; }
          try { await analysisSend("/save", { title: name }); if (mapReady) { removeDataset(ana); drawDatasets(); } }
          catch (error) { if ($("an-save-err")) $("an-save-err").textContent = error.message; } break; }
        case "an-reset": await analysisSend("/reset", {}); break;
        case "an-add-files": await analysisSend("/add_files", {}); await reload(false); break;
        case "share-now": await shareNow(); break;
        case "own-add": closeMenus(); ownPick(); break;
        case "own-save": await ownSave(); break;
        case "own-cancel": closeSheet(); break;
        case "own-details": await openOwnDetails(sel); break;
        case "own-details-save": await ownDetailsSave(); break;
        case "own-remove": openSheet("ownRemove", { id: sel }); break;
        case "own-remove-yes": await ownRemove(); break;
        case "b-stop": await send("/stop"); $("stripmsg").textContent = t("stopping"); break;
        case "b-close": $("strip").hidden = true; jobLines = []; break;
        case "b-details": showLog = !showLog; $("log").hidden = !showLog; $("log").textContent = jobLines.join("\n"); el.textContent = showLog ? t("hide_details") : t("details"); break;
      }
    } catch (error) { if (!$("strip").hidden && $("strip").className.includes("busy")) return; stripMessage(error.message, "busy"); }
  });
  // A control was changed: a setting of the analysis, the map's look, a column of the table.
  document.addEventListener("change", event => {
    const el = event.target, d = el.dataset || {};
    // The review card (0.18.0): a choice that changes what the card shows draws it again.
    if (d.ownCrs !== undefined && ownCard) {
      ownCapture();
      if (d.ownCrs === "code") { ownCard.crs = ownCard.crs && !["EPSG:28992", "EPSG:4326"].includes(ownCard.crs) ? ownCard.crs : "EPSG:3035"; }
      else ownCard.crs = d.ownCrs;
      ownCard.cleared.add("crs"); ownLook(); return;
    }
    if (el.id === "own-crs-code" && ownCard) { const code = el.value.trim().replace(/^EPSG:/i, ""); if (/^\d{4,6}$/.test(code)) { ownCapture(); ownCard.crs = "EPSG:" + code; ownLook(); } return; }
    if (d.ownRedraw !== undefined && ownCard) { ownCapture(); if (d.ownField === "kind" || d.ownField === "of") ownCard.cleared.add(d.ownLayer + "|kind"); renderSheet(); return; }
    if (d.ownRedrawDetails !== undefined) { $("detail-licence-other").hidden = el.value !== "other"; return; }
    if (el.id === "an-profile") chooseProfile(el.value);
    else if (d.anSetting) changeSetting(el);
    else if (d.compare) { compare[d.compare] = el.value; renderHero(); }
    else if (d.myStreet) { chooseStreet(d.myStreet); renderSheet(); }
    else if (d.myTheme) { setTheme(d.myTheme, true); renderAll(); }
    else if (d.myLanguage) setLanguage(d.myLanguage);
    else if (d.lookKind) saveLook({ kind: d.lookKind });
    else if (d.lookLabels !== undefined) saveLook({ labels: el.checked });
    else if (d.rowsView !== undefined) { rowsQuery.inView = el.checked; rowsQuery.offset = 0; loadRows(); }
    else if (d.column !== undefined && hiddenColumns[subject()]) { el.checked ? hiddenColumns[subject()].delete(d.column) : hiddenColumns[subject()].add(d.column); const top = $("columnlist")?.scrollTop || 0; renderTable(); if ($("columnlist")) $("columnlist").scrollTop = top; }
    else if (el.id === "collection-language") changeSetting2("language", { value: el.value });
  });
  document.addEventListener("submit", event => {
    const form = event.target; event.preventDefault();
    const values = Object.fromEntries(new FormData(form).entries());
    if (form.id === "setup-open") useCollection(() => site("/setup/open", { folder: values.folder }));
    else if (form.id === "setup-new" || form.id === "setup-example") { const example = form.id === "setup-example"; useCollection(() => site("/setup/new", { ...values, storage: values[(example ? "example" : "new") + "-storage"], example })); }
  });
  let notesTimer = null;
  document.addEventListener("input", event => {
    const el = event.target;
    // The review card (0.18.0): changing a guessed value confirms it; the warning about owner and licence follows the typing.
    if (el.dataset?.ownField && ownCard) {
      const key = el.dataset.ownLayer !== undefined ? `${el.dataset.ownLayer}|${{ colour_by: "colour" }[el.dataset.ownField] || el.dataset.ownField}` : el.dataset.ownField;
      if (!ownCard.cleared.has(key)) { ownCard.cleared.add(key); const chip = $("sheetbody").querySelector(`[data-guess="${CSS.escape(key)}"]`); if (chip) chip.remove(); }
      if (["owner", "licence", "licence_other"].includes(el.dataset.ownField)) { ownCapture(); const note = $("own-terms"); if (note) note.hidden = !ownTermsMissing(ownCard.shared); }
    }
    if (el.id === "q") findEverything();
    if (el.id === "placeq") findPlaces(el.value);
    if (el.id === "glossary-search") { const wanted = el.value.toLowerCase(); for (const row of $("glossary").children) row.hidden = !row.dataset.text.includes(wanted); }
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
        try { await fetch("/api/harvest/notes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: sheet?.id || sel, text: el.value }) });
              if (details[sheet?.id || sel]) details[sheet?.id || sel].notes = el.value; $("notesaved").textContent = t("notes_saved"); } catch (error) { /* tried */ }
      }, 600);
    }
  });
  document.addEventListener("focusin", event => { if (event.target.id === "q") renderFound(); });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      if (sheet) closeSheet();
      else if (!$("langlist").hidden || !$("explist").hidden || !$("attlist").hidden || !$("morelist").hidden || !$("found").hidden) closeMenus();
      else if (searchOpen) closeSearch();
      else if (view === "settings") { setView("map"); renderLeft(); }
      else if (tileMenu) { tileMenu = null; renderHero(); }
      else if (colourMenu) { colourMenu = false; renderLeft(); }
      else if (columnsMenu) { columnsMenu = false; if (view === "table") renderTable(); }
    }
    if ((event.key === "Enter" || event.key === " ") && event.target.matches?.(".drow, [data-tile]")) { event.preventDefault(); event.target.click(); }
    if (event.key === "Enter" && event.target.id === "an-save-name") document.querySelector("[data-do=an-save]")?.click();
    if (event.key === "Enter" && event.target.id === "q") { const first = $("found").querySelector("button"); if (first) first.click(); }
    if (event.key === "Enter" && event.target.id === "placeq" && Array.isArray(suggestions) && suggestions.length) {
      const s = suggestions[0]; draft.parts.push({ kind: s.kind, name: s.name, code: s.code }); suggestions = []; renderArea(); $("placeq").focus(); previewSoon();
    }
  });
  let resizeTimer = null;
  window.addEventListener("resize", () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { if (view === "table" && !FILES) { rowsPage = null; renderTable(); } }, 250); });

  // --------------------------------------------------------------- start
  (async () => {
    try { WORDS = await ask("/words"); } catch (error) { /* the page still works, in its keys */ }
    if (!FILES) { try { siteConfig = await site("/config"); SITE = siteConfig.words || SITE; } catch (error) { /* Settings and the Guide then show their keys */ } }
    await reload(true);
    // An address of one of the old pages (/index.html#settings, /lab) opens the matching card.
    const asked = location.hash.slice(1);
    if (state?.collection && !FILES) {
      if (asked === "settings") await openSettings();
      else if (asked === "guide") await openGuide();
      else if (asked === "look") openSheet("look");
    }
    // Tests (and anyone curious) can wait for this mark: the page has drawn its first view.
    document.body.dataset.ready = "yes";
    // An action that was already running when the page opened (a reload) is followed.
    if (state?.running) { jobActive = true; followJob(); }
    if (CAN.watch) watch();
  })();
}
