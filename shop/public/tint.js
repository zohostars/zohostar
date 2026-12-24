// Shows a product photo in another yarn colour. It finds the pixels that match
// the product's own yarn colour and moves only those, keeping light and shade.
(function (root) {
  const lin = new Float32Array(256);
  for (let i = 0; i < 256; i += 1) lin[i] = i / 255 <= 0.04045 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4;
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const g = (t) => (t > 0.206893 ? t * t * t : (t - 16 / 116) / 7.787);
  const enc = (v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055) * 255;
  const ease = (from, to, v) => {
    const t = Math.min(1, Math.max(0, (v - from) / (to - from)));
    return t * t * (3 - 2 * t);
  };
  function toLab(r, gr, b) {
    const R = lin[r], G = lin[gr], B = lin[b];
    const x = f((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.9505);
    const y = f(0.2126 * R + 0.7152 * G + 0.0722 * B);
    const z = f((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.089);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  }
  const hexLab = (hex) => toLab(...[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)));

  // tint: { base: "#rrggbb", tol: hue range, min: lowest colour strength, dark: true for black yarn, box: [left, top, right, bottom] from 0 to 1 }
  function recolour(image, tint, to) {
    const { data, width, height } = image;
    const [bL, bA, bB] = hexLab(tint.base);
    const bC = Math.max(1, Math.hypot(bA, bB));
    const bH = Math.atan2(bB, bA);
    const [tL, tA, tB] = hexLab(to);
    const tC = Math.hypot(tA, tB);
    const tH = Math.atan2(tB, tA);
    const tol = ((tint.tol || 20) * Math.PI) / 180;
    const min = tint.min ?? Math.max(7, bC * 0.3);
    const [x0, y0, x1, y1] = tint.box || [0, 0, 1, 1];
    const edge = 6;
    for (let y = Math.floor(y0 * height); y < y1 * height; y += 1) {
      const ey = Math.min(y0 ? (y - y0 * height) / edge : 1, y1 < 1 ? (y1 * height - y) / edge : 1, 1);
      for (let x = Math.floor(x0 * width); x < x1 * width; x += 1) {
        const i = (y * width + x) * 4;
        if (!data[i + 3]) continue;
        const [L, a, b] = toLab(data[i], data[i + 1], data[i + 2]);
        const C = Math.hypot(a, b);
        let m;
        let turn = 0;
        if (tint.dark) m = (1 - ease(26, 44, L)) * (1 - ease(12, 24, C));
        else {
          turn = Math.atan2(b, a) - bH;
          turn = Math.atan2(Math.sin(turn), Math.cos(turn));
          m = (1 - ease(tol * 0.75, tol * 1.2, Math.abs(turn))) * ease(min * 0.7, min * 1.3, C);
        }
        m *= Math.max(0, ey) * Math.min(x0 ? (x - x0 * width) / edge : 1, x1 < 1 ? (x1 * width - x) / edge : 1, 1);
        if (m <= 0.01) continue;
        let nL, nC;
        if (tint.dark) {
          nL = tL * 0.72 + (L - bL) * 1.15;
          nC = tC * 0.9;
        } else {
          // Dark targets get flatter shading and light ones keep their depth.
          nL = tL + (L - bL) * (tL < bL ? 0.55 + (0.45 * tL) / bL : 0.95);
          nC = tC * Math.min(1.25, 0.45 + 0.55 * (C / bC));
        }
        nL = Math.min(97, Math.max(3, nL));
        const h = tH + turn * 0.35;
        const fy = (nL + 16) / 116;
        const X = 0.9505 * g(fy + (nC * Math.cos(h)) / 500);
        const Y = g(fy);
        const Z = 1.089 * g(fy - (nC * Math.sin(h)) / 200);
        const out = [3.2406 * X - 1.5372 * Y - 0.4986 * Z, -0.9689 * X + 1.8758 * Y + 0.0415 * Z, 0.0557 * X - 0.204 * Y + 1.057 * Z];
        for (let k = 0; k < 3; k += 1) data[i + k] = data[i + k] * (1 - m) + enc(Math.min(1, Math.max(0, out[k]))) * m;
      }
    }
    return image;
  }

  // For a photo with no colour setting: take the strongest colour near the middle.
  function guess({ data, width, height }) {
    const bins = Array.from({ length: 36 }, () => ({ weight: 0, L: 0, a: 0, b: 0 }));
    for (let y = Math.floor(height * 0.2); y < height * 0.8; y += 4) {
      for (let x = Math.floor(width * 0.2); x < width * 0.8; x += 4) {
        const i = (y * width + x) * 4;
        const [L, a, b] = toLab(data[i], data[i + 1], data[i + 2]);
        const C = Math.hypot(a, b);
        if (C < 18) continue;
        const bin = bins[Math.floor(((Math.atan2(b, a) / Math.PI + 1) * 18) % 36)];
        bin.weight += C; bin.L += L * C; bin.a += a * C; bin.b += b * C;
      }
    }
    const top = bins.reduce((best, bin) => (bin.weight > best.weight ? bin : best));
    if (!top.weight) return { base: "#222026", dark: true };
    const [L, a, b] = [top.L / top.weight, top.a / top.weight, top.b / top.weight];
    const fy = (L + 16) / 116;
    const [X, Y, Z] = [0.9505 * g(fy + a / 500), g(fy), 1.089 * g(fy - b / 200)];
    const rgb = [3.2406 * X - 1.5372 * Y - 0.4986 * Z, -0.9689 * X + 1.8758 * Y + 0.0415 * Z, 0.0557 * X - 0.204 * Y + 1.057 * Z];
    return { base: `#${rgb.map((v) => Math.round(enc(Math.min(1, Math.max(0, v)))).toString(16).padStart(2, "0")).join("")}`, tol: 25 };
  }

  const loaded = new Map();
  function load(src) {
    if (!loaded.has(src)) {
      loaded.set(src, new Promise((resolve, reject) => {
        const picture = new Image();
        if (/^https:/.test(src)) picture.crossOrigin = "anonymous";
        picture.onload = () => resolve(picture);
        picture.onerror = () => { loaded.delete(src); reject(new Error("Picture could not load")); };
        picture.src = src;
      }));
    }
    return loaded.get(src);
  }

  async function paint(src, tint, to) {
    const picture = await load(src);
    const scale = Math.min(1, 900 / (picture.naturalWidth || 600));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round((picture.naturalWidth || 600) * scale);
    canvas.height = Math.round((picture.naturalHeight || 800) * scale);
    const context = canvas.getContext("2d", { willReadFrequently: true });
    context.drawImage(picture, 0, 0, canvas.width, canvas.height);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
    context.putImageData(recolour(pixels, tint || guess(pixels), to), 0, 0);
    return canvas.toDataURL("image/jpeg", 0.88);
  }

  // Changes an <img> to the chosen colour. An empty colour brings the original back.
  async function show(img, tint, to) {
    img.dataset.original ||= img.currentSrc || img.src;
    const job = (img.tintJob = (img.tintJob || 0) + 1);
    if (!to) {
      img.src = img.dataset.original;
      return;
    }
    const url = await paint(img.dataset.original, tint, to);
    if (img.tintJob === job) {
      img.removeAttribute("srcset");
      img.src = url;
    }
  }

  root.Tint = { show, paint };
})(window);
