const crypto = require("crypto");

module.exports.setCsrfToken = (req, res, next) => {
  if (!req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(32).toString("hex");
  }
  res.locals.csrfToken = req.session.csrfToken;
  next();
};

module.exports.verifyCsrfToken = (req, res, next) => {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  const submitted = String(req.body?._csrf || "");
  const expected = req.session.csrfToken || "";
  const validFormat = /^[a-f0-9]{64}$/.test(submitted);
  if (
    !validFormat ||
    !expected ||
    !crypto.timingSafeEqual(Buffer.from(submitted), Buffer.from(expected))
  ) {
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
