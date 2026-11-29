const crypto = require("crypto");
const { rateLimit } = require("express-rate-limit");

const createRateLimiter = (limit, windowMs, message) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) =>
      res.status(429).render("error.ejs", { message, statusCode: 429 }),
  });

module.exports.contactSubmissionLimiter = createRateLimiter(
  5,
  15 * 60 * 1000,
  "Too many contact submissions. Please wait before trying again.",
);
module.exports.authenticationLimiter = createRateLimiter(
  10,
  15 * 60 * 1000,
  "Too many authentication attempts. Please wait before trying again.",
);
module.exports.verificationCodeLimiter = createRateLimiter(
  3,
  60 * 60 * 1000,
  "Too many verification code requests. Please wait before trying again.",
);
module.exports.adminInviteLimiter = createRateLimiter(
  5,
  60 * 60 * 1000,
  "Too many administrator invitations. Please wait before trying again.",
);

module.exports.setCsrfToken = (req, res, next) => {
  if (!req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(32).toString("hex");
  }
  res.locals.csrfToken = req.session.csrfToken;
  next();
};

module.exports.verifyCsrfToken = (req, res, next) => {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  const submitted = String(req.get("X-CSRF-Token") || req.body?._csrf || "");
  const expected = req.session.csrfToken || "";
  const validFormat = /^[a-f0-9]{64}$/.test(submitted);
  const validExpectedFormat = /^[a-f0-9]{64}$/.test(expected);
  if (
    !validFormat ||
    !validExpectedFormat ||
    !expected ||
    !crypto.timingSafeEqual(Buffer.from(submitted), Buffer.from(expected))
  ) {
    if (
      req.is("application/json") ||
      (req.get("Accept") || "").includes("application/json")
    ) {
      return res.status(403).json({
        error: "Your session has expired. Reload the page and try again.",
      });
    }
    return res.status(403).render("error.ejs", {
      message: "Your session has expired. Reload the page and try again.",
      statusCode: 403,
    });
  }
  next();
};

module.exports.isLoggedIn = (req, res, next) => {
  if (!req.isAuthenticated || !req.isAuthenticated()) {
    req.flash("error", "Please sign in as an administrator.");
    return res.redirect("/login");
  }
  next();
};

module.exports.isAdmin = (req, res, next) => {
  if (
    !req.user ||
    req.user.role !== "admin" ||
    !req.user.isVerified ||
    !req.user.isActive
  ) {
    req.flash("warning", "You do not have permission to access this page.");
    return res.redirect("/");
  }
  next();
};
