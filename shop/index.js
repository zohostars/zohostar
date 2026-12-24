const path = require("path");
const crypto = require("crypto");
const express = require("express");
const session = require("express-session");
const helmet = require("helmet");
const flash = require("connect-flash");
const ejsMate = require("ejs-mate");
const { setCsrfToken } = require("../middleware");
const { shopOrigin } = require("./host");
const { getSettings } = require("./settings");
const { Category, Customer } = require("./models");
const { artSvg } = require("./art");
const cloud = require("./cloud");
const razorpay = require("./razorpay");
const routes = require("./routes");
const { startSweeper } = require("./orders");

function createShopApp({ store }) {
  const app = express();
  const production = process.env.NODE_ENV === "production";
  const adminUrl = `${(process.env.DOMAIN || "https://zohostar.com").replace(/\/$/, "")}/admin/shop`;

  app.engine("ejs", ejsMate);
  app.set("view engine", "ejs");
  app.set("views", path.join(__dirname, "views"));
  if (production) app.set("trust proxy", 1);
  Object.assign(app.locals, {
    assetVersion: Date.now().toString(36),
    origin: shopOrigin(),
    img: cloud.img,
    rs: (value) => `₹${Number(value).toLocaleString("en-IN")}`,
    // The discount label is always worked out from the two prices.
    off: (product) => (product.mrp > product.price ? Math.floor(((product.mrp - product.price) / product.mrp) * 100) : 0),
    date: (value) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }).format(new Date(value)),
    ico: require("./icons"),
    json: (value) => JSON.stringify(value).replace(/</g, "\\u003c"),
  });

  app.use(
    helmet({
      // Bank pages open in a popup that must be able to report back.
      crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
      referrerPolicy: { policy: "strict-origin-when-cross-origin" },
      contentSecurityPolicy: {
        directives: {
          ...helmet.contentSecurityPolicy.getDefaultDirectives(),
          "script-src": ["'self'", "https://checkout.razorpay.com"],
          "connect-src": ["'self'", "https://api.razorpay.com", "https://lumberjack.razorpay.com"],
          "frame-src": ["https://api.razorpay.com", "https://checkout.razorpay.com"],
          "form-action": ["'self'", "https://api.razorpay.com"],
          "img-src": ["'self'", "data:", "https://res.cloudinary.com", "https://*.razorpay.com"],
          "upgrade-insecure-requests": production ? [] : null,
        },
      },
    }),
  );

  app.use(express.static(path.join(__dirname, "public"), { maxAge: production ? "7d" : 0 }));
  app.get("/art/:motif/:tone.svg", (req, res) => {
    res.set("Cache-Control", "public, max-age=604800").type("image/svg+xml").send(artSvg(req.params.motif, req.params.tone));
  });
  // Razorpay signs the exact bytes it sends, so this comes before any body parser.
  app.post("/payment/webhook", express.raw({ type: () => true, limit: "256kb" }), routes.webhook);

  app.use(express.json({ limit: "64kb" }));
  app.use(express.urlencoded({ extended: false, limit: "64kb", parameterLimit: 60 }));
  app.use(
    session({
      name: "ishiloops.sid",
      store,
      secret: crypto.createHash("sha256").update(`ishiloops:${process.env.SECRET}`).digest("hex"),
      resave: false,
      saveUninitialized: false,
      cookie: { maxAge: 14 * 24 * 3600 * 1000, httpOnly: true, sameSite: "lax", secure: production },
    }),
  );
  app.use(setCsrfToken);
  app.use(flash());
  app.get(/^\/(admin|login)(\/.*)?$/, (req, res) => res.redirect(adminUrl));

  app.use(async (req, res, next) => {
    const [settings, categories, customer] = await Promise.all([
      getSettings(),
      Category.find({ isActive: true }).sort({ order: 1 }).lean(),
      req.session.customerId ? Customer.findById(req.session.customerId) : null,
    ]);
    req.session.cart ||= [];
    req.customer = customer;
    req.wishlist = customer ? customer.wishlist : req.session.wishlist || [];
    Object.assign(res.locals, {
      shop: settings,
      categories,
      customer,
      wishlist: req.wishlist,
      bagCount: req.session.cart.reduce((sum, line) => sum + line.qty, 0),
      onlinePayment: razorpay.isConfigured(),
      notice: req.flash("notice")[0] || "",
      problem: req.flash("problem")[0] || "",
      path: req.path,
      url: `${shopOrigin()}${req.path}`,
      query: "",
      title: "Ishiloops: handmade crochet flowers, cardigans, toys and bags",
      description: "Handmade crochet bouquets, cardigans, soft toys and bags from Ishiloops, made to order and delivered across India.",
      image: "",
      noindex: false,
      structured: null,
      pageScript: "",
    });
    next();
  });

  app.use(routes.router);

  app.use((req, res) => res.status(404).render("error", { statusCode: 404, message: "We can't find that page.", noindex: true }));
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    const statusCode = Number(error.statusCode || error.status) || 500;
    if (statusCode >= 500) console.error(error);
    const message = statusCode < 500 ? "That request couldn't be read. Go back and try again." : "Something went wrong on our side. Try again in a moment.";
    if (req.is("application/json")) return res.status(statusCode).json({ error: message });
    // If the page chrome isn't ready (for example, the database is down), send plain text.
    if (!res.locals.shop) return res.status(statusCode).type("text").send(message);
    res.status(statusCode).render("error", { statusCode, message, noindex: true });
  });

  startSweeper();
  return app;
}

module.exports = { createShopApp };
