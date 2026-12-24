(() => {
  document.documentElement.classList.add("js");
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const csrf = $("meta[name=csrf]").content;
  const post = async (url, body) => {
    const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json", "X-CSRF-Token": csrf }, body: JSON.stringify(body) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw Object.assign(new Error(data.error || "That didn't work. Check your connection and try again."), { data });
    return data;
  };
  window.Shop = { $, $$, post };

  const toast = $(".toast");
  let toastTimer;
  function say(message, link) {
    toast.textContent = message;
    if (link) {
      const a = document.createElement("a");
      a.href = link[1];
      a.textContent = link[0];
      toast.append(a);
    }
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (toast.hidden = true), 5000);
  }

  /* Colours */
  const tintOf = (img) => { try { return JSON.parse(img.dataset.tint); } catch { return null; } };
  function setColour(img, hex, photo) {
    if (photo) {
      img.dataset.original ||= img.currentSrc || img.src;
      img.tintJob = (img.tintJob || 0) + 1;
      img.src = photo;
    } else window.Tint.show(img, tintOf(img), hex).catch(() => {});
  }
  function prepare(root) {
    $$("[data-hex],[data-swatch]", root).forEach((item) => {
      const hex = item.dataset.swatch || item.dataset.hex;
      if (hex && !item.matches("input")) item.style.setProperty("--c", hex);
    });
    // Bag and order pictures: colour them only once they are near the screen.
    $$("img[data-to]", root).forEach((img) => new IntersectionObserver((seen, watcher) => {
      if (!seen[0].isIntersecting) return;
      watcher.disconnect();
      setColour(img, img.dataset.to);
    }, { rootMargin: "200px" }).observe(img));
  }
  prepare(document);

  document.addEventListener("click", async (event) => {
    const dot = event.target.closest("[data-dot]");
    if (dot) {
      const card = dot.closest("[data-card]");
      $$("[data-dot]", card).forEach((item) => item.setAttribute("aria-pressed", String(item === dot)));
      $("[data-colour]", card).value = dot.dataset.dot;
      setColour($("img", card), dot.dataset.hex, dot.dataset.image);
      const chosen = dot.dataset.dot ? `?colour=${encodeURIComponent(dot.dataset.dot)}` : "";
      $$('a[href^="/p/"]', card).forEach((link) => (link.href = link.getAttribute("href").split("?")[0] + chosen));
      return;
    }
    const wish = event.target.closest("[data-wish]");
    if (wish) {
      try {
        const { saved } = await post("/wishlist", { id: wish.dataset.wish });
        $$(`[data-wish="${wish.dataset.wish}"]`).forEach((item) => {
          item.setAttribute("aria-pressed", String(saved));
          const text = $("[data-wish-text]", item);
          if (text) text.textContent = saved ? "Saved to wishlist" : "Save to wishlist";
        });
        say(saved ? "Saved to your wishlist." : "Removed from your wishlist.", saved ? ["See wishlist", "/wishlist"] : null);
      } catch (error) { say(error.message); }
    }
  });

  const picker = $("[data-picker]");
  const stage = $(".stage img");
  function pickedColour(input) {
    $("[data-colour-name]").textContent = input.value ? (input.hasAttribute("data-own") ? "Your own colour" : input.value) : "As in photo";
    setColour(stage, input.dataset.hex, input.dataset.image);
  }
  if (stage) {
    // On phones the photo scrolls away, so a small copy sits beside the colours.
    const near = $("[data-near]");
    const copy = () => { if (near) near.src = stage.currentSrc || stage.src; };
    stage.addEventListener("load", copy);
    if (stage.complete) copy();
    $$(".colours input[type=radio]").forEach((input) => input.addEventListener("change", () => pickedColour(input)));
    const own = $("[data-own]");
    let wait;
    picker?.addEventListener("input", () => {
      own.value = `Custom ${picker.value}`;
      own.dataset.hex = picker.value;
      own.checked = true;
      own.closest("label").style.setProperty("--c", picker.value);
      clearTimeout(wait);
      wait = setTimeout(() => pickedColour(own), 80);
    });
    own?.closest("label").style.setProperty("--c", own.dataset.hex);
    const wanted = new URLSearchParams(location.search).get("colour");
    const match = wanted && $$(".colours input[type=radio]").find((input) => input.value === wanted);
    if (match) { match.checked = true; pickedColour(match); }
    $$("[data-thumb]").forEach((thumb, index) => thumb.addEventListener("click", () => {
      $$("[data-thumb]").forEach((item) => item.setAttribute("aria-pressed", String(item === thumb)));
      stage.dataset.original = thumb.dataset.thumb;
      const chosen = $(".colours input[type=radio]:checked");
      // The colour settings belong to the first photo.
      if (index === 0 && chosen?.value) pickedColour(chosen);
      else { stage.tintJob = (stage.tintJob || 0) + 1; stage.src = thumb.dataset.thumb; }
    }));
  }

  /* Bag */
  document.addEventListener("submit", async (event) => {
    const form = event.target;
    if (form.dataset.confirm && !form.dataset.sure) {
      // Two taps instead of a browser pop-up.
      event.preventDefault();
      form.dataset.sure = "1";
      event.submitter.textContent = `${form.dataset.confirm} Tap again to confirm`;
      return;
    }
    if (!form.matches("[data-add]")) return;
    event.preventDefault();
    const body = Object.fromEntries(new FormData(form));
    if (event.submitter?.name === "buy") body.buy = "1";
    if (event.submitter) event.submitter.disabled = true;
    try {
      const data = await post("/bag/add", body);
      if (data.go) { location.href = data.go; return; }
      $("[data-count]").textContent = data.count;
      $("[data-count]").hidden = false;
      say(data.message, ["View bag", "/bag"]);
    } catch (error) {
      if (error.data?.go) { location.href = error.data.go; return; }
      say(error.message);
    }
    if (event.submitter) event.submitter.disabled = false;
  });
  // Coming back with the browser's Back button must not leave buttons switched off.
  addEventListener("pageshow", () => $$("[data-add] button[disabled]").forEach((button) => (button.disabled = false)));
  $$("[data-auto] select").forEach((select) => select.addEventListener("change", () => select.form.requestSubmit()));
  $$("[data-filters] :is(select,input[type=checkbox])").forEach((input) => input.addEventListener("change", () => input.form.requestSubmit()));

  /* Menu */
  const burger = $("[data-burger]");
  const menu = $("#menu");
  const toggle = (open) => { menu.classList.toggle("open", open); burger.setAttribute("aria-expanded", String(open)); };
  burger.addEventListener("click", () => toggle(!menu.classList.contains("open")));
  document.addEventListener("click", (event) => { if (!event.target.closest("#menu,[data-burger]")) toggle(false); });
  document.addEventListener("keydown", (event) => { if (event.key === "Escape" && menu.classList.contains("open")) { toggle(false); burger.focus(); } });

  /* Scrolling */
  const yarn = $("[data-yarn]");
  const toTop = $("[data-to-top]");
  let queued = false;
  const onScroll = () => {
    queued = false;
    const room = document.documentElement.scrollHeight - innerHeight;
    yarn.style.setProperty("--read", room > 0 ? Math.min(1, scrollY / room).toFixed(4) : 0);
    toTop.hidden = scrollY < 700;
  };
  addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();
  toTop.addEventListener("click", () => scrollTo({ top: 0 }));

  $$("[data-slider]").forEach((slider) => {
    const track = $("[data-track]", slider);
    const [prev, next] = [$("[data-prev]", slider), $("[data-next]", slider)];
    const update = () => { prev.hidden = track.scrollLeft < 8; next.hidden = track.scrollLeft + track.clientWidth > track.scrollWidth - 8; };
    prev.addEventListener("click", () => track.scrollBy({ left: -track.clientWidth * 0.8, behavior: "smooth" }));
    next.addEventListener("click", () => track.scrollBy({ left: track.clientWidth * 0.8, behavior: "smooth" }));
    track.addEventListener("scroll", update, { passive: true });
    new ResizeObserver(update).observe(track);
  });

  const reel = $("[data-reel]");
  $("[data-reel-stop]")?.addEventListener("click", (event) => {
    const still = reel.classList.toggle("still");
    event.currentTarget.setAttribute("aria-label", still ? "Play moving photos" : "Pause moving photos");
  });

  // Loads the next products as you reach the end. The "Show more" link still works on its own.
  const grid = $("[data-grid]");
  async function loadMore(link) {
    if (link.dataset.busy) return;
    link.dataset.busy = "1";
    link.textContent = "Loading more";
    try {
      const response = await fetch(link.href);
      if (!response.ok) throw new Error();
      const page = new DOMParser().parseFromString(await response.text(), "text/html");
      const cards = $$("[data-grid] > *", page);
      const holder = document.createDocumentFragment();
      cards.forEach((card) => holder.append(document.adoptNode(card)));
      cards.forEach((card) => prepare(card));
      grid.append(holder);
      const nextLink = $("[data-next-page]", page);
      $("[data-pages]").replaceChildren(...(nextLink ? [document.adoptNode(nextLink)] : []));
      watchMore();
    } catch {
      delete link.dataset.busy;
      link.textContent = "Show more";
    }
  }
  function watchMore() {
    const link = $("[data-next-page]");
    if (!grid || !link) return;
    link.addEventListener("click", (event) => { event.preventDefault(); loadMore(link); });
    new IntersectionObserver((seen, watcher) => { if (seen[0].isIntersecting) { watcher.disconnect(); loadMore(link); } }, { rootMargin: "500px" }).observe(link);
  }
  watchMore();

  /* Small extras */
  $("[data-print]")?.addEventListener("click", () => print());
  const share = $("[data-share]");
  if (share && navigator.share) {
    share.hidden = false;
    share.addEventListener("click", () => navigator.share({ title: document.title, url: location.href.split("?")[0] }).catch(() => {}));
  }
  const files = $("[data-files]");
  files?.addEventListener("change", async () => {
    const field = $("[data-images]");
    const problem = $("[data-upload-error]");
    const button = files.form.querySelector("button.btn");
    problem.textContent = "";
    button.disabled = true;
    for (const file of files.files) {
      const urls = field.value ? field.value.split("\n") : [];
      if (urls.length >= 4) { problem.textContent = "You can add up to 4 pictures."; break; }
      if (file.size > 6 * 1024 * 1024) { problem.textContent = `${file.name} is larger than 6 MB. Choose a smaller picture.`; continue; }
      try {
        const response = await fetch("/custom/upload", { method: "POST", headers: { "Content-Type": file.type, "X-CSRF-Token": csrf }, body: file });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        field.value = [...urls, data.url].join("\n");
        const picture = document.createElement("img");
        picture.src = data.url;
        picture.alt = file.name;
        $("[data-previews]").append(picture);
      } catch (error) { problem.textContent = error.message || "The picture couldn't be uploaded. Try again."; }
    }
    files.value = "";
    button.disabled = false;
  });
})();
