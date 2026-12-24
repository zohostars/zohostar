const fs = require("fs/promises");
const path = require("path");
const express = require("express");
const mongoose = require("mongoose");
const { isLoggedIn, isAdmin, verifyCsrfToken } = require("../middleware");
const { Category, Product, Order, Coupon, Review, Request, Subscriber } = require("./models");
const { GROUPS, getSettings, cleanSettings, saveSettings } = require("./settings");
const { MOTIF_NAMES, TONE_NAMES, TONES, artDataUri } = require("./art");
const PALETTE = require("./palette");
const cloud = require("./cloud");
const orders = require("./orders");
const razorpay = require("./razorpay");
const mail = require("./mail");
const slugify = require("./slugify");
const valid = require("./validate");
const { shopOrigin } = require("./host");
const { seed } = require("./seed");

const router = express.Router();
const BASE = "/admin/shop";

// The upload route reads its own body, but only after the administrator is checked.
router.post("/upload", isLoggedIn, isAdmin, verifyCsrfToken, express.raw({ type: ["image/jpeg", "image/png", "image/webp"], limit: "10mb" }), async (req, res) => {
  if (!cloud.isConfigured()) return res.status(503).json({ error: "Cloudinary is not set up on the server. Add CLOUD_NAME, CLOUD_API_KEY and CLOUD_API_SECRET." });
  if (!cloud.isImage(req.body)) return res.status(400).json({ error: "Choose a JPG, PNG or WebP picture." });
  try {
    res.json(await cloud.upload(req.body, "ishiloops"));
  } catch {
    res.status(502).json({ error: "Cloudinary didn't accept the picture. Try again." });
  }
});

router.use(verifyCsrfToken, isLoggedIn, isAdmin);
router.use((req, res, next) => {
  Object.assign(res.locals, {
    shopAdminPage: true,
    shopUrl: shopOrigin(),
    rs: (value) => `₹${Number(value).toLocaleString("en-IN")}`,
    thumb: (item, width = 200) => {
      const url = item.images?.[0]?.url || item.image;
      return url ? cloud.img(url, width) : artDataUri(item.art, item.tone);
    },
    statusNames: { pending_payment: "Waiting for payment", confirmed: "New", making: "Being made", shipped: "Shipped", delivered: "Delivered", cancelled: "Cancelled" },
    payNames: { pending: "Not paid", cod: "Cash on delivery", paid: "Paid", expired: "Not paid", refund_due: "Refund due", refunding: "Refund unclear", refunded: "Refunded" },
  });
  res.locals.meta = { ...res.locals.meta, title: "Ishiloops shop | Zohostar admin" };
  next();
});
router.param("id", (req, res, next, id) => {
  if (mongoose.isValidObjectId(id)) return next();
  req.flash("error", "That item could not be found.");
  res.redirect(BASE);
});

const text = valid.line;
const whole = (value, label, { min = 0, blank = 0 } = {}) => {
  const clean = text(value, 12).replace(/,/g, "");
  if (!clean) return blank;
  if (!/^\d{1,7}$/.test(clean) || Number(clean) < min) throw new Error(`${label}: enter a whole number${min ? ` of ${min} or more` : ""}.`);
  return Number(clean);
};
const parse = (value, fallback) => { try { return JSON.parse(value); } catch { return fallback; } };
const isPhoto = (url) => cloud.isOurs(url) || /^\/products\/[a-z0-9-]+\.webp$/.test(url);

/* Overview */
router.get("/", async (req, res) => {
  const since = new Date(Date.now() - 30 * 24 * 3600 * 1000);
  const [waiting, making, refunds, attention, products, noPhoto, lowStock, reviews, requests, sales, recent, settings] = await Promise.all([
    Order.countDocuments({ status: "confirmed" }),
    Order.countDocuments({ status: "making" }),
    Order.countDocuments({ paymentStatus: { $in: ["refund_due", "refunding"] } }),
    Order.find({ attention: { $nin: ["", null] } }).sort({ createdAt: -1 }).limit(10).lean(),
    Product.countDocuments(),
    Product.countDocuments({ images: { $size: 0 } }),
    Product.find({ isActive: true, stock: { $ne: null, $lte: 3 } }).sort({ stock: 1 }).limit(10).lean(),
    Review.countDocuments({ status: "pending" }),
    Request.countDocuments({ isDone: false }),
    Order.find({ paymentStatus: "paid", createdAt: { $gte: since } }).select("total").lean(),
    Order.find().sort({ createdAt: -1 }).limit(8).lean(),
    getSettings(),
  ]);
  res.render("admin/shop/home", {
    waiting, making, refunds, attention, products, noPhoto, lowStock, reviews, requests, recent,
    sales: { count: sales.length, total: sales.reduce((sum, order) => sum + order.total, 0) },
    checks: [
      [products > 0, "Products are loaded", `${BASE}/products`],
      [cloud.isConfigured(), "Cloudinary is connected, so you can upload photos", ""],
      [Boolean(process.env.BREVO_API_KEY), "Brevo is connected, so customers get order emails and sign-in codes", ""],
      [razorpay.isConfigured(), "Razorpay keys are added, so customers can pay online", ""],
      [Boolean(process.env.RAZORPAY_WEBHOOK_SECRET), "Razorpay webhook is set, so a payment is confirmed even if the customer closes the page", ""],
      [Boolean(settings.dispatchText), "Making and delivery time is written", `${BASE}/settings`],
      [settings.acceptOrders, "Website orders are switched on", `${BASE}/settings`],
    ],
    localPhotos: await Product.countDocuments({ "images.url": /^\/products\// }),
    canMove: cloud.isConfigured(),
  });
});

router.post("/seed", async (req, res) => {
  const added = await seed();
  req.flash("success", added ? `${added} products added from your original page.` : "All starter products are already here.");
  res.redirect(`${BASE}/products`);
});

let moving = false;
router.post("/move-photos", (req, res) => {
  if (!cloud.isConfigured()) req.flash("error", "Cloudinary is not set up on the server.");
  else if (!moving) {
    moving = true;
    movePhotos().catch((error) => console.error("Moving photos stopped:", error.message)).finally(() => (moving = false));
    req.flash("success", "Moving photos to Cloudinary. Reload this page in a minute to see how many are left.");
  }
  res.redirect(BASE);
});
async function movePhotos() {
  for (const product of await Product.find({ "images.url": /^\/products\// })) {
    for (const image of product.images) {
      if (!/^\/products\/[a-z0-9-]+\.webp$/.test(image.url)) continue;
      const moved = await cloud.upload(await fs.readFile(path.join(__dirname, "public", image.url)), "ishiloops");
      // Only this one field changes, so an edit made meanwhile is not lost.
      await Product.updateOne({ _id: product._id, "images.url": image.url }, { $set: { "images.$.url": moved.url, "images.$.publicId": moved.publicId } });
    }
  }
}

/* Products */
router.get("/products", async (req, res) => {
  const q = text(req.query.q, 60);
  const category = mongoose.isValidObjectId(req.query.category) ? String(req.query.category) : "";
  const show = ["live", "draft", "nophoto"].includes(req.query.show) ? req.query.show : "";
  const where = {
    ...(q ? { name: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i") } : {}),
    ...(category ? { category } : {}),
    ...(show === "live" ? { isActive: true } : show === "draft" ? { isActive: false } : show === "nophoto" ? { images: { $size: 0 } } : {}),
  };
  const [products, categories] = await Promise.all([Product.find(where).sort({ position: 1, _id: 1 }).limit(500).lean(), Category.find().sort({ order: 1 }).lean()]);
  res.render("admin/shop/products", { products, categories, q, category, show });
});

const productForm = async (res, product, status = 200, problem = "") =>
  res.status(status).render("admin/shop/product", { product, problem, categories: await Category.find().sort({ order: 1 }).lean(), motifs: MOTIF_NAMES, tones: TONE_NAMES, palette: PALETTE, canUpload: cloud.isConfigured() });

router.get("/products/new", (req, res) => productForm(res, { colours: PALETTE, customColour: true, sizes: [], details: [], images: [], isActive: true, stock: null, tint: null }));
router.get("/products/:id", async (req, res, next) => {
  const product = await Product.findById(req.params.id).lean();
  return product ? productForm(res, product) : next();
});

function cleanTint(raw) {
  const tint = parse(raw, null);
  if (!tint || !/^#[0-9a-f]{6}$/.test(tint.base || "")) return null;
  const box = Array.isArray(tint.box) && tint.box.length === 4 && tint.box.every((n) => typeof n === "number" && n >= 0 && n <= 1) ? tint.box : null;
  const min = Number(tint.min);
  return { base: tint.base, tol: Math.min(60, Math.max(5, Number(tint.tol) || 22)), ...(Number.isFinite(min) && min > 0 && min < 60 ? { min } : {}), ...(tint.dark === true ? { dark: true } : {}), ...(box ? { box } : {}) };
}

function readProduct(body) {
  const data = {
    name: text(body.name, 120),
    category: body.category,
    description: valid.block(body.description, 4000),
    keywords: text(body.keywords, 300),
    price: whole(body.price, "Price", { min: 1 }),
    mrp: whole(body.mrp, "MRP"),
    stock: whole(body.stock, "Stock", { blank: null }),
    sizes: [...new Set(text(body.sizes, 300).split(",").map((item) => item.trim().slice(0, 30)).filter(Boolean))].slice(0, 15),
    details: valid.block(body.details, 4000).split("\n").map((row) => /^([^:]{1,60}):\s*(.{1,300})$/.exec(row.trim())).filter(Boolean).map(([, label, value]) => ({ label: label.trim(), value: value.trim() })).slice(0, 20),
    colours: [],
    customColour: body.customColour === "on",
    images: [],
    tint: cleanTint(body.tint),
    art: MOTIF_NAMES.includes(body.art) ? body.art : "bouquet",
    tone: TONE_NAMES.includes(body.tone) ? body.tone : "rose",
    clearance: body.clearance === "on",
    featured: body.featured === "on",
    isActive: body.isActive === "on",
    position: whole(body.position, "Order on page", { blank: 500 }),
  };
  const colours = parse(body.colours, []);
  for (const colour of Array.isArray(colours) ? colours.slice(0, 30) : []) {
    const name = text(colour?.name, 40);
    const hex = String(colour?.hex || "").toLowerCase();
    if (!name || !/^#[0-9a-f]{6}$/.test(hex)) throw new Error("Give every colour a name.");
    if (/^custom /i.test(name) || data.colours.some((item) => item.name === name)) throw new Error(`Use a different name for the colour “${name}”.`);
    data.colours.push({ name, hex, image: isPhoto(colour.image || "") ? colour.image : "" });
  }
  const images = parse(body.images, []);
  data.images = (Array.isArray(images) ? images : []).filter((image) => isPhoto(image?.url)).slice(0, 10).map((image) => ({ url: image.url, publicId: text(image.publicId, 200) }));
  if (!data.images.length && !data.tint) data.tint = { base: TONES[data.tone][0], tol: 25 };
  if (!data.name) throw new Error("Enter the product name.");
  if (!data.price) throw new Error("Enter the price.");
  if (data.mrp && data.mrp < data.price) throw new Error("The MRP can't be lower than the price. Leave it empty if there is no discount.");
  return data;
}

async function freeSlug(name, id) {
  const base = slugify(name) || "piece";
  for (let n = 1; ; n += 1) {
    const slug = n === 1 ? base : `${base}-${n}`;
    if (!(await Product.exists({ slug, _id: { $ne: id } }))) return slug;
  }
}

async function saveProduct(req, res) {
  const { id } = req.params;
  let data;
  try {
    data = readProduct(req.body);
    if (!mongoose.isValidObjectId(data.category) || !(await Category.exists({ _id: data.category }))) throw new Error("Choose a category.");
  } catch (error) {
    const typed = { ...req.body, _id: id, images: parse(req.body.images, []), colours: parse(req.body.colours, []), tint: parse(req.body.tint, null), sizes: String(req.body.sizes || "").split(","), detailsText: req.body.details, details: [], customColour: req.body.customColour === "on", clearance: req.body.clearance === "on", featured: req.body.featured === "on", isActive: req.body.isActive === "on" };
    return productForm(res, typed, 400, error.message);
  }
  if (id) {
    // The web address stays the same, so old links and search results keep working.
    const saved = await Product.findByIdAndUpdate(id, { $set: data }, { runValidators: true });
    if (!saved) {
      req.flash("error", "That product no longer exists.");
      return res.redirect(`${BASE}/products`);
    }
  } else await Product.create({ ...data, slug: await freeSlug(data.name) });
  req.flash("success", `${data.name} is saved.`);
  res.redirect(`${BASE}/products`);
}
router.post("/products", saveProduct);
router.post("/products/:id", saveProduct);

router.post("/products/:id/photo", async (req, res) => {
  const { url, publicId } = req.body || {};
  if (!cloud.isOurs(url)) return res.status(400).json({ error: "Upload the photo again." });
  // A new first photo has different colours, so the old colour setting no longer fits.
  await Product.updateOne({ _id: req.params.id }, { $push: { images: { $each: [{ url, publicId: text(publicId, 200) }], $position: 0 } }, $set: { tint: null } });
  res.json({ ok: true });
});
router.post("/products/:id/live", async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (product) {
    product.isActive = !product.isActive;
    await product.save();
    req.flash("success", `${product.name} is ${product.isActive ? "live" : "hidden"}.`);
  }
  res.redirect(`${BASE}/products`);
});
router.post("/products/:id/delete", async (req, res) => {
  const gone = await Product.findOneAndDelete({ _id: req.params.id, isActive: false });
  req.flash(gone ? "success" : "error", gone ? `${gone.name} is deleted.` : "Hide the product first, then delete it.");
  res.redirect(`${BASE}/products`);
});

/* Categories */
router.get("/categories", async (req, res) => {
  const list = await Category.find().sort({ order: 1 }).lean();
  const counts = await Promise.all(list.map((item) => Product.countDocuments({ category: item._id })));
  res.render("admin/shop/categories", { list: list.map((item, index) => ({ ...item, count: counts[index] })) });
});
async function saveCategory(req, res) {
  const data = { name: text(req.body.name, 60), blurb: text(req.body.blurb, 200), order: whole(req.body.order, "Order"), isActive: req.body.isActive === "on" };
  if (!data.name) throw new Error("Enter the category name.");
  if (req.params.id) await Category.updateOne({ _id: req.params.id }, { $set: data });
  else {
    const slug = slugify(data.name) || "category";
    if (await Category.exists({ slug })) throw new Error("A category with this name already exists.");
    await Category.create({ ...data, slug });
  }
  req.flash("success", `${data.name} is saved.`);
}
const guarded = (work, back) => async (req, res) => {
  try {
    await work(req, res);
  } catch (error) {
    if (error.name?.startsWith("Mongo")) throw error;
    req.flash("error", error.message);
  }
  res.redirect(typeof back === "function" ? back(req) : back);
};
router.post("/categories", guarded(saveCategory, `${BASE}/categories`));
router.post("/categories/:id", guarded(saveCategory, `${BASE}/categories`));
router.post("/categories/:id/delete", guarded(async (req) => {
  if (await Product.exists({ category: req.params.id })) throw new Error("Move or delete this category's products first.");
  await Category.deleteOne({ _id: req.params.id });
  req.flash("success", "Category deleted.");
}, `${BASE}/categories`));

/* Orders */
router.get("/orders", async (req, res) => {
  const status = ["pending_payment", "confirmed", "making", "shipped", "delivered", "cancelled", "refund"].includes(req.query.status) ? req.query.status : "";
  const q = text(req.query.q, 80);
  const where = status === "refund" ? { paymentStatus: { $in: ["refund_due", "refunding"] } } : status ? { status } : {};
  if (q) where.$or = [{ number: q.toUpperCase() }, { email: q.toLowerCase() }, { "address.phone": valid.phone(q) || q }];
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const total = await Order.countDocuments(where);
  res.render("admin/shop/orders", { list: await Order.find(where).sort({ createdAt: -1 }).skip((page - 1) * 50).limit(50).lean(), status, q, page, pages: Math.max(1, Math.ceil(total / 50)) });
});
router.get("/orders.csv", async (req, res) => {
  // A leading quote mark stops a spreadsheet from running customer text as a formula.
  const cell = (value) => `"${String(value ?? "").replace(/^([=+\-@\t\r])/, "'$1").replace(/"/g, '""')}"`;
  const list = await Order.find().sort({ createdAt: -1 }).limit(20000).lean();
  const rows = list.map((o) => [o.number, new Date(o.createdAt.getTime() + 19800000).toISOString().slice(0, 16).replace("T", " "), o.status, o.method, o.paymentStatus, o.address.name, o.address.phone, o.email, [o.address.line1, o.address.line2, o.address.city, o.address.state, o.address.pincode].filter(Boolean).join(", "), o.items.map((i) => `${i.name}${i.colour ? ` (${i.colour})` : ""}${i.size ? ` ${i.size}` : ""} x${i.qty}`).join("; "), o.subtotal, o.discount, o.coupon, o.shipping, o.codFee, o.total, o.razorpayPaymentId, o.courier, o.trackingNumber]);
  const head = ["Order", "Date (IST)", "Status", "Method", "Payment", "Name", "Phone", "Email", "Address", "Items", "Items total", "Discount", "Coupon", "Delivery", "COD charge", "Total", "Razorpay payment", "Courier", "Tracking"];
  res.set({ "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="ishiloops-orders.csv"', "Cache-Control": "no-store" });
  res.send(`\ufeff${[head, ...rows].map((row) => row.map(cell).join(",")).join("\r\n")}`);
});
router.get("/subscribers.csv", async (req, res) => {
  const list = await Subscriber.find().sort({ createdAt: -1 }).lean();
  res.set({ "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="ishiloops-newsletter.csv"', "Cache-Control": "no-store" });
  res.send(["Email,Joined", ...list.map((item) => `${/^[=+\-@]/.test(item.email) ? "'" : ""}${item.email.replace(/,/g, "")},${item.createdAt.toISOString().slice(0, 10)}`)].join("\r\n"));
});
router.get("/orders/:id", async (req, res, next) => {
  const order = await Order.findById(req.params.id).lean();
  return order ? res.render("admin/shop/order", { order, canRefund: razorpay.isConfigured() }) : next();
});

const toOrder = (req) => `${BASE}/orders/${req.params.id}`;
const NEXT = { confirmed: ["making", "shipped"], making: ["shipped"], shipped: ["delivered"] };
router.post("/orders/:id/status", guarded(async (req) => {
  const order = await Order.findById(req.params.id);
  const to = req.body.status;
  if (!order || !NEXT[order.status]?.includes(to)) throw new Error("This order has already changed. Check its status and try again.");
  const set = { status: to };
  if (to === "shipped") {
    Object.assign(set, { courier: text(req.body.courier, 80), trackingNumber: text(req.body.trackingNumber, 80), trackingUrl: /^https:\/\/[^\s"'<>]+$/.test(req.body.trackingUrl || "") ? req.body.trackingUrl.slice(0, 500) : "" });
    if (req.body.trackingUrl && !set.trackingUrl) throw new Error("The tracking link must start with https://");
  }
  if (to === "delivered" && order.method === "cod") set.paymentStatus = "paid";
  const saved = await Order.findOneAndUpdate({ _id: order._id, status: order.status }, { $set: set, $push: { timeline: orders.event(to) } }, { new: true });
  if (!saved) throw new Error("This order has just changed. Check its status and try again.");
  mail.orderUpdate(saved);
  req.flash("success", "Order updated. The customer gets an email.");
}, toOrder));
router.post("/orders/:id/cancel", guarded(async (req) => {
  const order = await Order.findById(req.params.id);
  const cancelled = order && (await orders.cancelOrder(order, { by: "Ishiloops", from: ["pending_payment", "confirmed", "making", "shipped"] }));
  if (!cancelled) throw new Error("This order can't be cancelled now.");
  mail.orderUpdate(cancelled);
  req.flash("success", cancelled.paymentStatus === "refund_due" ? "Order cancelled. Now send the refund below." : "Order cancelled.");
}, toOrder));
router.post("/orders/:id/refund", guarded(async (req) => {
  const refunded = await orders.refundOrder(req.params.id);
  mail.refunded(refunded);
  req.flash("success", `${refunded.number}: refund sent through Razorpay.`);
}, toOrder));
router.post("/orders/:id/noted", guarded(async (req) => {
  await Order.updateOne({ _id: req.params.id }, { $set: { attention: "" } });
}, toOrder));

/* Coupons */
router.get("/coupons", async (req, res) => res.render("admin/shop/coupons", { list: await Coupon.find().sort({ createdAt: -1 }).lean() }));
router.post("/coupons", guarded(async (req) => {
  const code = text(req.body.code, 20).toUpperCase();
  if (!/^[A-Z0-9]{3,20}$/.test(code)) throw new Error("Use 3 to 20 letters and numbers for the code.");
  if (await Coupon.exists({ code })) throw new Error("This code already exists.");
  const type = req.body.type === "flat" ? "flat" : "percent";
  const value = whole(req.body.value, "Discount", { min: 1 });
  if (!value || (type === "percent" && value > 90)) throw new Error("Enter a discount from 1 to 90 percent, or an amount in rupees.");
  const day = /^\d{4}-\d\d-\d\d$/.test(req.body.expiresAt || "") ? new Date(`${req.body.expiresAt}T23:59:59+05:30`) : undefined;
  await Coupon.create({ code, type, value, maxDiscount: whole(req.body.maxDiscount, "Largest discount"), minOrder: whole(req.body.minOrder, "Smallest order"), usageLimit: whole(req.body.usageLimit, "Number of uses"), expiresAt: day });
  req.flash("success", `${code} is ready to use.`);
}, `${BASE}/coupons`));
router.post("/coupons/:id/toggle", guarded(async (req) => {
  const coupon = await Coupon.findById(req.params.id);
  if (coupon) { coupon.isActive = !coupon.isActive; await coupon.save(); }
}, `${BASE}/coupons`));

/* Reviews and requests */
router.get("/reviews", async (req, res) => res.render("admin/shop/reviews", { list: await Review.find().sort({ createdAt: -1 }).limit(200).populate("product", "name slug").lean() }));
router.post("/reviews/:id", guarded(async (req) => {
  const to = req.body.status === "approved" ? "approved" : "hidden";
  const before = await Review.findOneAndUpdate({ _id: req.params.id, status: { $ne: to } }, { $set: { status: to } });
  // Only a real change moves the product's rating.
  const step = !before ? 0 : to === "approved" ? 1 : before.status === "approved" ? -1 : 0;
  if (step) await Product.updateOne({ _id: before.product }, { $inc: { ratingSum: step * before.rating, ratingCount: step } });
}, `${BASE}/reviews`));
router.get("/requests", async (req, res) => res.render("admin/shop/requests", { subscribers: await Subscriber.countDocuments(), list: await Request.find().sort({ isDone: 1, createdAt: -1 }).limit(200).lean(), small: (url) => cloud.img(url, 300) }));
router.post("/requests/:id", guarded(async (req) => {
  await Request.updateOne({ _id: req.params.id }, { $set: { isDone: req.body.done === "1" } });
}, `${BASE}/requests`));

/* Settings */
router.get("/settings", async (req, res) => res.render("admin/shop/settings", { groups: GROUPS, values: await getSettings(), problem: "", canUpload: cloud.isConfigured() }));
router.post("/settings", async (req, res) => {
  try {
    await saveSettings(cleanSettings(req.body));
  } catch (error) {
    if (error.name?.startsWith("Mongo")) throw error;
    return res.status(400).render("admin/shop/settings", { groups: GROUPS, values: { ...(await getSettings()), ...req.body }, problem: error.message, canUpload: cloud.isConfigured() });
  }
  req.flash("success", "Shop settings saved. The website shows them within a few seconds.");
  res.redirect(`${BASE}/settings`);
});

module.exports = router;
