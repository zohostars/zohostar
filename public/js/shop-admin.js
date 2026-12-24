(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const csrf = () => $("input[name=_csrf]").value;
  const feedback = $("[data-shop-feedback]");
  const say = (message) => { if (feedback) feedback.textContent = message; };
  const make = (tag, props = {}, ...children) => { const item = Object.assign(document.createElement(tag), props); item.append(...children); return item; };
  const small = (url) => url.replace("/image/upload/", "/image/upload/f_auto,q_auto,w_300/");

  async function upload(file) {
    const response = await fetch("/admin/shop/upload", { method: "POST", headers: { "Content-Type": file.type, "X-CSRF-Token": csrf() }, body: file });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "The photo couldn't be uploaded. It may be larger than 10 MB.");
    return data;
  }

  $$("[data-chip]").forEach((chip) => chip.style.setProperty("--c", chip.dataset.chip));
  $$("img[data-to]").forEach((img) => {
    if (img.dataset.to) window.Tint.show(img, img.dataset.tint ? JSON.parse(img.dataset.tint) : null, img.dataset.to).catch(() => {});
  });
  // Actions that can't be undone need a second tap.
  $$("form[data-sure]").forEach((form) => form.addEventListener("submit", (event) => {
    if (form.dataset.ready) return;
    event.preventDefault();
    form.dataset.ready = "1";
    $("button", form).textContent = form.dataset.sure;
  }));

  $$("[data-quick-photo]").forEach((input) => input.addEventListener("change", async () => {
    if (!input.files[0]) return;
    say("Uploading the photo.");
    try {
      const data = await upload(input.files[0]);
      const response = await fetch(`/admin/shop/products/${input.dataset.quickPhoto}/photo`, { method: "POST", headers: { "Content-Type": "application/json", "X-CSRF-Token": csrf() }, body: JSON.stringify(data) });
      if (!response.ok) throw new Error("The photo couldn't be saved. Try again.");
      $("img", input.closest("tr")).src = small(data.url);
      say("Photo added. Open the product to set its colour change.");
    } catch (error) { say(error.message); }
    input.value = "";
  }));
  $$("[data-setting-photo]").forEach((input) => input.addEventListener("change", async () => {
    say("Uploading the photo.");
    try {
      $(`[name="${input.dataset.settingPhoto}"]`).value = (await upload(input.files[0])).url;
      say("Photo uploaded. Save the settings to use it.");
    } catch (error) { say(error.message); }
  }));

  const form = $("[data-product-form]");
  if (!form) return;
  const field = (name) => form.elements[name];
  const images = JSON.parse(field("images").value);
  const colours = JSON.parse(field("colours").value);
  let tint = JSON.parse(field("tint").value);

  /* Photos */
  function drawPhotos() {
    field("images").value = JSON.stringify(images);
    $("[data-photos]").replaceChildren(...images.map((image, index) => make("figure", {},
      make("img", { src: small(image.url), alt: `Photo ${index + 1}` }),
      ...(index ? [make("button", { type: "button", className: "text-link", textContent: "Make main", onclick: () => { images.unshift(...images.splice(index, 1)); newMain(); } })] : []),
      make("button", { type: "button", className: "text-link text-danger", textContent: "Remove", onclick: () => { images.splice(index, 1); index ? drawPhotos() : newMain(); } }))));
  }
  function newMain() {
    // A different main photo needs its own yarn colour.
    tint = null;
    drawPhotos();
    loadMain();
  }
  $("[data-upload]")?.addEventListener("change", async (event) => {
    const input = event.target;
    for (const file of input.files) {
      say(`Uploading ${file.name}.`);
      try {
        images.push(await upload(file));
        images.length === 1 ? newMain() : drawPhotos();
        say("Photos uploaded. Save the product to keep them.");
      } catch (error) { say(error.message); break; }
    }
    input.value = "";
  });

  /* Colours */
  const keepColours = () => (field("colours").value = JSON.stringify(colours));
  function drawColours() {
    keepColours();
    $("[data-colours]").replaceChildren(...colours.map((colour, index) => {
      const pick = make("input", { type: "file", accept: "image/jpeg,image/png,image/webp", className: "sr-only", onchange: async () => {
        try { colour.image = (await upload(pick.files[0])).url; drawColours(); } catch (error) { say(error.message); }
      } });
      const photo = colour.image
        ? make("button", { type: "button", className: "text-link", title: "Remove this photo", onclick: () => { colour.image = ""; drawColours(); } }, make("img", { src: small(colour.image), alt: "Real photo" }), " Remove photo")
        : make("label", { className: "text-link" }, "Add real photo", pick);
      return make("div", { className: "shop-colour" },
        make("input", { type: "color", value: colour.hex, ariaLabel: "Colour", oninput: (event) => { colour.hex = event.target.value; keepColours(); } }),
        make("input", { value: colour.name, maxLength: 40, placeholder: "Colour name", ariaLabel: "Colour name", oninput: (event) => { colour.name = event.target.value; keepColours(); } }),
        photo,
        make("button", { type: "button", className: "text-link text-danger", textContent: "Remove", onclick: () => { colours.splice(index, 1); drawColours(); } }));
    }));
  }
  $("[data-add-colour]").addEventListener("click", () => { colours.push({ name: "", hex: "#e58fb0", image: "" }); drawColours(); $$("[data-colours] .shop-colour:last-child input")[1].focus(); });

  /* Colour change */
  const canvas = $("[data-tint-photo]");
  const result = $("[data-tint-result]");
  const [base, spread, test] = [$("[data-tint-base]"), $("[data-tint-tol]"), $("[data-tint-test]")];
  let source = "";
  let wait;
  function preview() {
    field("tint").value = JSON.stringify(tint);
    if (tint) { base.value = tint.base; spread.value = tint.tol || 22; }
    clearTimeout(wait);
    wait = setTimeout(async () => { if (source) result.src = await window.Tint.paint(source, tint, test.value); }, 120);
  }
  function loadMain() {
    $("[data-tint-panel]").hidden = !images.length;
    if (!images.length) { source = ""; field("tint").value = JSON.stringify(tint); return; }
    source = images[0].url.replace("/image/upload/", "/image/upload/f_jpg,q_auto,w_600/");
    const photo = new Image();
    photo.crossOrigin = "anonymous";
    photo.onload = () => {
      canvas.width = photo.naturalWidth;
      canvas.height = photo.naturalHeight;
      canvas.getContext("2d", { willReadFrequently: true }).drawImage(photo, 0, 0);
      preview();
    };
    photo.src = source;
  }
  canvas.addEventListener("click", (event) => {
    const x = Math.round((event.offsetX / canvas.clientWidth) * canvas.width);
    const y = Math.round((event.offsetY / canvas.clientHeight) * canvas.height);
    const { data } = canvas.getContext("2d").getImageData(Math.max(0, x - 4), Math.max(0, y - 4), 9, 9);
    const sum = [0, 0, 0];
    for (let i = 0; i < data.length; i += 4) for (let k = 0; k < 3; k += 1) sum[k] += data[i + k];
    const rgb = sum.map((value) => Math.round((value * 4) / data.length));
    tint = { base: `#${rgb.map((value) => value.toString(16).padStart(2, "0")).join("")}`, tol: Number(spread.value) || 22, ...(Math.max(...rgb) < 75 && Math.max(...rgb) - Math.min(...rgb) < 22 ? { dark: true } : {}) };
    preview();
  });
  base.addEventListener("input", () => { tint = { base: base.value, tol: Number(spread.value) }; preview(); });
  spread.addEventListener("input", () => { if (tint) { tint = { ...tint, tol: Number(spread.value) }; preview(); } });
  test.addEventListener("input", preview);

  drawPhotos();
  drawColours();
  loadMain();
})();
