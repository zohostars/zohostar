let savedTheme = null;
try {
  savedTheme = localStorage.getItem("zohostar-theme");
} catch (error) {
  console.warn("Could not read the saved theme preference.", error);
}

const isDark = savedTheme !== "light";
if (isDark) document.documentElement.classList.add("dark");

const themeColor = document.querySelector('meta[name="theme-color"]');
if (themeColor) themeColor.setAttribute("content", isDark ? "#0b0d14" : "#fbfbfd");
