// Original stitched drawings shown until a real product photo is uploaded.
const TONES = {
  rose: ["#f43f5e", "#fda4af", "#fff1f2"],
  red: ["#c81e3a", "#f87185", "#fdeceb"],
  pink: ["#ec6a9c", "#fbcfe0", "#fdf0f5"],
  yellow: ["#f2a71b", "#fde08a", "#fdf6e3"],
  blue: ["#4f83cc", "#b9d5f3", "#eef4fb"],
  purple: ["#8b62c4", "#d9c6f0", "#f5f0fb"],
  green: ["#5d9455", "#c0dcb4", "#f0f6ec"],
  cream: ["#e3c9a0", "#fff8ea", "#f7efe1"],
  black: ["#3a3440", "#b8b0bd", "#f1eff2"],
};
const LEAF = "#6f9a5b";
const round = (n) => Math.round(n * 10) / 10;

function tools(main, light) {
  const stitched = (shape) => shape("") + shape("st");
  const ellipse = (x, y, rx, ry, fill, rotate = 0) =>
    stitched((mode) => `<ellipse cx="${round(x)}" cy="${round(y)}" rx="${rx}" ry="${ry}" fill="${mode ? "url(#st)" : fill}"${rotate ? ` transform="rotate(${round(rotate)} ${round(x)} ${round(y)})"` : ""}/>`);
  const path = (d, fill) => stitched((mode) => `<path d="${d}" fill="${mode ? "url(#st)" : fill}"/>`);
  const cord = (d, colour = LEAF, width = 11) => `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#000" stroke-opacity=".16" stroke-width="${width - 3}" stroke-dasharray="2 9"/>`;
  const leaf = (x, y, angle, size = 1) => `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${size})">${path("M0 0C22-34 66-38 104-6 70 26 24 26 0 0Z", LEAF)}</g>`;
  const flower = (x, y, size, petals = 6, colour = main, centre = "#f7c948") => {
    let out = "";
    for (let i = 0; i < petals; i += 1) {
      const angle = (i * 360) / petals - 90;
      const a = (angle * Math.PI) / 180;
      out += ellipse(x + Math.cos(a) * size * 0.58, y + Math.sin(a) * size * 0.58, round(size * 0.5), round(size * (petals > 9 ? 0.17 : 0.34)), i % 2 && petals < 9 ? light : colour, angle);
    }
    return out + ellipse(x, y, round(size * 0.27), round(size * 0.27), centre);
  };
  const rose = (x, y, size, colour = main) => {
    let out = "";
    [1, 0.76, 0.52, 0.3].forEach((scale, ring) => {
      const count = 8 - ring * 2;
      for (let i = 0; i < count; i += 1) {
        const a = ((i * 360) / count + ring * 24) * (Math.PI / 180);
        const r = size * scale * 0.62;
        out += ellipse(x + Math.cos(a) * r, y + Math.sin(a) * r, round(size * scale * 0.42), round(size * scale * 0.42), ring % 2 ? light : colour);
      }
    });
    return out + ellipse(x, y, round(size * 0.13), round(size * 0.13), colour);
  };
  const tulip = (x, y, size, tilt = 0, colour = main) => `<g transform="translate(${x} ${y}) rotate(${tilt}) scale(${size})">${path("M-44 38C-62-8-50-46-34-66-22-50-14-42 0-72 14-42 22-50 34-66 50-46 62-8 44 38 24 60-24 60-44 38Z", colour)}<path d="M-14 46C-28 6-18-34 0-70 18-34 28 6 14 46" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="4"/></g>`;
  const pot = () => path("M196 560H404L380 700C376 718 366 724 348 724H252C234 724 224 718 220 700Z", "#c08a57") + path("M182 526H418V574H182Z", "#d3a06e");
  const heart = (x, y, size, colour = main) => `<g transform="translate(${x} ${y}) scale(${size})">${path("M0 78C-92 22-104-34-72-64-44-88-12-74 0-42 12-74 44-88 72-64 104-34 92 22 0 78Z", colour)}</g>`;
  return { ellipse, path, cord, leaf, flower, rose, tulip, pot, heart };
}

function face(x, y, wide = 34) {
  return `<circle cx="${x - wide}" cy="${y}" r="8" fill="#33232b"/><circle cx="${x + wide}" cy="${y}" r="8" fill="#33232b"/><ellipse cx="${x - wide - 20}" cy="${y + 24}" rx="14" ry="9" fill="#f9899c" opacity=".55"/><ellipse cx="${x + wide + 20}" cy="${y + 24}" rx="14" ry="9" fill="#f9899c" opacity=".55"/><path d="M${x - 11} ${y + 20}q11 12 22 0" fill="none" stroke="#33232b" stroke-width="4" stroke-linecap="round"/>`;
}

const body = (t, colour, belly) => t.ellipse(214, 590, 34, 62, colour, 24) + t.ellipse(386, 590, 34, 62, colour, -24) + t.ellipse(244, 688, 46, 36, colour) + t.ellipse(356, 688, 46, 36, colour) + t.ellipse(300, 594, 104, 116, colour) + (belly ? t.ellipse(300, 610, 62, 76, belly) : "");

const MOTIFS = {
  flower: (t, main, light) => t.cord("M300 330Q292 520 306 740") + t.cord("M190 430Q230 560 300 720") + t.cord("M414 420Q380 560 306 720") + t.leaf(300, 600, -24) + t.leaf(300, 640, 204) + t.flower(190, 400, 92, 5, light, main) + t.flower(414, 390, 96, 5) + t.flower(300, 280, 124, 5),
  sunflower: (t) => t.cord("M300 330V750", LEAF, 14) + t.leaf(302, 590, -28, 1.25) + t.leaf(298, 640, 208, 1.25) + t.flower(300, 290, 178, 16, undefined, "#7a4a2b"),
  rose: (t) => t.cord("M300 360Q286 560 304 760", LEAF, 13) + t.leaf(296, 570, -30, 1.2) + t.leaf(298, 630, 212, 1.2) + t.rose(300, 290, 150),
  roses: (t, main, light) => t.cord("M190 330V750") + t.cord("M310 270V750") + t.cord("M424 360V750") + t.leaf(190, 520, -30, 0.8) + t.leaf(310, 600, 210, 0.8) + t.leaf(424, 580, -30, 0.8) + t.rose(190, 300, 78) + t.rose(310, 220, 88, light) + t.rose(424, 330, 76) + t.tulip(250, 440, 0.6, -16) + t.tulip(372, 470, 0.6, 16),
  tulips: (t, main, light) => [[180, 350, -20], [260, 270, -8], [350, 262, 8], [430, 344, 20], [300, 390, 0]].map(([x, y, tilt]) => t.cord(`M${x} ${y + 40}Q${(x + 300) / 2} 580 300 750`)).join("") + t.leaf(280, 640, 214, 1.3) + t.leaf(316, 640, -38, 1.3) + t.tulip(180, 340, 1.05, -20) + t.tulip(260, 250, 1.05, -8, light) + t.tulip(350, 244, 1.05, 8) + t.tulip(430, 334, 1.05, 20, light) + t.tulip(302, 384, 1.1),
  bouquet: (t, main, light) => t.leaf(180, 330, 220, 1.1) + t.leaf(420, 330, -40, 1.1) + t.tulip(220, 230, 0.9, -14, light) + t.tulip(390, 226, 0.9, 14) + t.path("M120 330 300 760 480 330 380 390 300 350 220 390Z", "#fff") + t.flower(196, 336, 74, 6) + t.flower(404, 336, 74, 6, light, main) + t.rose(300, 300, 88) + `<path d="M120 330 300 760 236 440Z" fill="${light}"/><path d="M480 330 300 760 364 440Z" fill="${light}"/>` + t.path("M236 440 300 760 364 440Q300 470 236 440Z", "#fffdf8") + t.path("M300 628C240 584 214 612 226 648 252 666 280 652 300 640 320 652 348 666 374 648 386 612 360 584 300 628Z", main),
  pot: (t) => t.cord("M300 560V330") + t.leaf(302, 480, -30) + t.leaf(298, 500, 210) + t.rose(300, 260, 96) + t.rose(210, 380, 66) + t.rose(396, 390, 66) + t.pot(),
  heartpot: (t) => t.cord("M300 560V360", LEAF, 13) + t.leaf(302, 500, -30, 1.1) + t.leaf(298, 510, 210, 1.1) + t.heart(300, 280, 1.7) + t.pot(),
  heart: (t) => t.cord("M300 380V740", "#d9a679", 16) + t.heart(300, 290, 2.1) + t.path("M300 470C250 436 230 460 240 488 262 502 284 492 300 482 316 492 338 502 360 488 370 460 350 436 300 470Z", "#fff"),
  bunny: (t, main, light) => t.ellipse(236, 230, 34, 104, light, -10) + t.ellipse(364, 230, 34, 104, light, 10) + t.ellipse(236, 240, 16, 72, main, -10) + t.ellipse(364, 240, 16, 72, main, 10) + body(t, light) + t.ellipse(300, 400, 126, 112, light) + face(300, 392) + t.heart(300, 584, 0.55),
  bear: (t, main, light) => t.ellipse(202, 300, 46, 46, main) + t.ellipse(398, 300, 46, 46, main) + body(t, main, light) + t.ellipse(300, 390, 132, 116, main) + t.ellipse(300, 424, 54, 40, light) + face(300, 384, 46),
  panda: (t) => t.ellipse(202, 300, 46, 46, "#38323d") + t.ellipse(398, 300, 46, 46, "#38323d") + body(t, "#38323d", "#fffaf2") + t.ellipse(300, 390, 132, 116, "#fffaf2") + t.ellipse(252, 388, 32, 38, "#38323d", 20) + t.ellipse(348, 388, 32, 38, "#38323d", -20) + `<circle cx="256" cy="386" r="9" fill="#fff"/><circle cx="344" cy="386" r="9" fill="#fff"/><path d="M289 428q11 12 22 0" fill="none" stroke="#33232b" stroke-width="5" stroke-linecap="round"/>`,
  bird: (t, main, light) => t.ellipse(300, 500, 156, 170, main) + t.ellipse(300, 556, 100, 108, light) + t.ellipse(150, 520, 40, 88, main, 16) + t.ellipse(450, 520, 40, 88, main, -16) + t.path("M274 424H326L300 460Z", "#f2a71b") + `<circle cx="244" cy="400" r="10" fill="#33232b"/><circle cx="356" cy="400" r="10" fill="#33232b"/>` + t.path("M246 660H284V690H236Z", "#f2a71b") + t.path("M316 660H354L364 690H316Z", "#f2a71b") + t.flower(300, 290, 62, 6, light, main),
  doll: (t, main, light) => t.ellipse(300, 360, 140, 128, "#7a4a35") + t.ellipse(180, 470, 34, 74, "#7a4a35") + t.ellipse(420, 470, 34, 74, "#7a4a35") + t.path("M236 500H364L430 710H170Z", main) + t.ellipse(300, 396, 106, 96, "#f6cfae") + face(300, 404) + t.flower(398, 280, 46, 6, light, "#f7c948") + t.path("M178 680H422L430 710H170Z", light),
  cardigan: (t, main, light) => {
    const spots = [[212, 330], [390, 330], [214, 440], [388, 440], [214, 550], [388, 550], [126, 420], [476, 420], [112, 520], [490, 520]];
    return t.path("M214 220 128 262 76 590 150 606 178 420 178 650H422V420L450 606 524 590 472 262 386 220 300 330Z", main) + t.path("M214 220 300 334 386 220 404 230 316 362V650H284V362L196 230Z", light) + spots.map(([x, y]) => t.flower(x, y, 30, 5, light, main)).join("") + [410, 490, 570].map((y) => `<circle cx="300" cy="${y}" r="9" fill="${main}"/>`).join("");
  },
  tote: (t, main, light) => t.cord("M204 420C204 130 396 130 396 420", main, 24) + t.path("M130 396H470L450 690Q448 712 426 712H174Q152 712 150 690Z", main) + [[164, 430], [258, 430], [352, 430], [164, 566], [258, 566], [352, 566]].map(([x, y], i) => t.path(`M${x} ${y}h84v116h-84Z`, i % 2 ? light : "#fffaf2") + (i % 2 ? t.heart(x + 42, y + 60, 0.34) : t.flower(x + 42, y + 58, 38, 6))).join(""),
  roundbag: (t) => `<path d="M170 430C170 110 430 110 430 430" fill="none" stroke="#f4e9dd" stroke-width="22" stroke-linecap="round" stroke-dasharray="1 25"/>` + t.rose(300, 510, 190),
  gloves: (t, main, light) => [[196, 430, -10], [410, 470, 12]].map(([x, y, tilt]) => `<g transform="translate(${x} ${y}) rotate(${tilt})">${t.path("M-74-90H74V150Q74 170 54 170H-54Q-74 170-74 150Z", main)}${t.path("M70 10C110-20 136 10 120 44L70 104Z", main)}${t.path("M-82-150H82V-84H-82Z", light)}${t.heart(0, 70, 0.4, light)}</g>`).join(""),
};

const cache = new Map();

function artSvg(motif, tone) {
  const name = Object.hasOwn(MOTIFS, motif) ? motif : "bouquet";
  const colours = Object.hasOwn(TONES, tone) ? tone : "rose";
  const key = `${name}-${colours}`;
  if (!cache.has(key)) {
    const [main, light, wall] = TONES[colours];
    const drawing = MOTIFS[name](tools(main, light), main, light);
    cache.set(
      key,
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800"><defs><pattern id="st" width="16" height="13" patternUnits="userSpaceOnUse"><path d="M2 2 8 11 14 2" fill="none" stroke="#000" stroke-opacity=".17" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M2-1 8 8 14-1" fill="none" stroke="#fff" stroke-opacity=".2" stroke-width="2"/></pattern></defs><path fill="${wall}" d="M0 0h600v800H0z"/><ellipse cx="300" cy="744" rx="190" ry="20" fill="${main}" opacity=".13"/>${drawing}</svg>`,
    );
  }
  return cache.get(key);
}

const artDataUri = (motif, tone) => `data:image/svg+xml;base64,${Buffer.from(artSvg(motif, tone)).toString("base64")}`;

module.exports = { TONES, artSvg, artDataUri, MOTIF_NAMES: Object.keys(MOTIFS), TONE_NAMES: Object.keys(TONES) };
