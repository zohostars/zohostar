const themeButton = document.getElementById("themeToggle");
const root = document.documentElement;

function updateThemeButton() {
  if (!themeButton) return;
  const dark = root.classList.contains("dark");
  themeButton.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
  const label = themeButton.querySelector(".theme-label");
  if (label) label.textContent = dark ? "Light" : "Dark";
  const themeColor = document.querySelector('meta[name="theme-color"]');
  if (themeColor) themeColor.setAttribute("content", dark ? "#0b0d14" : "#fbfbfd");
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
  const navHeader = menuButton.closest(".site-header");
  menuButton.addEventListener("click", () => {
    const open = menuButton.getAttribute("aria-expanded") !== "true";
    menuButton.setAttribute("aria-expanded", String(open));
    navigation.classList.toggle("nav-open", open);
    if (navHeader) navHeader.classList.toggle("menu-open", open);
  });
  navigation.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      menuButton.setAttribute("aria-expanded", "false");
      navigation.classList.remove("nav-open");
      if (navHeader) navHeader.classList.remove("menu-open");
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

const partnerMarquee = document.querySelector(".partner-marquee");
if (partnerMarquee) {
  let lastMarqueeWidth = 0;
  const fillPartnerTracks = () => {
    const marqueeWidth = partnerMarquee.clientWidth;
    if (!marqueeWidth || marqueeWidth === lastMarqueeWidth) return;
    lastMarqueeWidth = marqueeWidth;

    partnerMarquee.querySelectorAll(".partner-track").forEach((track) => {
      const sourceItems = Array.from(track.children).filter(
        (item) => !item.hasAttribute("data-partner-copy"),
      );
      track.querySelectorAll("[data-partner-copy]").forEach((copy) => copy.remove());
      const sourceWidth = track.scrollWidth;
      if (!sourceItems.length || !sourceWidth) return;

      while (track.scrollWidth < marqueeWidth) {
        sourceItems.forEach((item) => {
          const copy = item.cloneNode(true);
          copy.dataset.partnerCopy = "true";
          copy.setAttribute("aria-hidden", "true");
          if (copy.tagName === "A") copy.tabIndex = -1;
          copy.querySelectorAll("img").forEach((image) => {
            image.alt = "";
          });
          track.append(copy);
        });
      }

      track.style.animationDuration = `${26 * (track.scrollWidth / sourceWidth)}s`;
    });
  };

  fillPartnerTracks();
  if ("ResizeObserver" in window) {
    new ResizeObserver(fillPartnerTracks).observe(partnerMarquee);
  } else {
    window.addEventListener("resize", fillPartnerTracks);
  }
}

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const revealItems = document.querySelectorAll(
  ".section-heading, .service-card, .process-step, .intro-split, .project-card, .cta-inner, .service-detail, .service-showcase-row"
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

const zohoIllustrations = document.querySelectorAll("[data-zoho-art]");
if (reducedMotion || !("IntersectionObserver" in window)) {
  zohoIllustrations.forEach((illustration) => illustration.classList.add("is-visible"));
} else if (zohoIllustrations.length) {
  const illustrationObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      entry.target.classList.toggle("is-visible", entry.isIntersecting);
    });
  }, { threshold: 0.15 });
  zohoIllustrations.forEach((illustration) => illustrationObserver.observe(illustration));
}

const typingWord = document.querySelector(".typing-word");
const typingWordText = typingWord && typingWord.querySelector(".typing-word-text");
if (typingWord && typingWordText && !reducedMotion) {
  const words = (typingWord.getAttribute("data-words") || typingWordText.textContent)
    .split("|")
    .filter(Boolean);
  let wordIndex = 0;
  let characterIndex = words[0].length;
  let deleting = true;

  const typeNextCharacter = () => {
    const word = words[wordIndex];
    if (deleting) {
      characterIndex -= 1;
      typingWordText.textContent = word.slice(0, characterIndex);
      if (characterIndex === 0) {
        deleting = false;
        wordIndex = (wordIndex + 1) % words.length;
        window.setTimeout(typeNextCharacter, 350);
        return;
      }
    } else {
      characterIndex += 1;
      typingWordText.textContent = words[wordIndex].slice(0, characterIndex);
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

document.querySelectorAll(".flash-message:not(.flash-error):not(.flash-warning)").forEach((message) => {
  window.setTimeout(() => message.remove(), 8000);
});

async function readJsonResponse(response) {
  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error("The server returned an invalid response.");
  }
  if (!response.ok) {
    throw new Error(result.error || "The request could not be completed.");
  }
  return result;
}

function setFeedback(element, message, isError = false) {
  if (!element) return;
  element.textContent = message;
  element.classList.toggle("is-error", isError);
}

const contactListByCard = new WeakMap();
document.querySelectorAll("[data-contact-filter]").forEach((list) => {
  list.querySelectorAll("[data-contact-card]").forEach((card) => {
    contactListByCard.set(card, list);
  });
});

function setContactStatus(card, isSeen) {
  if (!card) return;
  card.dataset.isSeen = String(isSeen);
  const status = card.querySelector("[data-contact-status]");
  const toggleButton = card.querySelector("[data-toggle-contact-read]");
  if (status) {
    status.textContent = isSeen ? "Read" : "New";
    status.classList.toggle("status-active", isSeen);
    status.classList.toggle("status-new", !isSeen);
  }
  if (toggleButton) {
    toggleButton.textContent = `Mark as ${isSeen ? "new" : "read"} →`;
  }

  const list =
    card.closest("[data-contact-filter]") || contactListByCard.get(card);
  if (!list) return;
  const filter = list.dataset.contactFilter;
  const shouldShow =
    filter === "all" ||
    (filter === "read" && isSeen) ||
    (filter === "unread" && !isSeen);
  const emptyState = list.nextElementSibling;
  if (!shouldShow) {
    card.remove();
    if (!list.querySelector("[data-contact-card]")) {
      list.hidden = true;
      if (!emptyState?.matches("[data-contact-empty]")) {
        const message = document.createElement("p");
        message.className = "empty-state admin-panel";
        message.dataset.contactEmpty = "";
        message.textContent = "There are no messages in this view.";
        list.after(message);
      }
    }
    return;
  }
  if (card.parentElement !== list) {
    if (emptyState?.matches("[data-contact-empty]")) emptyState.remove();
    list.hidden = false;
    list.prepend(card);
  }
}

const contactModal = document.querySelector("[data-contact-modal]");
const contactCsrf = contactModal?.querySelector("[data-contact-csrf]")?.value;
let activeContactCard = null;
let activeContactId = "";

async function updateContactReadState(card, isSeen) {
  const id = card?.dataset.contactId || activeContactId;
  if (!id) throw new Error("Contact message not found.");
  const response = await fetch(`/admin/contacts/${encodeURIComponent(id)}/toggle-seen`, {
    method: "PATCH",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      "X-CSRF-Token": contactCsrf || "",
    },
    body: JSON.stringify({ isSeen }),
  });
  const result = await readJsonResponse(response);
  if (typeof result.isSeen !== "boolean") {
    throw new Error("The server returned an invalid message status.");
  }
  setContactStatus(card || activeContactCard, result.isSeen);
  const modalButton = contactModal?.querySelector("[data-modal-toggle-read]");
  if (modalButton) {
    modalButton.textContent = `Mark as ${result.isSeen ? "new" : "read"} →`;
  }
  return result.isSeen;
}

function showContactModalError(message) {
  const error = contactModal?.querySelector("[data-contact-error]");
  if (!error) return;
  error.textContent = message;
  error.hidden = false;
}

if (contactModal && contactCsrf) {
  const modalLoading = contactModal.querySelector("[data-contact-loading]");
  const modalError = contactModal.querySelector("[data-contact-error]");
  const modalContent = contactModal.querySelector("[data-contact-content]");

  document.querySelectorAll("[data-view-contact]").forEach((button) => {
    button.addEventListener("click", async () => {
      const card = button.closest("[data-contact-card]");
      if (!card) return;
      activeContactCard = card;
      activeContactId = card.dataset.contactId || "";
      modalError.hidden = true;
      modalContent.hidden = true;
      modalLoading.hidden = false;
      modalLoading.textContent = "Loading message…";
      contactModal.showModal();

      try {
        const response = await fetch(
          `/admin/contacts/${encodeURIComponent(activeContactId)}/details`,
          { headers: { Accept: "application/json" } },
        );
        const details = await readJsonResponse(response);
        contactModal.querySelector("[data-detail-name]").textContent = details.name;
        const email = contactModal.querySelector("[data-detail-email]");
        email.textContent = details.email;
        email.href = `mailto:${details.email}`;
        contactModal.querySelector("[data-detail-subject]").textContent =
          details.subject;
        contactModal.querySelector("[data-detail-date]").textContent =
          details.receivedAt;
        contactModal.querySelector("[data-detail-message]").textContent =
          details.message;
        contactModal.querySelector("#contact-reply-subject").value =
          `Re: ${details.subject}`.slice(0, 200);
        contactModal.querySelector("#contact-reply-message").value = "";
        const readButton = contactModal.querySelector("[data-modal-toggle-read]");
        readButton.textContent = `Mark as ${details.isSeen ? "new" : "read"} →`;
        modalContent.hidden = false;
        modalLoading.hidden = true;
        setFeedback(
          contactModal.querySelector("[data-reply-feedback]"),
          "",
        );

        if (!details.isSeen) {
          try {
            await updateContactReadState(card, true);
          } catch (error) {
            showContactModalError(
              error instanceof Error
                ? `Message opened, but could not mark it as read: ${error.message}`
                : "Message opened, but could not mark it as read.",
            );
          }
        }
      } catch (error) {
        modalLoading.hidden = true;
        showContactModalError(
          error instanceof Error ? error.message : "Could not load this message.",
        );
      }
    });
  });

  document.querySelectorAll("[data-toggle-contact-read]").forEach((button) => {
    button.addEventListener("click", async () => {
      const card = button.closest("[data-contact-card]");
      if (!card) return;
      const feedback = card.querySelector("[data-contact-feedback]");
      button.disabled = true;
      setFeedback(feedback, "");
      try {
        await updateContactReadState(
          card,
          card.dataset.isSeen !== "true",
        );
      } catch (error) {
        setFeedback(
          feedback,
          error instanceof Error ? error.message : "Could not update this message.",
          true,
        );
      } finally {
        button.disabled = false;
      }
    });
  });

  async function deleteContact(card, id, button) {
    if (!window.confirm("Delete this contact enquiry? This cannot be undone.")) {
      return;
    }
    button.disabled = true;
    const feedback = card?.querySelector("[data-contact-feedback]");
    setFeedback(feedback, "");
    try {
      const response = await fetch(`/admin/contacts/${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: {
          Accept: "application/json",
          "X-CSRF-Token": contactCsrf,
        },
      });
      await readJsonResponse(response);
      if (card) {
        const list = card.closest("[data-contact-filter]");
        card.remove();
        if (list && !list.querySelector("[data-contact-card]")) {
          list.hidden = true;
          const emptyState = document.createElement("p");
          emptyState.className = "empty-state admin-panel";
          emptyState.dataset.contactEmpty = "";
          emptyState.textContent = "There are no messages in this view.";
          list.after(emptyState);
        }
      }
      if (contactModal.open && activeContactId === id) contactModal.close();
    } catch (error) {
      setFeedback(
        feedback,
        error instanceof Error ? error.message : "Could not delete this message.",
        true,
      );
      button.disabled = false;
    }
  }

  document.querySelectorAll("[data-delete-contact]").forEach((button) => {
    button.addEventListener("click", () => {
      const card = button.closest("[data-contact-card]");
      if (card) deleteContact(card, card.dataset.contactId, button);
    });
  });

  contactModal
    .querySelector("[data-modal-toggle-read]")
    .addEventListener("click", async (event) => {
      const button = event.currentTarget;
      button.disabled = true;
      modalError.hidden = true;
      try {
        const isSeen = activeContactCard?.dataset.isSeen === "true";
        await updateContactReadState(activeContactCard, !isSeen);
      } catch (error) {
        showContactModalError(
          error instanceof Error ? error.message : "Could not update this message.",
        );
      } finally {
        button.disabled = false;
      }
    });

  contactModal
    .querySelector("[data-modal-delete]")
    .addEventListener("click", (event) => {
      const button = event.currentTarget;
      deleteContact(activeContactCard, activeContactId, button);
    });

  contactModal
    .querySelector("[data-close-contact]")
    .addEventListener("click", () => contactModal.close());

  contactModal.addEventListener("click", (event) => {
    if (event.target === contactModal) contactModal.close();
  });

  contactModal.addEventListener("close", () => {
    activeContactCard = null;
    activeContactId = "";
    modalContent.hidden = true;
    modalError.hidden = true;
    modalLoading.hidden = false;
    modalLoading.textContent = "Loading message…";
  });

  contactModal
    .querySelector("[data-contact-reply-form]")
    .addEventListener("submit", async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const button = form.querySelector("[data-send-reply]");
      const feedback = form.querySelector("[data-reply-feedback]");
      button.disabled = true;
      setFeedback(feedback, "Sending reply…");
      try {
        const formData = new FormData(form);
        const response = await fetch(
          `/admin/contacts/${encodeURIComponent(activeContactId)}/reply`,
          {
            method: "POST",
            headers: {
              Accept: "application/json",
              "Content-Type": "application/json",
              "X-CSRF-Token": contactCsrf,
            },
            body: JSON.stringify({
              subject: formData.get("subject"),
              message: formData.get("message"),
            }),
          },
        );
        const result = await readJsonResponse(response);
        setFeedback(feedback, result.message || "Reply sent successfully.");
        form.querySelector("#contact-reply-message").value = "";
      } catch (error) {
        setFeedback(
          feedback,
          error instanceof Error ? error.message : "Could not send this reply.",
          true,
        );
      } finally {
        button.disabled = false;
      }
    });
}

function setNestedValue(target, path, value) {
  const parts = path.split(".");
  let current = target;
  parts.forEach((part, index) => {
    const isLast = index === parts.length - 1;
    const key = /^\d+$/.test(part) ? Number(part) : part;
    if (isLast) {
      current[key] = value;
      return;
    }
    const nextIsIndex = /^\d+$/.test(parts[index + 1]);
    if (current[key] === undefined) current[key] = nextIsIndex ? [] : {};
    current = current[key];
  });
}

document.querySelectorAll("[data-content-form]").forEach((form) => {
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = form.querySelector('button[type="submit"]');
    const feedback = form.querySelector("[data-save-feedback]");
    const section = form.dataset.section;
    const formData = new FormData(form);
    const csrfToken = formData.get("_csrf");
    const content = {};
    formData.forEach((value, key) => {
      if (key !== "_csrf") setNestedValue(content, key, String(value));
    });
    if (section === "partners") {
      content.items = Array.from(form.querySelectorAll("[data-partner-row]")).map(
        (row) => ({
          name: row.querySelector('[name$=".name"]').value,
          url: row.querySelector('[name$=".url"]').value,
          logoUrl: row.querySelector('[name$=".logoUrl"]').value,
        }),
      );
    }
    button.disabled = true;
    setFeedback(feedback, "Saving…");
    try {
      const response = await fetch(`/admin/settings/${encodeURIComponent(section)}`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          "X-CSRF-Token": String(csrfToken || ""),
        },
        body: JSON.stringify({ content }),
      });
      const result = await readJsonResponse(response);
      setFeedback(feedback, result.message || "Settings saved.");
    } catch (error) {
      setFeedback(
        feedback,
        error instanceof Error ? error.message : "Could not save these settings.",
        true,
      );
    } finally {
      button.disabled = false;
    }
  });
});

document.addEventListener("input", (event) => {
  const input = event.target;
  if (!(input instanceof Element) || !input.matches("[data-image-url]")) return;
  const scope = input.closest("[data-partner-row], .settings-item, .settings-form");
  const preview = scope?.querySelector("[data-image-preview]");
  if (!preview) return;
  preview.src = input.value;
  preview.hidden = !input.value;
});

async function uploadCloudinaryImage(button) {
  const uploadControl = button.closest("[data-image-field]");
  const fileInput = uploadControl?.querySelector("[data-cloudinary-file]");
  const feedback = uploadControl?.querySelector("[data-upload-feedback]");
  const form = button.closest("form");
  const csrfToken = form?.querySelector('input[name="_csrf"]')?.value;
  const file = fileInput?.files?.[0];
  if (!file || !csrfToken) {
    setFeedback(feedback, "Choose an image before uploading.", true);
    return;
  }

  button.disabled = true;
  setFeedback(feedback, "Uploading image…");
  try {
    const response = await fetch("/admin/settings/upload", {
      method: "POST",
      headers: {
        "Content-Type": file.type,
        "X-CSRF-Token": csrfToken,
        Accept: "application/json",
      },
      body: file,
    });
    const result = await readJsonResponse(response);
    const scope = button.closest("[data-partner-row], .settings-item") || form;
    const urlInput = scope?.querySelector("[data-image-url]");
    const preview = scope?.querySelector("[data-image-preview]");
    if (!urlInput || !preview) {
      throw new Error("Could not find the image field for this upload.");
    }
    urlInput.value = result.url;
    preview.src = result.url;
    preview.hidden = false;
    setFeedback(feedback, "Image uploaded. Save this section to publish it.");
    fileInput.value = "";
  } catch (error) {
    setFeedback(
      feedback,
      error instanceof Error ? error.message : "Image upload failed.",
      true,
    );
  } finally {
    button.disabled = false;
  }
}

document.addEventListener("click", (event) => {
  const target = event.target;
  if (!(target instanceof Element)) return;
  const button = target.closest("[data-cloudinary-upload]");
  if (button) uploadCloudinaryImage(button);
});

const partnerList = document.querySelector("[data-partner-list]");
const partnerTemplate = document.getElementById("partner-row-template");
if (partnerList && partnerTemplate) {
  const reindexPartnerRows = () => {
    partnerList.querySelectorAll("[data-partner-row]").forEach((row, index) => {
      row.querySelectorAll("[name]").forEach((input) => {
        input.name = input.name.replace(/^items\.\d+\./, `items.${index}.`);
      });
    });
  };
  document.querySelector("[data-add-partner]")?.addEventListener("click", () => {
    const index = partnerList.querySelectorAll("[data-partner-row]").length;
    const template = document.createElement("template");
    template.innerHTML = partnerTemplate.innerHTML.replaceAll("__INDEX__", index);
    partnerList.append(template.content);
  });
  partnerList.addEventListener("click", (event) => {
    const button = event.target.closest("[data-remove-partner]");
    if (!button) return;
    button.closest("[data-partner-row]")?.remove();
    reindexPartnerRows();
  });
}
