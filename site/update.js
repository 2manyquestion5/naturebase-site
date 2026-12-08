// update.js: tells the reader when a newer version of the published website is online.
//
// The problem: browsers keep copies of files, and a tab can stay open for
// days. So somebody can be reading an old version without knowing it.
//
// How it works: the published page carries its version in
// <meta name="site-version"> (the website's build fills it in). Now and
// then this file fetches the page again, straight from the server, and
// compares the two versions. Different? Then it shows the "Update
// available" button. Nothing reloads by itself: the reader decides when.
//
// On your own computer the version is "local" and this file does nothing:
// the app always serves its own newest files.
//
// It uses nothing from viewer.js, so it still works if an update breaks
// the page. The same idea as js/update.js of the opensourceoutside.org site.
//
// Names: document, location, fetch, DOMParser and setInterval are the
// browser's. site-version, update-button, versionOf and checkForUpdate
// are this project's own.
{
  const CHECK_EVERY = 5 * 60 * 1000;   // 5 minutes, in milliseconds
  const button = document.getElementById("update-button");
  const versionOf = page => page.querySelector('meta[name="site-version"]')?.content || "";
  const mine = versionOf(document);

  async function checkForUpdate() {
    if (!button || !button.hidden || document.hidden) return;   // already told, or nobody is looking
    try {
      // cache: "reload" = skip the browser's copy, ask the server, keep the fresh answer.
      const answer = await fetch(location.pathname, { cache: "reload" });
      if (!answer.ok) return;
      const newest = versionOf(new DOMParser().parseFromString(await answer.text(), "text/html"));
      if (newest && newest !== mine) button.hidden = false;
    } catch (e) { /* offline: try again next time */ }
  }

  if (button && mine && mine !== "local") {
    button.addEventListener("click", () => location.reload());
    checkForUpdate();
    setInterval(checkForUpdate, CHECK_EVERY);
    document.addEventListener("visibilitychange", checkForUpdate);   // back on this tab
  }
}
