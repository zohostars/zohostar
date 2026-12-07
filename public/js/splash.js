// Brand splash: shown on the first page of a visit, then faded out once the
// page has loaded (at least ~1.6 s so the logo can finish drawing). Skipped on
// later pages of the same visit and for people who prefer reduced motion.
(() => {
  const splash = document.getElementById("zsplash");
  if (!splash) return;
  const KEY = "zs-splash-seen";
  let seen = false;
  try { seen = sessionStorage.getItem(KEY) === "1"; } catch (_) {}
  const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (seen || reduced) { splash.remove(); return; }
  try { sessionStorage.setItem(KEY, "1"); } catch (_) {}
  document.documentElement.classList.add("zsplash-lock");

  const started = Date.now();
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    const wait = Math.max(0, 1600 - (Date.now() - started));
    setTimeout(() => {
      splash.classList.add("is-done");
      document.documentElement.classList.remove("zsplash-lock");
      setTimeout(() => splash.remove(), 600);
    }, wait);
  };
  if (document.readyState === "complete") finish();
  else window.addEventListener("load", finish, { once: true });
  setTimeout(finish, 3000); // never hold the page longer than this
})();
