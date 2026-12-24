// The catalogue from the original Ishiloops page. Safe to run again: a product
// or category that already exists is never changed.
const fs = require("fs");
const path = require("path");
const { Category, Product } = require("./models");
const slugify = require("./slugify");
const tints = require("./tints.json");
const PALETTE = require("./palette");
const { TONES } = require("./art");

const CATEGORIES = [
  ["Flowers", "Bouquets, single stems and potted blooms", "bouquet", "rose"],
  ["Cardigans", "Patchwork, hearts and flowers to wear", "cardigan", "cream"],
  ["Toys", "Soft friends for desks, shelves and small hands", "bunny", "pink"],
  ["Bags", "Totes, handbags and crossbody bags", "tote", "yellow"],
  ["Accessories", "Small warm things", "gloves", "red"],
];

const CARE = {
  Flowers: "It needs no water or sunlight. Dust it gently with a soft brush.",
  Cardigans: "Contact us before ordering if you want a particular size.",
  Toys: "Crocheted and stuffed by hand, so each one's expression is slightly its own.",
  Bags: "Contact us before ordering if you want a longer strap or a lining.",
  Accessories: "Contact us before ordering if you want a particular size.",
};

// Written from the product photos.
const TEXT = {
  "Crochet Pansy Flower": "A hand-crocheted bunch of pansies.",
  "Pink Lily and Gerbera Bouquet": "A hand-crocheted bouquet of lilies and gerberas.",
  "Crochet Big Thai Rose": "One large hand-crocheted rose on a stem.",
  "Crochet Barbie Rose": "Slim stems of small hand-crocheted roses.",
  "Crochet Sun Flower": "A hand-crocheted sunflower on a stem.",
  "Crochet 5 Red Rose Bouquet": "Five hand-crocheted red roses, wrapped and tied as a bouquet.",
  "Open Tulip": "Opening tulips in deep and light blue, with long green leaves.",
  "Heart Plant": "A plump red heart growing from a little brown pot, with two green leaves.",
  "Valentine Pot": "A heart-shaped wreath of tiny red blooms, planted in a scalloped brown pot.",
  "Close Tulip": "Closed tulips in reds and pinks, stitched all over with tiny hearts.",
  "Flower Bouquet": "A blue and white bouquet with a lily, a tulip, small daisies and forget-me-nots.",
  "Flower Pot": "Cream and yellow roses with buds and dark leaves, set in a beige crocheted pot.",
  "Panda Bouquet": "A small panda sitting among pink and white roses, wrapped in black paper with a silver ribbon.",
  "Black and White Granny Square Cardigan": "An open cardigan of black, white and grey granny squares, edged in black.",
  "Pink Rosebud Cardigan": "A white V-neck cardigan scattered with raised pink rosebuds and green leaves.",
  "Cream Cardigan with Red Hearts": "A cream button-up cardigan with red hearts on the body and sleeves.",
  "Colourful Flower Cardigan": "A cream cardigan covered in raised flowers in blue, pink, orange and lilac.",
  "Romantic Heart Patch Cardigan": "A chunky cream cardigan with full sleeves, deep red hearts and red buttons.",
  "Crochet Daisy Flower Cardigan": "A bright blue cardigan with raised white daisies and brown buttons.",
  "Patchwork Panda Crochet Vest Cardigan": "A sleeveless V-neck vest in patchwork colours, with a panda, hearts and checks.",
  "Crochet Strawberry Cardigan": "White squares with little strawberries, checked red and white sleeves and a red scalloped edge.",
  "Colourful Granny Square Crochet Cardigan": "Many-coloured granny squares on white, with a pink border and yellow bobble trim.",
  "Crochet Poncho with Sunburst Patterns": "A pink poncho-style top with bright sunburst squares, striped hem and bobbles.",
  "Colourful Crochet Sweater with Heart Motifs": "A purple sweater with one blue and one pink sleeve, and heart squares at the hem and cuffs.",
  "Sky Cloud Crochet Cardigan": "A sky-blue open cardigan with puffy white clouds.",
  Bunny: "A cream bunny with long ears and red bows, holding a red heart.",
  "Crochet Cute Doll with Daisy": "A round pink friend holding a daisy taller than itself.",
  "Heart Stick": "A small stuffed red heart on a green stem.",
  "Cute Panda": "A palm-sized panda with open arms and pink cheeks.",
  "Crochet Purple Bird with Flower": "A round purple bird holding a white flower.",
  "Crochet Yellow Bird with Sun Flower": "A round yellow bird holding a sunflower.",
  "Crochet Blue Bird with Flower": "A round pale-blue bird holding a white daisy.",
  "Crochet Pink Bird with Tulip Flower": "A round pink bird holding a blue-violet tulip.",
  "Crochet Bunny in Red Hood": "A white bunny in a red hood, tied with a red bow.",
  "Crochet Duck Doll with Scarf": "A fluffy white duck with a colourful hat and a small pink bag.",
  "Blue Penguin Crochet Plush": "A tiny blue and white penguin that fits in your palm.",
  "Crochet Radha and Krishna": "Radha and Krishna as a pair, dressed with gold trim, beads, a flute and a peacock feather.",
  "Crochet Teddy Bear with Baby Doll": "A big soft beige animal carrying a small friend on its back.",
  "Crochet Pink Love Teddy": "A pink balloon-style dog stitched all over with small red hearts.",
  "Rose Purse": "A pink rose bag, layered petal by petal, on a pearl-bead handle.",
  "Crochet Frog Tote Bag": "A cream tote with a green frog on every square.",
  "Colourful Crochet Tote Bag": "A yellow-trimmed tote where every square is different: a frog, a daisy, a butterfly, a sunflower and more.",
  "Crochet Tote Bag with Frog and Stars": "A blue and cream tote with blushing frogs and white stars.",
  "Crochet Tote with Heart Motifs": "A red tote with nine cream squares, each holding a red heart.",
  "Crochet Tote Bag with Smiley Faces": "A cream tote with a yellow smiley on every square.",
  "Crochet Heart Tote Bag": "A roomy red tote with rows of cream squares and red hearts.",
  "Crochet Rose Handbag": "A layered pink rose handbag with a pearl-bead handle.",
  "Crochet Rose Handbag, Design 2": "A red, pink and cream rose handbag with a pearl-bead handle.",
  "Crochet Blue Flower Tote Bag": "A shoulder bag shaped like a six-petal flower in shaded blues, with a frilled edge.",
  "Red Crochet Crossbody Bag": "A red flap bag with two front pockets, white lace trim and a small bow.",
  Gloves: "Deep red fingerless gloves with a cream frill and a small heart on each hand.",
};

// name, price, MRP, drawing, tone, options (f = home page, c = clearance, d = saved as a draft)
const PRODUCTS = {
  Flowers: [
    ["Crochet Pansy Flower", 999, 3999, "flower", "purple", "fcd"],
    ["Pink Lily and Gerbera Bouquet", 1199, 3799, "bouquet", "pink", "fd"],
    ["Crochet Big Thai Rose", 299, 4499, "rose", "yellow", "fcd"],
    ["Crochet Barbie Rose", 499, 2999, "roses", "pink", "fd"],
    ["Crochet Sun Flower", 399, 3999, "sunflower", "yellow", "fcd"],
    ["Crochet 5 Red Rose Bouquet", 599, 3799, "bouquet", "red", "fd"],
    ["Open Tulip", 999, 4499, "tulips", "blue", "fc"],
    ["Heart Plant", 299, 2999, "heartpot", "red", "f"],
    ["Valentine Pot", 499, 3799, "heartpot", "rose", "f"],
    ["Close Tulip", 499, 2999, "tulips", "red", "f"],
    ["Flower Bouquet", 799, 2999, "bouquet", "blue", "f"],
    ["Flower Pot", 699, 2999, "pot", "yellow", "f"],
    ["Panda Bouquet", 599, 2999, "panda", "pink", "f"],
  ],
  Cardigans: [
    ["Black and White Granny Square Cardigan", 1499, 1549, "cardigan", "black", "c"],
    ["Pink Rosebud Cardigan", 1499, 3799, "cardigan", "green", ""],
    ["Cream Cardigan with Red Hearts", 1499, 4499, "cardigan", "cream", "c"],
    ["Colourful Flower Cardigan", 2449, 2999, "cardigan", "yellow", ""],
    ["Romantic Heart Patch Cardigan", 1399, 3999, "cardigan", "red", "c"],
    ["Crochet Daisy Flower Cardigan", 1399, 3999, "cardigan", "blue", "c"],
    ["Patchwork Panda Crochet Vest Cardigan", 999, 3799, "cardigan", "black", ""],
    ["Crochet Strawberry Cardigan", 1449, 4499, "cardigan", "pink", "c"],
    ["Colourful Granny Square Crochet Cardigan", 1449, 2999, "cardigan", "purple", ""],
    ["Crochet Poncho with Sunburst Patterns", 1049, 3999, "cardigan", "yellow", "c"],
    ["Colourful Crochet Sweater with Heart Motifs", 1399, 3999, "cardigan", "rose", "c"],
    ["Sky Cloud Crochet Cardigan", 1499, 3999, "cardigan", "blue", "fc"],
  ],
  Toys: [
    ["Bunny", 999, 3999, "bunny", "red", "fc"],
    ["Stitch Plushie", 599, 1549, "bear", "blue", "cd"],
    ["Crochet Cute Doll with Daisy", 499, 3799, "doll", "yellow", ""],
    ["Heart Stick", 149, 4499, "heart", "red", "c"],
    ["Harry Potter", 549, 2999, "doll", "red", "d"],
    ["Cute Panda", 299, 3999, "panda", "green", "c"],
    ["Crochet Purple Bird with Flower", 399, 3999, "bird", "purple", "c"],
    ["Crochet Yellow Bird with Sun Flower", 449, 3799, "bird", "yellow", ""],
    ["Crochet Blue Bird with Flower", 449, 4499, "bird", "blue", "c"],
    ["Crochet Pink Bird with Tulip Flower", 449, 2999, "bird", "pink", ""],
    ["Crochet Superhero Bat Doll", 499, 3999, "bear", "black", "cd"],
    ["Crochet Bunny in Red Hood", 349, 3999, "bunny", "rose", "c"],
    ["Crochet Duck Doll with Scarf", 599, 3999, "bird", "yellow", "c"],
    ["Blue Penguin Crochet Plush", 299, 3999, "bird", "blue", "c"],
    ["Crochet Radha and Krishna", 1349, 3999, "heart", "blue", "c"],
    ["Crochet Teddy Bear with Baby Doll", 499, 3999, "bear", "cream", "c"],
    ["Crochet Pink Love Teddy", 599, 3999, "bear", "pink", "c"],
  ],
  Bags: [
    ["Rose Purse", 899, 2999, "roundbag", "pink", "f"],
    ["Crochet Frog Tote Bag", 1199, 1199, "tote", "green", "c"],
    ["Colourful Crochet Tote Bag", 1099, 3799, "tote", "yellow", ""],
    ["Crochet Tote Bag with Frog and Stars", 1099, 4499, "tote", "blue", "c"],
    ["Crochet Tote with Heart Motifs", 1199, 2999, "tote", "red", ""],
    ["Crochet Tote Bag with Smiley Faces", 1199, 3999, "tote", "purple", "c"],
    ["Crochet Heart Tote Bag", 1199, 3999, "tote", "pink", "fc"],
    ["Crochet Rose Handbag", 599, 3799, "roundbag", "red", ""],
    ["Crochet Rose Handbag, Design 2", 599, 4499, "roundbag", "purple", "c"],
    ["Crochet Blue Flower Tote Bag", 699, 2999, "tote", "blue", ""],
    ["Red Crochet Crossbody Bag", 549, 3999, "roundbag", "rose", "c"],
  ],
  Accessories: [["Gloves", 499, 4499, "gloves", "red", "fc"]],
};

// The order of the first pieces on the original home page.
const HOME = ["Crochet Pansy Flower", "Pink Lily and Gerbera Bouquet", "Crochet Big Thai Rose", "Crochet Barbie Rose", "Crochet Sun Flower", "Crochet 5 Red Rose Bouquet", "Open Tulip", "Heart Plant", "Bunny", "Valentine Pot", "Gloves", "Close Tulip", "Flower Bouquet", "Flower Pot", "Rose Purse", "Panda Bouquet", "Sky Cloud Crochet Cardigan", "Crochet Heart Tote Bag"];

async function seed() {
  let added = 0;
  let position = 100;
  for (const [index, [name, blurb, art, tone]] of CATEGORIES.entries()) {
    const slug = slugify(name);
    await Category.updateOne({ slug }, { $setOnInsert: { name, slug, blurb, art, tone, order: index, isActive: true } }, { upsert: true });
    const category = await Category.findOne({ slug }).select("_id");
    for (const [title, price, mrp, motif, shade, flags] of PRODUCTS[name]) {
      const productSlug = slugify(title);
      position += 1;
      if (await Product.exists({ slug: productSlug })) continue;
      const home = HOME.indexOf(title);
      await Product.create({
        name: title,
        slug: productSlug,
        category: category._id,
        description: [TEXT[title], CARE[name]].filter(Boolean).join(" "),
        images: fs.existsSync(path.join(__dirname, "public/products", `${productSlug}.webp`)) ? [{ url: `/products/${productSlug}.webp`, publicId: "" }] : [],
        price,
        mrp: mrp > price ? mrp : 0,
        colours: PALETTE,
        customColour: true,
        tint: tints[productSlug] || { base: TONES[shade][0], tol: 25 },
        art: motif,
        tone: shade,
        featured: flags.includes("f"),
        clearance: flags.includes("c"),
        isActive: !flags.includes("d"),
        position: home >= 0 ? home : position,
      });
      added += 1;
    }
  }
  return added;
}

module.exports = { seed };

if (require.main === module) {
  require("dotenv").config();
  const mongoose = require("mongoose");
  mongoose
    .connect(process.env.ATLASDB_URL || process.env.ATLUSDB_URL)
    .then(seed)
    .then((added) => console.log(`Added ${added} products.`))
    .then(() => mongoose.disconnect())
    .catch((error) => {
      console.error(error.message);
      process.exit(1);
    });
}
