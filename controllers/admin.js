const crypto = require("crypto");
const Contact = require("../models/contact");
const User = require("../models/user");
const { sendAdminInvite } = require("../utils/adminEmail");

module.exports.adminDashboard = async (req, res) => {
  const [contacts, administrators] = await Promise.all([
    Contact.find().sort({ msgDate: -1 }).limit(10),
    User.find({ role: "admin" })
      .select("name email isActive isVerified createdAt")
      .sort({ createdAt: 1 }),
  ]);
  res.render("admin/dashboard.ejs", { contacts, administrators });
};

module.exports.contactSubmissions = async (req, res) => {
  const filter = ["unread", "read"].includes(req.query.filter)
    ? req.query.filter
    : "all";
  const query = filter === "all" ? {} : { isSeen: filter === "read" };
  const contacts = await Contact.find(query).sort({ msgDate: -1 });
  res.render("admin/contact.ejs", { contacts, filter });
};

module.exports.toggleSeen = async (req, res) => {
  const contact = await Contact.findById(req.params.id);
  if (!contact) {
    req.flash("error", "Contact message not found.");
    return res.redirect("/admin/contacts");
  }
  contact.isSeen = !contact.isSeen;
  await contact.save();
  req.flash("success", `Message marked ${contact.isSeen ? "read" : "unread"}.`);
  res.redirect("/admin/contacts");
};

module.exports.getContactDetails = async (req, res) => {
  const contact = await Contact.findById(req.params.id);
  if (!contact) {
    return res.status(404).json({ error: "Contact message not found." });
  }
  res.json(contact);
};

module.exports.deleteContact = async (req, res) => {
  const contact = await Contact.findByIdAndDelete(req.params.id);
  if (!contact) {
    req.flash("error", "Contact message not found.");
    return res.redirect("/admin/contacts");
  }
  req.flash("success", "Contact message deleted.");
  res.redirect("/admin/contacts");
};

function digest(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

module.exports.inviteAdministrator = async (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    req.flash("error", "Enter a valid administrator email address.");
    return res.redirect("/admin/dashboard");
  }
  if (await User.exists({ email })) {
    req.flash("error", "An account with that email already exists.");
    return res.redirect("/admin/dashboard");
  }

  const token = crypto.randomBytes(32).toString("hex");
  const administrator = new User({
    name: email.split("@")[0],
    email,
    role: "admin",
    isVerified: false,
    isActive: false,
    invitationToken: digest(token),
    invitationExpires: new Date(Date.now() + 24 * 60 * 60 * 1000),
  });

  try {
    await User.register(administrator, crypto.randomBytes(48).toString("hex"));
    const domain = (process.env.DOMAIN || "https://zohostar.com").replace(/\/$/, "");
    await sendAdminInvite(email, `${domain}/admin/invite/${token}`);
  } catch (error) {
    if (administrator._id) await User.findByIdAndDelete(administrator._id);
    if (error.name === "UserExistsError" || error.code === 11000) {
      req.flash("error", "An account with that email already exists.");
      return res.redirect("/admin/dashboard");
    }
    throw error;
  }

  req.flash("success", "Administrator invitation sent.");
  res.redirect("/admin/dashboard");
};

module.exports.renderAdministratorInvite = async (req, res) => {
  const administrator = await User.findOne({
    invitationToken: digest(req.params.token),
    invitationExpires: { $gt: new Date() },
    isActive: false,
  }).select("email");
  if (!administrator) {
    return res.status(404).render("error.ejs", {
      message: "This administrator invitation is invalid or has expired.",
      statusCode: 404,
    });
  }
  res.render("users/setup-password.ejs", {
    email: administrator.email,
    postPath: `/admin/invite/${req.params.token}`,
    heading: "Set your administrator password",
  });
};

module.exports.completeAdministratorInvite = async (req, res) => {
  const { password, confirmPassword } = req.body;
  if (typeof password !== "string" || password.length < 12) {
    req.flash("error", "Use a password with at least 12 characters.");
    return res.redirect(`/admin/invite/${req.params.token}`);
  }
  if (password !== confirmPassword) {
    req.flash("error", "The passwords do not match.");
    return res.redirect(`/admin/invite/${req.params.token}`);
  }

  const lock = crypto.randomBytes(24).toString("hex");
  const administrator = await User.findOneAndUpdate(
    {
    invitationToken: digest(req.params.token),
    invitationExpires: { $gt: new Date() },
    isActive: false,
      $or: [
        { invitationLock: { $exists: false } },
        { invitationLockExpires: { $lt: new Date() } },
      ],
    },
    {
      $set: {
        invitationLock: lock,
        invitationLockExpires: new Date(Date.now() + 5 * 60 * 1000),
      },
    },
    { new: true },
  );
  if (!administrator) {
    req.flash("error", "This administrator invitation is invalid or has expired.");
    return res.redirect("/login");
  }

  try {
    await new Promise((resolve, reject) => {
      administrator.setPassword(password, (error) =>
        error ? reject(error) : resolve(),
      );
    });
    administrator.invitationToken = undefined;
    administrator.invitationExpires = undefined;
    administrator.invitationLock = undefined;
    administrator.invitationLockExpires = undefined;
    administrator.isVerified = true;
    administrator.isActive = true;
    await administrator.save();
  } catch (error) {
    await User.updateOne(
      { _id: administrator._id, invitationLock: lock },
      { $unset: { invitationLock: 1, invitationLockExpires: 1 } },
    );
    throw error;
  }
  req.flash("success", "Your administrator account is ready. Sign in to continue.");
  res.redirect("/login");
};
