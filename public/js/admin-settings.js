// Website settings and Backup pages (admin only).
(() => {
  async function readJson(response) {
    let data = {};
    try {
      data = await response.json();
    } catch {
      /* not JSON */
    }
    if (!response.ok) {
      throw new Error(data.error || `The request failed (${response.status}).`);
    }
    return data;
  }

  function setFeedback(element, message, isError = false) {
    if (!element) return;
    element.textContent = message;
    element.classList.toggle("settings-feedback-error", isError);
    element.classList.toggle("settings-feedback-success", !isError && Boolean(message));
  }

  function setNested(target, path, value) {
    const parts = path.split(".");
    let current = target;
    parts.forEach((part, index) => {
      const key = /^\d+$/.test(part) ? Number(part) : part;
      if (index === parts.length - 1) {
        current[key] = value;
        return;
      }
      if (current[key] === undefined) current[key] = /^\d+$/.test(parts[index + 1]) ? [] : {};
      current = current[key];
    });
  }

  const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  // After adding, removing or moving items, renumber field names so they
  // match the order on screen (outer lists first, then nested ones).
  function reindex(form) {
    form.querySelectorAll("[data-list]").forEach((list) => {
      const path = list.dataset.list;
      const pattern = new RegExp(`^${escapeRegExp(path)}\\.(\\d+|__I\\d+__)(?=\\.|$)`);
      const textPattern = new RegExp(`${escapeRegExp(path)}\\.\\d+(?=[."])`, "g");
      const items = list.querySelector(":scope > [data-list-items]")?.children || [];
      Array.from(items).forEach((item, index) => {
        item.querySelectorAll("[name], [data-list]").forEach((element) => {
          if (element.name) element.name = element.name.replace(pattern, `${path}.${index}`);
          if (element.dataset.list) {
            element.dataset.list = element.dataset.list.replace(pattern, `${path}.${index}`);
          }
        });
        item.querySelectorAll("template").forEach((template) => {
          template.innerHTML = template.innerHTML.replace(textPattern, `${path}.${index}`);
        });
      });
    });
  }

  function collect(form) {
    const content = {};
    // Start every list empty so removing all items is saved too.
    form.querySelectorAll("[data-list]").forEach((list) => setNested(content, list.dataset.list, []));
    form.querySelectorAll("[name]").forEach((field) => {
      if (field.name === "_csrf" || field.closest("template") || field.type === "file") return;
      setNested(content, field.name, String(field.value));
    });
    return content;
  }

  document.querySelectorAll("[data-settings-form]").forEach((form) => {
    let dirty = false;
    form.addEventListener("input", () => {
      dirty = true;
    });

    form.addEventListener("click", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target) return;

      const add = target.closest("[data-add-item]");
      if (add) {
        const list = add.closest("[data-list]");
        const template = list.querySelector(":scope > template[data-item-template]");
        const items = list.querySelector(":scope > [data-list-items]");
        const placeholder = template.dataset.placeholder;
        const index = items.children.length;
        const holder = document.createElement("template");
        holder.innerHTML = template.innerHTML.split(placeholder).join(String(index));
        items.append(holder.content);
        reindex(form);
        dirty = true;
        items.lastElementChild?.querySelector("input, textarea, select")?.focus();
        return;
      }

      const remove = target.closest("[data-remove-item]");
      if (remove) {
        event.preventDefault();
        const item = remove.closest("[data-list-item]");
        const title = item.querySelector("[data-item-title]")?.textContent || "this item";
        if (!window.confirm(`Remove “${title.trim()}”? Press Save afterwards to publish.`)) return;
        item.remove();
        reindex(form);
        dirty = true;
        return;
      }

      const move = target.closest("[data-move]");
      if (move) {
        event.preventDefault();
        const item = move.closest("[data-list-item]");
        if (move.dataset.move === "up" && item.previousElementSibling) {
          item.parentElement.insertBefore(item, item.previousElementSibling);
        } else if (move.dataset.move === "down" && item.nextElementSibling) {
          item.parentElement.insertBefore(item.nextElementSibling, item);
        }
        reindex(form);
        dirty = true;
      }
    });

    // Keep the collapsed item title in sync with its heading/name field.
    form.addEventListener("input", (event) => {
      const field = event.target;
      if (!(field instanceof Element)) return;
      const item = field.closest("[data-list-item]");
      const title = item?.querySelector(":scope > summary [data-item-title]");
      if (title && /\.(title|name|label|value)$/.test(field.name || "")) {
        const own = field.closest("[data-list-item]") === item;
        if (own && field.value.trim()) title.textContent = field.value.trim().slice(0, 70);
      }
      if (field.matches("[data-icon-select]")) {
        const preview = field.parentElement.querySelector("[data-icon-preview]");
        const option = document.querySelector(`[data-icon-sprite="${field.value}"]`);
        if (preview && option) preview.innerHTML = option.innerHTML;
      }
    });

    form.addEventListener("change", (event) => {
      const field = event.target;
      if (field instanceof HTMLSelectElement && field.name.endsWith("accent")) {
        const swatch = field.parentElement.querySelector("[data-swatch]");
        if (swatch) swatch.className = `settings-swatch swatch-${field.value}`;
      }
    });

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const button = form.querySelector('button[type="submit"]');
      const feedback = form.querySelector("[data-save-feedback]");
      const csrf = form.querySelector('input[name="_csrf"]')?.value || "";
      button.disabled = true;
      setFeedback(feedback, "Saving…");
      try {
        const response = await fetch(`/admin/settings/${encodeURIComponent(form.dataset.section)}`, {
          method: "POST",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
            "X-CSRF-Token": csrf,
          },
          body: JSON.stringify({ content: collect(form) }),
        });
        const result = await readJson(response);
        dirty = false;
        setFeedback(feedback, result.message || "Saved.");
      } catch (error) {
        setFeedback(feedback, error.message || "Could not save these settings.", true);
      } finally {
        button.disabled = false;
      }
    });

    window.addEventListener("beforeunload", (event) => {
      if (dirty) {
        event.preventDefault();
        event.returnValue = "";
      }
    });
  });

  // Image fields: live preview and Cloudinary upload.
  document.addEventListener("input", (event) => {
    const input = event.target;
    if (!(input instanceof Element) || !input.matches("[data-image-url]")) return;
    const preview = input.closest("[data-image-scope]")?.querySelector("[data-image-preview]");
    if (!preview) return;
    preview.src = input.value;
    preview.hidden = !input.value;
  });

  document.addEventListener("click", async (event) => {
    const button = event.target instanceof Element ? event.target.closest("[data-image-upload]") : null;
    if (!button) return;
    const scope = button.closest("[data-image-scope]");
    const fileInput = scope?.querySelector("[data-image-file]");
    const feedback = scope?.querySelector("[data-upload-feedback]");
    const csrf = button.closest("form")?.querySelector('input[name="_csrf"]')?.value;
    const file = fileInput?.files?.[0];
    if (!file || !csrf) {
      setFeedback(feedback, "Choose an image first.", true);
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setFeedback(feedback, "Images must be 5 MB or smaller.", true);
      return;
    }
    button.disabled = true;
    setFeedback(feedback, "Uploading…");
    try {
      const response = await fetch("/admin/settings/upload", {
        method: "POST",
        headers: { "Content-Type": file.type, "X-CSRF-Token": csrf, Accept: "application/json" },
        body: file,
      });
      const result = await readJson(response);
      const urlInput = scope.querySelector("[data-image-url]");
      const preview = scope.querySelector("[data-image-preview]");
      urlInput.value = result.url;
      urlInput.dispatchEvent(new Event("input", { bubbles: true }));
      if (preview) {
        preview.src = result.url;
        preview.hidden = false;
      }
      fileInput.value = "";
      setFeedback(feedback, "Uploaded. Press Save to publish.");
    } catch (error) {
      setFeedback(feedback, error.message || "Upload failed.", true);
    } finally {
      button.disabled = false;
    }
  });

  // Backup page.
  document.querySelectorAll("form[data-confirm]").forEach((form) => {
    form.addEventListener("submit", (event) => {
      if (!window.confirm(form.dataset.confirm)) event.preventDefault();
    });
  });

  const restoreForm = document.querySelector("[data-restore-form]");
  if (restoreForm) {
    restoreForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const feedback = restoreForm.querySelector("[data-restore-feedback]");
      const button = restoreForm.querySelector('button[type="submit"]');
      const file = restoreForm.querySelector("[data-restore-file]").files?.[0];
      const restoreContent = restoreForm.querySelector("[data-restore-content]").checked;
      const restoreContacts = restoreForm.querySelector("[data-restore-contacts]").checked;
      if (!file) return setFeedback(feedback, "Choose a backup file.", true);
      if (!restoreContent && !restoreContacts) return setFeedback(feedback, "Tick at least one option.", true);
      let backup;
      try {
        backup = JSON.parse(await file.text());
      } catch {
        return setFeedback(feedback, "That file is not valid JSON.", true);
      }
      const when = backup?.exportedAt ? new Date(backup.exportedAt).toLocaleString() : "an unknown date";
      if (!window.confirm(`Restore the backup from ${when}?`)) return;
      button.disabled = true;
      setFeedback(feedback, "Restoring…");
      try {
        const response = await fetch("/admin/backup/restore", {
          method: "POST",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
            "X-CSRF-Token": restoreForm.querySelector('input[name="_csrf"]').value,
          },
          body: JSON.stringify({ backup, restoreContent, restoreContacts }),
        });
        const result = await readJson(response);
        setFeedback(feedback, result.message || "Restored.");
      } catch (error) {
        setFeedback(feedback, error.message || "Restore failed.", true);
      } finally {
        button.disabled = false;
      }
    });
  }
})();
