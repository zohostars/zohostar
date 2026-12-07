// Public website behaviour: theme switch, mobile menu, typed headline,
// project filters, enquiry form topics and toast messages.
(() => {
  const root = document.documentElement;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---- Theme switch -------------------------------------------------------
  const themeButtons = document.querySelectorAll("[data-theme-toggle]");
  const syncThemeButtons = () => {
    const light = root.classList.contains("light");
    themeButtons.forEach((button) => {
      const label = light ? "Switch to dark theme" : "Switch to light theme";
      button.setAttribute("aria-label", label);
      button.setAttribute("title", label);
    });
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", light ? "#F5F4F0" : "#0B0B0C");
  };
  themeButtons.forEach((button) =>
    button.addEventListener("click", () => {
      const next = root.classList.contains("light") ? "dark" : "light";
      root.classList.remove("dark", "light");
      root.classList.add(next);
      try {
        // Kept for this visit only; every new visit opens in light.
        sessionStorage.setItem("zs-theme", next);
      } catch (error) {
        /* storage unavailable */
      }
      syncThemeButtons();
    }),
  );
  syncThemeButtons();

  // ---- Mobile menu --------------------------------------------------------
  const menuButton = document.querySelector("[data-menu-toggle]");
  const menu = document.getElementById("mobile-menu");
  if (menuButton && menu) {
    const setMenu = (open) => {
      menu.hidden = !open;
      menuButton.setAttribute("aria-expanded", String(open));
      menuButton.closest("[data-nav]")?.classList.toggle("menu-open", open);
    };
    menuButton.addEventListener("click", () => setMenu(menu.hidden));
    menu.addEventListener("click", (event) => {
      if (event.target instanceof Element && event.target.closest("a")) setMenu(false);
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !menu.hidden) {
        setMenu(false);
        menuButton.focus();
      }
    });
    window.matchMedia("(min-width: 901px)").addEventListener("change", (event) => {
      if (event.matches) setMenu(false);
    });
  }

  // ---- Typed headline -----------------------------------------------------
  const typed = document.querySelector("[data-typed]");
  if (typed && !reduceMotion) {
    let words = [];
    try {
      words = JSON.parse(typed.dataset.words || "[]").filter(Boolean);
    } catch (error) {
      words = [];
    }
    const text = typed.querySelector("[data-typed-text]");
    const wrap = typed.closest("[data-typed-wrap]");
    const accents = ["acc-blue", "acc-green", "acc-yellow", "acc-red"];
    if (words.length > 1 && text) {
      let wordIndex = 0;
      let charIndex = words[0].length;
      let deleting = true;
      const step = () => {
        let delay;
        if (deleting) {
          charIndex -= 1;
          delay = 38;
          if (charIndex <= 0) {
            charIndex = 0;
            deleting = false;
            wordIndex = (wordIndex + 1) % words.length;
            delay = 320;
            if (wrap) {
              wrap.classList.remove(...accents);
              wrap.classList.add(accents[wordIndex % accents.length]);
            }
            typed.setAttribute("aria-label", words[wordIndex]);
          }
        } else {
          charIndex += 1;
          delay = 85;
          if (charIndex >= words[wordIndex].length) {
            charIndex = words[wordIndex].length;
            deleting = true;
            delay = 2300;
          }
        }
        text.textContent = words[wordIndex].slice(0, charIndex);
        window.setTimeout(step, delay);
      };
      window.setTimeout(step, 2400);
    }
  }

  // ---- Stats count-up (About page) ----------------------------------------
  const counters = document.querySelectorAll("[data-count]");
  if (counters.length && !reduceMotion && "IntersectionObserver" in window) {
    const run = (el) => {
      const target = Number(el.dataset.count) || 0;
      const now = el.querySelector(".count-now");
      const prefix = el.dataset.prefix || "";
      const suffix = el.dataset.suffix || "";
      const duration = Math.min(2200, 900 + target * 18);
      const start = performance.now();
      const frame = (time) => {
        const progress = Math.min(1, (time - start) / duration);
        const eased = 1 - Math.pow(1 - progress, 3);
        const value = Math.max(1, Math.round(eased * target));
        now.textContent = prefix + value.toLocaleString("en-IN") + (progress === 1 ? suffix : "");
        if (progress < 1) requestAnimationFrame(frame);
        else now.textContent = prefix + target.toLocaleString("en-IN") + suffix;
      };
      requestAnimationFrame(frame);
    };
    counters.forEach((el) => {
      const now = el.querySelector(".count-now");
      if (now) now.textContent = (el.dataset.prefix || "") + "1";
    });
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          observer.unobserve(entry.target);
          run(entry.target);
        });
      },
      { threshold: 0.6 },
    );
    counters.forEach((el) => observer.observe(el));
  }

  // ---- Project idea filters (Work page) -----------------------------------
  const filters = document.querySelector("[data-filters]");
  const grid = document.querySelector("[data-filter-grid]");
  if (filters && grid) {
    filters.addEventListener("click", (event) => {
      const button = event.target instanceof Element ? event.target.closest("[data-filter]") : null;
      if (!button) return;
      const value = button.dataset.filter;
      filters.querySelectorAll("[data-filter]").forEach((item) => {
        const on = item === button;
        item.classList.toggle("on", on);
        item.setAttribute("aria-pressed", String(on));
      });
      grid.querySelectorAll("[data-category]").forEach((card) => {
        card.hidden = value !== "all" && card.dataset.category !== value;
      });
    });
  }

  // ---- Enquiry form -------------------------------------------------------
  const form = document.querySelector("[data-contact-form]");
  if (form) {
    form.querySelectorAll(".opt input[type=checkbox]").forEach((box) => {
      box.addEventListener("change", () => box.closest(".opt").classList.toggle("on", box.checked));
    });

    const showError = (field, message) => {
      const wrapper = field.closest(".field");
      if (!wrapper) return;
      let note = wrapper.querySelector(".field-err");
      if (!message) {
        wrapper.classList.remove("has-error");
        field.removeAttribute("aria-invalid");
        if (note && note.dataset.client) note.remove();
        return;
      }
      wrapper.classList.add("has-error");
      field.setAttribute("aria-invalid", "true");
      if (!note) {
        note = document.createElement("span");
        note.className = "field-err";
        note.dataset.client = "true";
        wrapper.append(note);
      }
      note.textContent = message;
    };

    const checks = {
      name: (value) => (value.trim() ? "" : "Please enter your name."),
      email: (value) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) ? "" : "Please enter a valid email address."),
      phone: (value) => {
        const v = value.trim();
        if (!v) return "Please enter your mobile number.";
        const digits = v.replace(/\D/g, "");
        if (!/^\+?[0-9()\-\s]{7,20}$/.test(v) || digits.length < 7 || digits.length > 15) {
          return "Please enter a valid mobile number, e.g. +91 98765 43210.";
        }
        if (!v.startsWith("+") && digits.length === 10 && !/^[6-9]/.test(digits)) {
          return "Please enter a valid mobile number, e.g. +91 98765 43210.";
        }
        return "";
      },
      message: (value) => (value.trim() ? "" : "Please write a short message."),
    };

    Object.keys(checks).forEach((name) => {
      const field = form.elements.namedItem(name);
      if (field) field.addEventListener("blur", () => field.value && showError(field, checks[name](field.value)));
    });

    form.addEventListener("submit", (event) => {
      let first = null;
      Object.entries(checks).forEach(([name, check]) => {
        const field = form.elements.namedItem(name);
        if (!field) return;
        const message = check(field.value);
        showError(field, message);
        if (message && !first) first = field;
      });
      const topicSet = form.querySelector(".topics");
      if (topicSet) {
        const picked = topicSet.querySelectorAll("input:checked").length;
        let note = topicSet.querySelector(".field-err");
        if (!picked) {
          topicSet.classList.add("has-error");
          if (!note) {
            note = document.createElement("span");
            note.className = "field-err";
            topicSet.append(note);
          }
          note.textContent = "Choose at least one topic.";
          if (!first) first = topicSet.querySelector("input");
        } else {
          topicSet.classList.remove("has-error");
          note?.remove();
        }
      }
      if (first) {
        event.preventDefault();
        first.focus();
        return;
      }
      const button = form.querySelector('button[type="submit"]');
      if (button) {
        button.disabled = true;
        button.querySelector("span").textContent = "Sending…";
      }
    });
  }

  // ---- Toast messages -----------------------------------------------------
  document.querySelectorAll("[data-toast]").forEach((toast) => {
    const close = () => toast.remove();
    toast.querySelector("[data-toast-close]")?.addEventListener("click", close);
    if (!toast.classList.contains("toast-error")) window.setTimeout(close, 7000);
  });
})();
