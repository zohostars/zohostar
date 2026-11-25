const crypto = require("crypto");
const passport = require("passport");
const User = require("../models/user");
const SiteSetting = require("../models/siteSetting");
const { sendAdminOtp, sendAdminVerification } = require("../utils/adminEmail");

const OTP_LIFETIME_MS = 10 * 60 * 1000;
const RESEND_DELAY_MS = 60 * 1000;
const SETTING_ID = "admin-setup";

function hash(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function matchesHash(value, expectedHash) {
  if (!expectedHash) return false;
  const actual = Buffer.from(hash(value), "hex");
  const expected = Buffer.from(expectedHash, "hex");
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

function makeOtp() {
  return crypto.randomInt(100000, 1000000).toString();
}

async function initialSignupIsOpen() {
  if (process.env.ALLOW_INITIAL_ADMIN_SIGNUP !== "true") return false;
  const [adminExists, setup] = await Promise.all([
    User.exists({ role: "admin" }),
    SiteSetting.findById(SETTING_ID).select(
      "adminSetupComplete adminSetupLock adminSetupLockExpires",
    ),
  ]);
  const setupLocked =
    setup?.adminSetupLock &&
    (!setup.adminSetupLockExpires || setup.adminSetupLockExpires > new Date());
  return !adminExists && !setup?.adminSetupComplete && !setupLocked;
}

async function renderInitialSignup(req, res) {
  if (!(await initialSignupIsOpen())) {
    req.flash("info", "Initial administrator setup is closed. Sign in to continue.");
    return res.redirect("/login");
  }
  res.render("users/signup.ejs");
}

async function sendInitialSignupCode(req, res) {
  const email = String(req.body.email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    req.flash("error", "Enter a valid email address.");
    return res.redirect("/signup");
  }
  if (!(await initialSignupIsOpen())) {
    req.flash("error", "Initial administrator setup is not available.");
    return res.redirect("/login");
  }

  const existingAdmin = await User.exists({ email, role: "admin" });
  if (existingAdmin) {
    req.flash("error", "This email already belongs to an administrator.");
    return res.redirect("/signup");
  }

  const previous = req.session.adminSetup;
  if (
    previous?.email === email &&
    Date.now() - previous.sentAt < RESEND_DELAY_MS
  ) {
    req.flash("info", "Please wait a minute before requesting another code.");
    return res.redirect("/signup/verify");
  }

  const code = makeOtp();
  await sendAdminVerification(email, code);
  req.session.adminSetup = {
    email,
    otpHash: hash(code),
    expiresAt: Date.now() + OTP_LIFETIME_MS,
    sentAt: Date.now(),
    attempts: 0,
    emailVerified: false,
  };
  req.flash("success", "A verification code has been sent to your email.");
  res.redirect("/signup/verify");
}

function renderSignupVerification(req, res) {
  if (!req.session.adminSetup?.email) return res.redirect("/signup");
  res.render("users/verify-email.ejs", {
    email: req.session.adminSetup.email,
    resendPath: "/signup/send-code",
  });
}

async function verifyInitialSignupEmail(req, res) {
  const setup = req.session.adminSetup;
  const code = String(req.body.otp || "").trim();
  if (!setup?.email || !/^\d{6}$/.test(code)) {
    req.flash("error", "Enter the 6-digit code sent to your email.");
    return res.redirect("/signup/verify");
  }
  if (setup.expiresAt < Date.now()) {
    delete req.session.adminSetup;
    req.flash("error", "That code has expired. Please start again.");
    return res.redirect("/signup");
  }
  if (!matchesHash(code, setup.otpHash)) {
    setup.attempts = (setup.attempts || 0) + 1;
    if (setup.attempts >= 5) {
      delete req.session.adminSetup;
      req.flash("error", "Too many incorrect codes. Start the setup process again.");
      return res.redirect("/signup");
    }
    req.flash("error", "That verification code is incorrect.");
    return res.redirect("/signup/verify");
  }

  setup.emailVerified = true;
  setup.emailVerifiedAt = Date.now();
  delete setup.otpHash;
  delete setup.expiresAt;
  req.flash("success", "Email verified. Create a password to finish setup.");
  res.redirect("/signup/password");
}

function renderInitialPasswordForm(req, res) {
  if (
    !req.session.adminSetup?.emailVerified ||
    Date.now() - req.session.adminSetup.emailVerifiedAt > 30 * 60 * 1000
  ) {
    delete req.session.adminSetup;
    return res.redirect("/signup");
  }
  res.render("users/setup-password.ejs", {
    email: req.session.adminSetup.email,
    postPath: "/signup/password",
    heading: "Create your administrator password",
  });
}

async function claimInitialSetup() {
  const lock = crypto.randomBytes(24).toString("hex");
  try {
    const setting = await SiteSetting.findOneAndUpdate(
      {
        _id: SETTING_ID,
        adminSetupComplete: { $ne: true },
        $or: [
          { adminSetupLock: { $exists: false } },
          { adminSetupLockExpires: { $lt: new Date() } },
        ],
      },
      {
        $set: {
          adminSetupLock: lock,
          adminSetupLockExpires: new Date(Date.now() + 5 * 60 * 1000),
        },
      },
      { new: true, upsert: true },
    );
    return setting?.adminSetupLock === lock ? lock : null;
  } catch (error) {
    if (error.code === 11000) return null;
    throw error;
  }
}

async function createInitialAdmin(req, res) {
  const setup = req.session.adminSetup;
  const { password, confirmPassword } = req.body;
  if (
    !setup?.emailVerified ||
    Date.now() - setup.emailVerifiedAt > 30 * 60 * 1000
  ) {
    delete req.session.adminSetup;
    req.flash("error", "Verify your email before creating an administrator account.");
    return res.redirect("/signup");
  }
  if (typeof password !== "string" || password.length < 12) {
    req.flash("error", "Use a password with at least 12 characters.");
    return res.redirect("/signup/password");
  }
  if (password !== confirmPassword) {
    req.flash("error", "The passwords do not match.");
    return res.redirect("/signup/password");
  }

  const lock = await claimInitialSetup();
  if (!lock) {
    delete req.session.adminSetup;
    req.flash("error", "Initial administrator setup has already been completed.");
    return res.redirect("/login");
  }

  try {
    if (await User.exists({ role: "admin" })) {
      throw new Error("An administrator already exists.");
    }

    const name = setup.email.split("@")[0];
    const administrator = new User({
      name,
      email: setup.email,
      role: "admin",
      isVerified: true,
      isActive: true,
    });
    await User.register(administrator, password);
    await SiteSetting.updateOne(
      { _id: SETTING_ID, adminSetupLock: lock },
      {
        $set: { adminSetupComplete: true },
        $unset: { adminSetupLock: 1, adminSetupLockExpires: 1 },
      },
    );
    delete req.session.adminSetup;
    req.flash("success", "Administrator account created. Sign in to continue.");
    res.redirect("/login");
  } catch (error) {
    await SiteSetting.updateOne(
      { _id: SETTING_ID, adminSetupLock: lock },
      { $unset: { adminSetupLock: 1, adminSetupLockExpires: 1 } },
    );
    if (error.name === "UserExistsError" || error.code === 11000) {
      req.flash("error", "An account with this email already exists.");
      return res.redirect("/signup");
    }
    if (error.message === "An administrator already exists.") {
      req.flash("error", error.message);
      return res.redirect("/login");
    }
    throw error;
  }
}

async function renderLogin(req, res) {
  if (req.isAuthenticated()) return res.redirect("/admin/dashboard");
  res.render("users/login.ejs", {
    initialSignupOpen: await initialSignupIsOpen(),
  });
}

async function loginWithPassword(req, res, next) {
  passport.authenticate("local", async (error, user) => {
    if (error) return next(error);
    if (!user || user.role !== "admin" || !user.isVerified || !user.isActive) {
      req.flash("error", "Invalid administrator email or password.");
      return res.redirect("/login");
    }

    const sentAt = user.otpSentAt ? new Date(user.otpSentAt).getTime() : 0;
    if (Date.now() - sentAt < RESEND_DELAY_MS) {
      return req.session.regenerate((sessionError) => {
        if (sessionError) return next(sessionError);
        req.session.pendingAdminId = user.id;
        req.flash("info", "A sign-in code was recently sent. Check your email.");
        res.redirect("/login/verify");
      });
    }

    const code = makeOtp();
    user.otp = hash(code);
    user.otpExpires = new Date(Date.now() + OTP_LIFETIME_MS);
    user.otpSentAt = new Date();
    user.otpAttempts = 0;
    await user.save();
    try {
      await sendAdminOtp(user.email, code);
    } catch (mailError) {
      user.otp = undefined;
      user.otpExpires = undefined;
      user.otpSentAt = undefined;
      user.otpAttempts = 0;
      await user.save();
      return next(mailError);
    }

    req.session.regenerate((sessionError) => {
      if (sessionError) return next(sessionError);
      req.session.pendingAdminId = user.id;
      req.flash("success", "A sign-in code has been sent to your email.");
      res.redirect("/login/verify");
    });
  })(req, res, next);
}

async function renderLoginVerification(req, res) {
  if (!req.session.pendingAdminId) return res.redirect("/login");
  const user = await User.findById(req.session.pendingAdminId).select("email");
  if (!user) {
    delete req.session.pendingAdminId;
    return res.redirect("/login");
  }
  res.render("users/login-otp.ejs", { email: user.email });
}

async function verifyLoginCode(req, res, next) {
  const user = await User.findById(req.session.pendingAdminId);
  const code = String(req.body.otp || "").trim();
  if (!user || user.role !== "admin" || !user.isActive || !user.isVerified) {
    delete req.session.pendingAdminId;
    req.flash("error", "Please sign in again.");
    return res.redirect("/login");
  }
  if (!/^\d{6}$/.test(code)) {
    req.flash("error", "Enter the 6-digit code sent to your email.");
    return res.redirect("/login/verify");
  }
  if (!user.otp || !user.otpExpires || user.otpExpires.getTime() < Date.now()) {
    delete req.session.pendingAdminId;
    req.flash("error", "That code has expired. Please sign in again.");
    return res.redirect("/login");
  }
  const submittedOtpHash = user.otp;
  if (!matchesHash(code, submittedOtpHash)) {
    const updatedUser = await User.findOneAndUpdate(
      { _id: user._id, otp: submittedOtpHash },
      { $inc: { otpAttempts: 1 } },
      { new: true },
    ).select("otpAttempts");
    if (updatedUser?.otpAttempts >= 5) {
      await User.updateOne(
        { _id: user._id, otp: submittedOtpHash },
        {
          $unset: { otp: 1, otpExpires: 1, otpSentAt: 1 },
          $set: { otpAttempts: 0 },
        },
      );
      delete req.session.pendingAdminId;
      req.flash("error", "Too many incorrect codes. Please sign in again.");
      return res.redirect("/login");
    }
    req.flash("error", "That sign-in code is incorrect.");
    return res.redirect("/login/verify");
  }

  const authenticatedAdmin = await User.findOneAndUpdate(
    {
      _id: user._id,
      role: "admin",
      isActive: true,
      isVerified: true,
      otp: submittedOtpHash,
      otpExpires: { $gt: new Date() },
    },
    {
      $unset: { otp: 1, otpExpires: 1, otpSentAt: 1 },
      $set: { otpAttempts: 0 },
    },
    { new: true },
  );
  if (!authenticatedAdmin) {
    delete req.session.pendingAdminId;
    req.flash("error", "That sign-in code has expired or was already used.");
    return res.redirect("/login");
  }
  delete req.session.pendingAdminId;
  req.login(authenticatedAdmin, (error) => {
    if (error) return next(error);
    req.flash("success", "Signed in to the administrator dashboard.");
    res.redirect("/admin/dashboard");
  });
}

async function resendLoginCode(req, res) {
  const user = await User.findById(req.session.pendingAdminId);
  if (!user || user.role !== "admin" || !user.isActive || !user.isVerified) {
    delete req.session.pendingAdminId;
    req.flash("error", "Please sign in again.");
    return res.redirect("/login");
  }
  if (user.otpSentAt && Date.now() - user.otpSentAt.getTime() < RESEND_DELAY_MS) {
    req.flash("info", "Please wait a minute before requesting another code.");
    return res.redirect("/login/verify");
  }

  const code = makeOtp();
  user.otp = hash(code);
  user.otpExpires = new Date(Date.now() + OTP_LIFETIME_MS);
  user.otpSentAt = new Date();
  user.otpAttempts = 0;
  await user.save();
  try {
    await sendAdminOtp(user.email, code);
  } catch (error) {
    user.otp = undefined;
    user.otpExpires = undefined;
    user.otpSentAt = undefined;
    user.otpAttempts = 0;
    await user.save();
    throw error;
  }
  req.flash("success", "A new sign-in code has been sent.");
  res.redirect("/login/verify");
}

function logout(req, res, next) {
  req.logout((error) => {
    if (error) return next(error);
    req.session.destroy((sessionError) => {
      if (sessionError) return next(sessionError);
      res.clearCookie("connect.sid");
      res.redirect("/");
    });
  });
}

module.exports = {
  renderInitialSignup,
  sendInitialSignupCode,
  renderSignupVerification,
  verifyInitialSignupEmail,
  renderInitialPasswordForm,
  createInitialAdmin,
  renderLogin,
  loginWithPassword,
  renderLoginVerification,
  verifyLoginCode,
  resendLoginCode,
  logout,
};
