const themeButton = document.getElementById("themeToggle");
const root = document.documentElement;

function updateThemeButton() {
  if (!themeButton) return;
  const dark = root.classList.contains("dark");
  themeButton.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
  const label = themeButton.querySelector(".theme-label");
  if (label) label.textContent = dark ? "Light" : "Dark";
  const themeColor = document.querySelector('meta[name="theme-color"]');
  if (themeColor) themeColor.setAttribute("content", dark ? "#00171f" : "#ffffff");
}

if (themeButton) {
  updateThemeButton();
  themeButton.addEventListener("click", () => {
    const dark = root.classList.toggle("dark");
    try {
      localStorage.setItem("zohostar-theme", dark ? "dark" : "light");
    } catch (error) {
      console.warn("Could not save the selected theme.", error);
    }
    updateThemeButton();
  });
}

const menuButton = document.querySelector(".menu-toggle");
const navigation = document.getElementById("primary-nav");
if (menuButton && navigation) {
  menuButton.addEventListener("click", () => {
    const open = menuButton.getAttribute("aria-expanded") !== "true";
    menuButton.setAttribute("aria-expanded", String(open));
    navigation.classList.toggle("nav-open", open);
  });
  navigation.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      menuButton.setAttribute("aria-expanded", "false");
      navigation.classList.remove("nav-open");
    });
  });
}

const year = document.getElementById("currentYear");
if (year) year.textContent = new Date().getFullYear();

const siteHeader = document.querySelector(".site-header");
if (siteHeader) {
  const updateHeader = () => siteHeader.classList.toggle("is-scrolled", window.scrollY > 24);
  updateHeader();
  window.addEventListener("scroll", updateHeader, { passive: true });
}

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const revealItems = document.querySelectorAll(
  ".section-heading, .service-card, .intro-split, .project-card, .cta-inner, .service-detail"
);
if (!reducedMotion && "IntersectionObserver" in window && revealItems.length) {
  revealItems.forEach((item) => item.classList.add("reveal"));
  document.documentElement.classList.add("motion-ready");
  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  revealItems.forEach((item) => revealObserver.observe(item));
}

const typingWord = document.querySelector(".typing-word");
if (typingWord && !reducedMotion) {
  const words = (typingWord.getAttribute("data-words") || typingWord.textContent)
    .split("|")
    .filter(Boolean);
  let wordIndex = 0;
  let characterIndex = words[0].length;
  let deleting = true;

  const typeNextCharacter = () => {
    const word = words[wordIndex];
    if (deleting) {
      characterIndex -= 1;
      typingWord.textContent = word.slice(0, characterIndex);
      if (characterIndex === 0) {
        deleting = false;
        wordIndex = (wordIndex + 1) % words.length;
        window.setTimeout(typeNextCharacter, 350);
        return;
      }
    } else {
      characterIndex += 1;
      typingWord.textContent = words[wordIndex].slice(0, characterIndex);
      if (characterIndex === words[wordIndex].length) {
        deleting = true;
        window.setTimeout(typeNextCharacter, 1700);
        return;
      }
    }
    window.setTimeout(typeNextCharacter, deleting ? 45 : 85);
  };
  window.setTimeout(typeNextCharacter, 1800);
}

document.querySelectorAll(".flash-message").forEach((message) => {
  window.setTimeout(() => message.remove(), 6000);
});
