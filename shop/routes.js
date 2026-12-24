const crypto = require("crypto");
const express = require("express");
const mongoose = require("mongoose");
const { rateLimit } = require("express-rate-limit");
const { verifyCsrfToken } = require("../middleware");
const { Category, Product, Order, Review, Customer, Request, Subscriber } = require("./models");
const { MAX_QTY, makeLine, addLine, lineKey, findCoupon, priceCart } = require("./cart");
const orders = require("./orders");
const razorpay = require("./razorpay");
const cloud = require("./cloud");
const mail = require("./mail");
const valid = require("./validate");
const { shopOrigin } = require("./host");

const router = express.Router();
const PAGE_SIZE = 20;
const wantsJson = (req) => Boolean(req.is("application/json"));

const limit = (max, minutes, message) =>
  rateLimit({
    windowMs: minutes * 60000,
    limit: max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => (wantsJson(req) || req.path.endsWith("/upload") ? res.status(429).json({ error: message }) : res.status(429).render("error", { statusCode: 429, message, noindex: true })),
  });

router.use(verifyCsrfToken);

/* ---------- Browsing ---------- */

router.get("/", async (req, res) => {
  const active = res.locals.categories.map((category) => category._id);
  let products = await Product.find({ isActive: true, featured: true, category: { $in: active } }).sort({ position: 1, _id: 1 }).limit(24).lean();
  if (!products.length) products = await Product.find({ isActive: true, category: { $in: active } }).sort({ createdAt: -1 }).limit(20).lean();
  const rows = await Promise.all(res.locals.categories.map(async (category) => ({ category, items: await Product.find({ isActive: true, category: category._id }).sort({ position: 1, _id: 1 }).limit(12).lean() })));
  const praise = await Review.find({ status: "approved", rating: { $gte: 1 }, text: { $ne: "" } }).sort({ createdAt: -1 }).limit(10).populate("product", "name slug").lean();
  res.render("pages/home", {
    products, rows, praise: praise.filter((review) => review.product),
    structured: { "@context": "https://schema.org", "@type": "Store", name: "Ishiloops", url: shopOrigin(), telephone: `+${res.locals.shop.whatsapp}`, email: res.locals.shop.email },
  });
});

const SORTS = {
  popular: ["Most loved", { sold: -1, position: 1, _id: 1 }],
  new: ["Newest", { createdAt: -1, _id: 1 }],
  low: ["Price: low to high", { price: 1, _id: 1 }],
  high: ["Price: high to low", { price: -1, _id: 1 }],
};

async function listing(req, res, { category = null }) {
  const text = (key) => (typeof req.query[key] === "string" ? req.query[key].trim().slice(0, 80) : "");
  const filters = { q: text("q"), sort: Object.hasOwn(SORTS, text("sort")) ? text("sort") : "", min: /^\d{1,6}$/.test(text("min")) ? text("min") : "", max: /^\d{1,6}$/.test(text("max")) ? text("max") : "", stock: text("stock") === "1" ? "1" : "", clearance: text("clearance") === "1" ? "1" : "" };
  const where = { isActive: true, category: category ? category._id : { $in: res.locals.categories.map((item) => item._id) } };
  const and = [];
  for (const word of filters.q.split(/\s+/).filter(Boolean).slice(0, 6)) {
    const pattern = new RegExp(word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    const inCategory = res.locals.categories.filter((item) => pattern.test(item.name)).map((item) => item._id);
    and.push({ $or: [{ name: pattern }, { keywords: pattern }, { category: { $in: inCategory } }] });
  }
  if (filters.min || filters.max) where.price = { ...(filters.min ? { $gte: Number(filters.min) } : {}), ...(filters.max ? { $lte: Number(filters.max) } : {}) };
  if (filters.stock) and.push({ $or: [{ stock: null }, { stock: { $gt: 0 } }] });
  if (filters.clearance) where.clearance = true;
  if (and.length) where.$and = and;
  const total = await Product.countDocuments(where);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(Math.max(1, Number.parseInt(text("page"), 10) || 1), pages);
  const products = await Product.find(where).sort(filters.sort ? SORTS[filters.sort][1] : { position: 1, _id: 1 }).skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE).lean();
  const link = (changes) => {
    const params = new URLSearchParams(Object.entries({ ...filters, page: "", ...changes }).filter(([, value]) => value));
    return `${req.path}${params.size ? `?${params}` : ""}`;
  };
  res.render("pages/list", {
    category, products, total, page, pages, filters, link, sorts: SORTS,
    query: filters.q,
    title: category ? `Handmade crochet ${category.name.toLowerCase()} | Ishiloops` : filters.q ? `Results for ${filters.q} | Ishiloops` : "All handmade crochet | Ishiloops",
    description: category ? `${category.blurb}. Handmade crochet ${category.name.toLowerCase()} from Ishiloops.` : res.locals.description,
    noindex: Boolean(filters.q || filters.min || filters.max || filters.sort || filters.stock),
  });
}

router.get("/shop", (req, res) => listing(req, res, {}));
router.get("/c/:slug", (req, res, next) => {
  const category = res.locals.categories.find((item) => item.slug === req.params.slug);
  return category ? listing(req, res, { category }) : next();
});

router.get("/p/:slug", async (req, res, next) => {
  const product = await Product.findOne({ slug: req.params.slug, isActive: true }).lean();
  const category = product && res.locals.categories.find((item) => String(item._id) === String(product.category));
  if (!category) return next();
  const [reviews, related] = await Promise.all([
    Review.find({ product: product._id, status: "approved" }).sort({ createdAt: -1 }).limit(30).lean(),
    Product.find({ category: category._id, isActive: true, _id: { $ne: product._id } }).sort({ sold: -1, position: 1 }).limit(4).lean(),
  ]);
  const rating = product.ratingCount ? product.ratingSum / product.ratingCount : 0;
  const image = product.images[0]?.url ? cloud.img(product.images[0].url, 1200) : "";
  res.render("pages/product", {
    product, category, reviews, related, rating,
    title: `${product.name} | Ishiloops`,
    description: product.description.replace(/\s+/g, " ").slice(0, 155) || res.locals.description,
    image,
    structured: {
      "@context": "https://schema.org", "@type": "Product", name: product.name, description: product.description, ...(image ? { image: product.images.map((item) => item.url) } : {}),
      brand: { "@type": "Brand", name: "Ishiloops" },
      offers: { "@type": "Offer", url: `${shopOrigin()}/p/${product.slug}`, priceCurrency: "INR", price: product.price, availability: `https://schema.org/${product.stock === null ? "MadeToOrder" : product.stock ? "InStock" : "OutOfStock"}` },
      ...(product.ratingCount ? { aggregateRating: { "@type": "AggregateRating", ratingValue: rating.toFixed(1), reviewCount: product.ratingCount } } : {}),
    },
  });
});

/* ---------- Bag and wishlist ---------- */

const bagPrice = (req, res, method) => priceCart(req.session.cart, { couponCode: req.session.coupon, method, settings: res.locals.shop });

router.get("/bag", async (req, res) => {
  const bag = await bagPrice(req, res);
  if (bag.couponError) {
    delete req.session.coupon;
    res.locals.problem ||= bag.couponError;
  }
  res.render("pages/bag", { bag, maxQty: MAX_QTY, title: "Your bag | Ishiloops", noindex: true });
});

router.post("/bag/add", async (req, res) => {
  try {
    const { line, product } = await makeLine(req.body);
    if (req.body.buy === "1") {
      req.session.buyNow = [line];
      return wantsJson(req) ? res.json({ go: "/checkout?buy=1" }) : res.redirect("/checkout?buy=1");
    }
    addLine(req.session.cart, line);
    const count = req.session.cart.reduce((sum, item) => sum + item.qty, 0);
    if (wantsJson(req)) return res.json({ count, message: `${product.name} is in your bag.` });
    req.flash("notice", `${product.name} is in your bag.`);
    res.redirect("/bag");
  } catch (error) {
    // A card can't show options, so go to the page that can.
    const target = error.product ? `/p/${error.product.slug}` : "/bag";
    if (wantsJson(req)) return res.status(400).json({ error: error.message, ...(error.product && req.body.card ? { go: target } : {}) });
    req.flash("problem", error.message);
    res.redirect(target);
  }
});

router.post("/bag/update", (req, res) => {
  const qty = Number(req.body.qty);
  req.session.cart = req.session.cart.flatMap((line) => {
    if (lineKey(line) !== req.body.key) return [line];
    return Number.isInteger(qty) && qty > 0 ? [{ ...line, qty: Math.min(qty, MAX_QTY) }] : [];
  });
  res.redirect("/bag");
});

const couponLimiter = limit(20, 15, "Too many coupon attempts. Wait a few minutes and try again.");
router.post("/bag/coupon", couponLimiter, async (req, res) => {
  const back = req.body.back === "checkout" ? "/checkout" : req.body.back === "buy" ? "/checkout?buy=1" : "/bag";
  if (req.body.remove) {
    delete req.session.coupon;
    return res.redirect(back);
  }
  try {
    const cart = req.body.back === "buy" ? req.session.buyNow || [] : req.session.cart;
    const { subtotal } = await priceCart(cart, { settings: res.locals.shop });
    req.session.coupon = (await findCoupon(req.body.code, subtotal)).code;
    req.flash("notice", `Coupon ${req.session.coupon} applied.`);
  } catch (error) {
    req.flash("problem", error.message);
  }
  res.redirect(back);
});

router.get("/wishlist", async (req, res) => {
  const found = await Product.find({ _id: { $in: req.wishlist.filter((id) => mongoose.isValidObjectId(id)) }, isActive: true }).lean();
  const products = req.wishlist.map((id) => found.find((item) => String(item._id) === id)).filter(Boolean);
  res.render("pages/wishlist", { products, title: "Your wishlist | Ishiloops", noindex: true });
});

router.post("/wishlist", async (req, res) => {
  const id = String(req.body.id || "");
  if (!mongoose.isValidObjectId(id)) return res.status(400).json({ error: "This piece is no longer available." });
  const has = req.wishlist.includes(id);
  const list = has ? req.wishlist.filter((item) => item !== id) : [...req.wishlist, id].slice(-100);
  if (req.customer) await Customer.updateOne({ _id: req.customer._id }, { $set: { wishlist: list } });
  else req.session.wishlist = list;
  if (wantsJson(req)) return res.json({ saved: !has, count: list.length });
  res.redirect("/wishlist");
});

/* ---------- Checkout and payment ---------- */

const checkoutCart = (req, buy) => (buy ? req.session.buyNow || [] : req.session.cart);

function methodsFor(settings) {
  return [...(razorpay.isConfigured() ? ["online"] : []), ...(settings.codEnabled ? ["cod"] : [])];
}

router.get("/checkout", async (req, res) => {
  const buy = req.query.buy === "1";
  const cart = checkoutCart(req, buy);
  if (!cart.length) return res.redirect("/bag");
  const methods = methodsFor(res.locals.shop);
  const method = methods[0] || "";
  const bag = await priceCart(cart, { couponCode: req.session.coupon, method, settings: res.locals.shop });
  if (bag.hasProblem && !buy) return res.redirect("/bag");
  const saved = req.customer?.addresses || [];
  res.render("pages/checkout", {
    bag, buy, methods, method, saved, states: valid.STATES,
    form: saved[0] ? saved[0].toObject() : { name: req.customer?.name || "", phone: req.customer?.phone || "" },
    title: "Checkout | Ishiloops", noindex: true, pageScript: "checkout.js",
  });
});

const placeLimiter = limit(12, 15, "Too many order attempts. Wait 15 minutes and try again, or message us on WhatsApp.");
router.post("/checkout/place", placeLimiter, async (req, res) => {
  const settings = res.locals.shop;
  if (!settings.acceptOrders) return res.status(409).json({ error: "Website orders are not open yet. Message us on WhatsApp to order." });
  const body = req.body || {};
  const { value: address, errors } = valid.address(body);
  const email = valid.email(body.email) || (req.customer ? req.customer.email : "");
  if (!email) errors.email = "Enter a valid email address for your order updates.";
  if (Object.keys(errors).length) return res.status(400).json({ error: "Check the highlighted details.", errors });
  const method = methodsFor(settings).includes(body.method) ? body.method : "";
  if (!method) return res.status(400).json({ error: "Choose how you want to pay." });
  const buy = body.buy === "1";
  const priced = await priceCart(checkoutCart(req, buy), { couponCode: req.session.coupon, method, settings });
  if (!priced.lines.length) return res.status(409).json({ error: "Your bag is empty.", go: "/bag" });
  if (priced.hasProblem) return res.status(409).json({ error: priced.lines.find((line) => line.problem).problem });
  if (priced.couponError) {
    delete req.session.coupon;
    return res.status(409).json({ error: `${priced.couponError} The page will reload with the new total.`, reload: true });
  }
  // The customer must see the exact amount before ordering.
  if (Number(body.shownTotal) !== priced.total) return res.status(409).json({ error: "A price has changed. The page will reload with the new total.", reload: true });

  let order;
  try {
    order = await orders.placeOrder({ priced, email, address, note: valid.block(body.note, 500), method });
  } catch (error) {
    if (error.name === "ValidationError" || error.name?.startsWith("Mongo")) throw error;
    return res.status(409).json({ error: error.message });
  }
  if (req.customer) {
    const same = (item) => item.pincode === address.pincode && item.line1.toLowerCase() === address.line1.toLowerCase() && item.name === address.name;
    const rest = req.customer.addresses.filter((item) => !same(item)).slice(0, 4);
    req.customer.addresses = [address, ...rest];
    req.customer.name ||= address.name;
    req.customer.phone ||= address.phone;
    await req.customer.save();
  }
  delete req.session.coupon;
  if (method === "cod") emptyBag(req, buy);
  else req.session.paying = { order: order.token, buy };
  res.json({ go: `/o/${order.token}`, pay: method === "online" ? payDetails(order) : null });
});

function emptyBag(req, buy) {
  if (buy) delete req.session.buyNow;
  else req.session.cart = [];
}

const payDetails = (order) => ({
  key: razorpay.keyId(),
  order_id: order.razorpayOrderId,
  amount: order.total * 100,
  currency: "INR",
  name: "Ishiloops",
  description: `Order ${order.number}`,
  prefill: { name: order.address.name, email: order.email, contact: `+91${order.address.phone}` },
  theme: { color: "#e11d48" },
});

router.post("/payment/verify", limit(40, 15, "Too many attempts. Your payment is safe. Open your order page in a few minutes."), async (req, res) => {
  const orderId = String(req.body?.razorpay_order_id || "");
  const paymentId = String(req.body?.razorpay_payment_id || "");
  if (!razorpay.validCheckoutSignature(orderId, paymentId, String(req.body?.razorpay_signature || ""))) {
    return res.status(400).json({ error: "This payment couldn't be checked. If money was taken, contact us with your order number." });
  }
  const order = await Order.findOne({ razorpayOrderId: orderId });
  if (!order) return res.status(404).json({ error: "We can't find this order." });
  if (req.session.paying?.order === order.token) {
    emptyBag(req, req.session.paying.buy);
    delete req.session.paying;
  }
  try {
    await orders.confirmPayment(orderId, paymentId);
  } catch (error) {
    // The webhook or the next order check will finish this; the order page says so.
    console.error(`Payment check for ${order.number} is waiting:`, error.message);
  }
  res.json({ go: `/o/${order.token}` });
});

async function webhook(req, res) {
  if (!Buffer.isBuffer(req.body) || !razorpay.validWebhookSignature(req.body, req.get("X-Razorpay-Signature") || "")) return res.status(400).end();
  let data;
  try {
    data = JSON.parse(req.body.toString("utf8"));
  } catch {
    return res.status(400).end();
  }
  const payment = data.payload?.payment?.entity;
  if (["payment.captured", "order.paid"].includes(data.event) && payment?.order_id) {
    const known = await Order.exists({ razorpayOrderId: payment.order_id });
    // Fetching the payment again also protects against an old event being replayed.
    if (known) await orders.confirmPayment(payment.order_id, payment.id);
  }
  res.json({ ok: true });
}

/* ---------- Orders ---------- */

const loadOrder = (token) => (/^[a-f0-9]{48}$/.test(token) ? Order.findOne({ token }) : null);

router.get("/o/:token", async (req, res, next) => {
  const order = await loadOrder(req.params.token);
  if (!order) return next();
  const waiting = order.status === "pending_payment" && order.payBy > new Date();
  const reviewed = order.status === "delivered" ? await Review.find({ order: order._id }).select("product").lean() : [];
  res.set("Cache-Control", "no-store");
  res.render("pages/order", {
    order, waiting,
    pay: waiting && razorpay.isConfigured() ? payDetails(order) : null,
    canCancel: ["pending_payment", "confirmed"].includes(order.status),
    reviewed: reviewed.map((item) => String(item.product)),
    title: `Order ${order.number} | Ishiloops`, noindex: true, pageScript: "checkout.js",
  });
});

router.post("/o/:token/cancel", async (req, res, next) => {
  const order = await loadOrder(req.params.token);
  if (!order) return next();
  const cancelled = await orders.cancelOrder(order, { by: "customer", from: ["pending_payment", "confirmed"] });
  if (cancelled) {
    mail.orderUpdate(cancelled);
    req.flash("notice", "Your order is cancelled.");
  } else req.flash("problem", "This order can't be cancelled here any more. Message us on WhatsApp.");
  res.redirect(`/o/${order.token}`);
});

router.post("/o/:token/review", limit(20, 60, "Too many reviews at once. Try again later."), async (req, res, next) => {
  const order = await loadOrder(req.params.token);
  if (!order) return next();
  const item = order.items.find((line) => String(line.product) === req.body.product);
  const rating = Number(req.body.rating);
  if (order.status !== "delivered" || !item || !Number.isInteger(rating) || rating < 1 || rating > 5) {
    req.flash("problem", "Choose a star rating before sending your review.");
  } else {
    try {
      await Review.create({ product: item.product, order: order._id, name: order.address.name.split(" ")[0], rating, text: valid.block(req.body.text, 1500) });
      req.flash("notice", "Thank you. Your review will show once we have read it.");
    } catch (error) {
      if (error.code !== 11000) throw error;
      req.flash("problem", "You have already reviewed this piece.");
    }
  }
  res.redirect(`/o/${order.token}`);
});

router.get("/track", (req, res) => res.render("pages/track", { form: {}, title: "Track your order | Ishiloops" }));
router.post("/track", limit(15, 15, "Too many attempts. Wait 15 minutes and try again."), async (req, res) => {
  const number = valid.line(req.body.number, 20).toUpperCase();
  const contact = valid.line(req.body.contact, 254);
  const order = await Order.findOne({ number });
  const match = order && (valid.email(contact) === order.email || valid.phone(contact) === order.address.phone);
  if (match) return res.redirect(`/o/${order.token}`);
  res.status(404).render("pages/track", { form: { number, contact }, problem: "No order matches these details. Check the order number in your confirmation email.", title: "Track your order | Ishiloops" });
});

/* ---------- Account: email code, no password ---------- */

const hash = (value) => crypto.createHash("sha256").update(value).digest("hex");
const accountLimiter = limit(12, 15, "Too many sign-in attempts. Wait 15 minutes and try again.");

router.get("/account", async (req, res) => {
  if (!req.customer) return res.render("pages/signin", { step: req.session.signInEmail ? "code" : "email", email: req.session.signInEmail || "", title: "Sign in | Ishiloops", noindex: true });
  const list = await Order.find({ email: req.customer.email }).sort({ createdAt: -1 }).limit(50).lean();
  res.render("pages/account", { orders: list, title: "Your account | Ishiloops", noindex: true });
});

router.post("/account/code", accountLimiter, async (req, res) => {
  const email = valid.email(req.body.email);
  if (!email) {
    req.flash("problem", "Enter a valid email address.");
    return res.redirect("/account");
  }
  let customer = await Customer.findOne({ email });
  if (customer?.otpSentAt && Date.now() - customer.otpSentAt < 60000) {
    req.session.signInEmail = email;
    req.flash("notice", "We sent a code less than a minute ago. Check your inbox and spam folder.");
    return res.redirect("/account");
  }
  const code = String(crypto.randomInt(100000, 1000000));
  customer ||= new Customer({ email });
  Object.assign(customer, { otp: hash(`${email}:${code}`), otpExpires: new Date(Date.now() + 600000), otpSentAt: new Date(), otpAttempts: 0 });
  await customer.save();
  let sent = false;
  try {
    sent = (await mail.signInCode(email, code)) || process.env.NODE_ENV === "development";
  } catch (error) {
    console.error("Sign-in code email failed:", error.message);
  }
  if (sent) req.session.signInEmail = email;
  else {
    await Customer.updateOne({ email }, { $unset: { otp: 1, otpSentAt: 1 } });
    req.flash("problem", "The code couldn't be sent. Try again in a few minutes. You can still order without an account.");
  }
  res.redirect("/account");
});

router.post("/account/verify", accountLimiter, async (req, res, next) => {
  const email = req.session.signInEmail || "";
  const code = valid.line(req.body.code, 6);
  // Counting the attempt first means parallel guesses can't skip the limit.
  const customer = email && (await Customer.findOneAndUpdate({ email, otp: { $exists: true }, otpExpires: { $gt: new Date() }, otpAttempts: { $lt: 5 } }, { $inc: { otpAttempts: 1 } }, { new: true }));
  if (!customer) {
    delete req.session.signInEmail;
    req.flash("problem", "That code has expired. Ask for a new one.");
    return res.redirect("/account");
  }
  if (customer.otp !== hash(`${email}:${code}`)) {
    req.flash("problem", "That code isn't right. Check the email and try again.");
    return res.redirect("/account");
  }
  const { cart, wishlist = [], coupon } = req.session;
  const merged = [...new Set([...customer.wishlist, ...wishlist])].slice(-100);
  await Customer.updateOne({ _id: customer._id }, { $unset: { otp: 1, otpExpires: 1, otpSentAt: 1 }, $set: { otpAttempts: 0, wishlist: merged } });
  req.session.regenerate((error) => {
    if (error) return next(error);
    Object.assign(req.session, { customerId: String(customer._id), cart, ...(coupon ? { coupon } : {}) });
    res.redirect("/account");
  });
});

router.post("/account/restart", (req, res) => {
  delete req.session.signInEmail;
  res.redirect("/account");
});
router.post("/account/signout", (req, res, next) => req.session.destroy((error) => (error ? next(error) : res.clearCookie("ishiloops.sid").redirect("/"))));
router.post("/account/details", async (req, res) => {
  if (!req.customer) return res.redirect("/account");
  const phone = valid.phone(req.body.phone);
  if (req.body.phone && !phone) req.flash("problem", "Enter a 10-digit Indian mobile number.");
  else {
    await Customer.updateOne({ _id: req.customer._id }, { $set: { name: valid.line(req.body.name, 80), phone } });
    req.flash("notice", "Your details are saved.");
  }
  res.redirect("/account");
});
router.post("/account/address/remove", async (req, res) => {
  if (req.customer) {
    req.customer.addresses = req.customer.addresses.filter((item) => String(item._id) !== req.body.id);
    await req.customer.save();
    req.flash("notice", "Address removed.");
  }
  res.redirect("/account");
});

/* ---------- Requests, contact and policies ---------- */

const formPage = (kind, view, title) => ({
  show: (req, res, extra = {}) => res.render(view, { form: {}, errors: {}, sent: req.query.sent === "1", canUpload: cloud.isConfigured(), title, ...extra }),
  send: async (req, res) => {
    const form = {
      kind,
      name: valid.line(req.body.name, 80),
      email: valid.email(req.body.email),
      phone: valid.phone(req.body.phone),
      item: valid.line(req.body.item, 80),
      budget: valid.line(req.body.budget, 40),
      neededBy: /^\d{4}-\d\d-\d\d$/.test(req.body.neededBy || "") ? req.body.neededBy : "",
      rating: kind === "feedback" && /^[1-5]$/.test(req.body.rating || "") ? Number(req.body.rating) : 0,
      message: valid.block(req.body.message),
      images: String(req.body.images || "").split("\n").filter((url) => (req.session.uploads || []).includes(url)).slice(0, 4),
    };
    const errors = {};
    if (!form.name) errors.name = "Enter your name.";
    if (kind !== "feedback" && !form.phone) errors.phone = "Enter a 10-digit Indian mobile number.";
    if (req.body.email && !form.email) errors.email = "Enter a valid email address.";
    if (!form.message) errors.message = "Write a few words for us.";
    if (Object.keys(errors).length) return res.status(400).render(view, { form: { ...req.body }, errors, sent: false, canUpload: cloud.isConfigured(), title });
    // Bots fill the hidden field; people never see it.
    if (!req.body.website) mail.newRequest(await Request.create(form));
    delete req.session.uploads;
    res.redirect(`${req.path}?sent=1`);
  },
});
const formLimiter = limit(8, 15, "Too many messages. Wait 15 minutes, or message us on WhatsApp.");
for (const [path, kind, view, title] of [
  ["/custom", "custom", "pages/custom", "Order your own crochet design | Ishiloops"],
  ["/contact", "contact", "pages/contact", "Contact us | Ishiloops"],
  ["/feedback", "feedback", "pages/feedback", "Tell us what you think | Ishiloops"],
]) {
  const page = formPage(kind, view, title);
  router.get(path, (req, res) => page.show(req, res));
  router.post(path, formLimiter, page.send);
}

router.post("/custom/upload", limit(12, 60, "Too many pictures. Try again later, or send them on WhatsApp."), express.raw({ type: ["image/jpeg", "image/png", "image/webp"], limit: "6mb" }), async (req, res) => {
  if (!cloud.isConfigured()) return res.status(503).json({ error: "Picture upload is not available right now. Send your picture on WhatsApp." });
  if (!cloud.isImage(req.body)) return res.status(400).json({ error: "Choose a JPG, PNG or WebP picture." });
  try {
    const { url } = await cloud.upload(req.body, "ishiloops/requests");
    req.session.uploads = [...(req.session.uploads || []), url].slice(-8);
    res.json({ url });
  } catch {
    res.status(502).json({ error: "The picture couldn't be uploaded. Try again." });
  }
});

router.post("/subscribe", formLimiter, async (req, res) => {
  const email = valid.email(req.body.email);
  if (!email) req.flash("problem", "Enter a valid email address.");
  else {
    if (!req.body.website) await Subscriber.updateOne({ email }, { $setOnInsert: { email } }, { upsert: true });
    req.flash("notice", "You're on the list. We'll email you when new pieces are ready.");
  }
  res.redirect("/");
});

const POLICIES = { delivery: ["Delivery policy", "shippingPolicy"], returns: ["Returns and refunds", "returnsPolicy"], privacy: ["Privacy policy", "privacyPolicy"], terms: ["Terms of use", "termsPolicy"] };
router.get("/policy/:name", (req, res, next) => {
  if (!Object.hasOwn(POLICIES, req.params.name)) return next();
  const [heading, key] = POLICIES[req.params.name];
  res.render("pages/policy", { heading, body: res.locals.shop[key], title: `${heading} | Ishiloops` });
});

router.get("/robots.txt", (req, res) => res.type("text").send(`User-agent: *\nAllow: /\nDisallow: /bag\nDisallow: /checkout\nDisallow: /account\nDisallow: /o/\nDisallow: /wishlist\n\nSitemap: ${shopOrigin()}/sitemap.xml\n`));
router.get("/sitemap.xml", async (req, res) => {
  const { categories } = res.locals;
  const products = await Product.find({ isActive: true, category: { $in: categories.map((item) => item._id) } }).select("slug").lean();
  const pages = ["/", "/shop", "/custom", "/contact", ...Object.keys(POLICIES).map((name) => `/policy/${name}`), ...categories.map((item) => `/c/${item.slug}`), ...products.map((item) => `/p/${item.slug}`)];
  res.type("application/xml").send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pages.map((page) => `<url><loc>${shopOrigin()}${page}</loc></url>`).join("")}</urlset>`);
});

module.exports = { router, webhook };
