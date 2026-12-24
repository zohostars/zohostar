if (process.env.NODE_ENV != "production") {
  require("dotenv").config();
}

const express = require("express");
const app = express();
const path = require("path");
const crypto = require("crypto");
const mongoose = require("mongoose");
const helmet = require("helmet");
const methodOverride = require("method-override");
const ejsMate = require("ejs-mate");
const ExpressError = require("./utils/ExpressError.js");
const session = require("express-session");
const MongoStore = require("connect-mongo");
const flash = require("connect-flash");
const passport = require("passport");

const LocalStrategy = require("passport-local");
const User = require("./models/user.js");

const homeRouter = require("./routes/home.js");
const authRouter = require("./routes/authRoutes.js");
const adminRouter = require("./routes/admin.js");
const othersRouter = require("./routes/others.js");
const sitemapRouter = require("./routes/sitemap.js");
const seoMeta = require("./utils/seoMeta.json");
const formatDateTime = require("./utils/dateTime.js");
const { getSiteContent } = require("./utils/siteContent.js");
const optimizeImageUrl = require("./utils/optimizeImageUrl.js");
const { icon, accent, splitList, splitLines, initials } = require("./utils/icons.js");
const { DEFAULT_SITE_CONTENT } = require("./utils/siteContentDefaults.js");
const packageInfo = require("./package.json");
const { isShopHost } = require("./shop/host");
const { createShopApp } = require("./shop");
const shopAdminRouter = require("./shop/admin");

const dbUrl = process.env.ATLASDB_URL || process.env.ATLUSDB_URL;
const sessionSecret = process.env.SECRET;
if (!sessionSecret) throw new Error("SECRET must be configured.");
const sessionEncryptionSecret =
  crypto.createHash("sha512").update(sessionSecret).digest("base64") + "!@A1a";

async function main() {
  if (!dbUrl) throw new Error("ATLASDB_URL must be configured.");
  await mongoose.connect(dbUrl);
  const port = Number(process.env.PORT) || 3000;
  app.listen(port, () => {
    console.log(`Zohostar is working on port ${port}`);
  });
}

// Helpers available in every view, including error pages.
Object.assign(app.locals, {
  icon,
  accent,
  splitList,
  splitLines,
  initials,
  optimizeImageUrl,
  formatDateTime,
  assetVersion: `${packageInfo.version}-${Date.now().toString(36)}`,
});

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
if (process.env.NODE_ENV === "production") app.set("trust proxy", 1);

const store = MongoStore.create({
  mongoUrl: dbUrl,
  collectionName: "zohostar_sessions",
  crypto: {
    secret: sessionEncryptionSecret,
  },
  touchAfter: 24 * 3600,
});

store.on("error", (err) => {
  console.error("Mongo session store error:", err);
});

// ishiloops.<domain> is a separate shop with its own pages, cookies and security rules.
const shopApp = createShopApp({ store });
app.use((req, res, next) => (isShopHost(req.hostname) ? shopApp(req, res, next) : next()));

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        ...helmet.contentSecurityPolicy.getDefaultDirectives(),
        "img-src": ["'self'", "data:", "https://res.cloudinary.com"],
      },
    },
  }),
);
const jsonParser = express.json({ limit: "64kb" });
app.use((req, res, next) =>
  req.path === "/admin/backup/restore" ? next() : jsonParser(req, res, next),
);
app.use(express.urlencoded({ extended: true, limit: "64kb", parameterLimit: 60 }));
app.use(methodOverride("_method"));
app.engine("ejs", ejsMate);
app.use("/", sitemapRouter);
app.use(express.static(path.join(__dirname, "/public")));
app.use("/products", express.static(path.join(__dirname, "shop/public/products"))); // shop photos in the admin area
app.get("/shop-assets/tint.js", (req, res) => res.sendFile(path.join(__dirname, "shop/public/tint.js")));

const sessionOptions = {
  store,
  secret: process.env.SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    maxAge: 7 * 24 * 60 * 60 * 1000,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  },
};

app.use(session(sessionOptions));
app.use(require("./middleware").setCsrfToken);
app.use(flash());

app.use(passport.initialize());
app.use(passport.session());
passport.use(
  new LocalStrategy({ usernameField: "email" }, User.authenticate()),
);

passport.serializeUser(User.serializeUser());
passport.deserializeUser(User.deserializeUser());

app.use((req, res, next) => {
  res.locals.success = req.flash("success");
  res.locals.error = req.flash("error");
  res.locals.info = req.flash("info");
  res.locals.warning = req.flash("warning");
  res.locals.primary = req.flash("primary");
  res.locals.currUser = req.user || null;
  res.locals.currentPath = req.path;
  next();
});

app.use(async (req, res, next) => {
  res.locals.siteContent = await getSiteContent();
  next();
});

app.use((req, res, next) => {
  const domain = (process.env.DOMAIN || "https://zohostar.com").replace(/\/$/, "");
  const isPrivatePath = /^\/(admin|login|signup|logout)(?:\/|$)/.test(req.path);
  const pageMeta = seoMeta[req.path];
  res.locals.meta = {
    ...(pageMeta || seoMeta["/"]),
    robots: isPrivatePath || !pageMeta ? "noindex, nofollow" : "index, follow",
  };
  res.locals.siteOrigin = domain;
  res.locals.requestUrl = `${domain}${req.path}`;
  next();
});

app.use("/", authRouter);
app.use("/", homeRouter);
app.use("/", othersRouter);
app.use("/admin/shop", shopAdminRouter);
app.use("/admin", adminRouter);

app.all(/.*/, (req, res, next) => {
  next(new ExpressError(404, "Page not found!"));
});

app.use((err, req, res, next) => {
  if (res.headersSent) {
    return next(err); // agar response already sent ho, dobara send mat karo
  }
  if (err.type === "entity.too.large") {
    return res.status(413).send("Request body is too large.");
  }
  if (err.type === "entity.parse.failed") {
    return res.status(400).send("Invalid request body.");
  }
  const statusCode = Number(err.statusCode || err.status) || 500;
  // Only show messages we wrote ourselves; hide internal error details.
  const message =
    statusCode < 500 || err instanceof ExpressError
      ? err.message || "Something went wrong."
      : "Something went wrong on our side. Please try again in a moment.";
  if (statusCode >= 500) console.error(err);
  // Make sure the page chrome can render even if an earlier middleware failed.
  res.locals.siteContent ||= DEFAULT_SITE_CONTENT;
  res.locals.meta ||= { title: "Zohostar", description: "", keywords: "", robots: "noindex, nofollow" };
  res.locals.siteOrigin ||= (process.env.DOMAIN || "https://zohostar.com").replace(/\/$/, "");
  res.locals.requestUrl ||= res.locals.siteOrigin;
  res.locals.currentPath ||= req.path;
  res.locals.csrfToken ||= "";
  if (res.locals.currUser === undefined) res.locals.currUser = null;
  for (const key of ["success", "error", "info", "warning", "primary"]) res.locals[key] ||= [];
  res.status(statusCode).render("error.ejs", { message, statusCode });
});

main().catch((error) => {
  console.error("Could not start Zohostar:", error);
  process.exitCode = 1;
});
