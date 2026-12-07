// Runs in <head> before the page paints so the theme never flashes.
// The site always opens in the light theme, on every device. If a visitor
// switches to dark, that lasts only for the rest of that visit (tab session).
(function () {
  var theme = "light";
  try {
    localStorage.removeItem("zs-theme"); // older builds remembered the theme forever
    var chosen = sessionStorage.getItem("zs-theme");
    if (chosen === "light" || chosen === "dark") theme = chosen;
  } catch (error) {}
  var root = document.documentElement;
  root.classList.remove("dark", "light");
  root.classList.add(theme);
  var meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", theme === "light" ? "#F5F4F0" : "#0B0B0C");
})();
