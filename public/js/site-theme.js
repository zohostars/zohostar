// Runs in <head> before the page paints so the saved theme never flashes.
(function () {
  var theme = "light"; // default for first-time visitors on every device
  try {
    var saved = localStorage.getItem("zs-theme") || localStorage.getItem("zohostar-theme");
    if (saved === "light" || saved === "dark") theme = saved;
  } catch (error) {}
  var root = document.documentElement;
  root.classList.remove("dark", "light");
  root.classList.add(theme);
  var meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", theme === "light" ? "#F5F4F0" : "#0B0B0C");
})();
