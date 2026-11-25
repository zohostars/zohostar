try {
  const savedTheme = localStorage.getItem("zohostar-theme");
  if (
    savedTheme === "dark" ||
    (!savedTheme && window.matchMedia("(prefers-color-scheme: dark)").matches)
  ) {
    document.documentElement.classList.add("dark");
  }
} catch (error) {
  console.warn("Could not read the saved theme preference.", error);
}
