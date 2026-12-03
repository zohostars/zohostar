const crypto = require("crypto");
const Contact = require("../models/contact");
const SiteSetting = require("../models/siteSetting");
const User = require("../models/user");
const { v2: cloudinary } = require("cloudinary");
const { sendAdminInvite, sendContactReply } = require("../utils/adminEmail");
const { getContactNotificationEmail } = require("../utils/contactNotifications");
const formatDateTime = require("../utils/dateTime");
const {
  DEFAULT_SITE_CONTENT,
  FIELD_OPTIONS,
  getSiteContent,
  invalidateSiteContentCache,
  validateSiteContent,
} = require("../utils/siteContent");
const settingsMeta = require("../utils/adminSettingsMeta");
const { ICON_NAMES } = require("../utils/icons");
const { recordHistory } = require("./backup");

module.exports.adminDashboard = async (req, res) => {
  const [contacts, administrators, unreadCount] = await Promise.all([
    Contact.find().sort({ msgDate: -1 }).limit(10),
    User.find({ role: "admin" })
      .select("name email isActive isVerified createdAt")
      .sort({ createdAt: 1 }),
    Contact.countDocuments({ isSeen: false }),
  ]);
  const firstActiveAdmin = administrators.find(
    (administrator) => administrator.isActive && administrator.isVerified,
  );
  const notificationEmail = await getContactNotificationEmail(
    firstActiveAdmin?.email,
  );
  res.render("admin/dashboard.ejs", {
    contacts,
    administrators,
    notificationEmail,
    unreadCount,
  });
};

module.exports.renderWebsiteSettings = async (req, res) => {
  const openSection = settingsMeta.SECTIONS.some((section) => section.key === req.query.open)
    ? req.query.open
    : "";
  res.render("admin/settings.ejs", {
    siteContent: await getSiteContent(),
    defaults: DEFAULT_SITE_CONTENT,
    settingsSections: settingsMeta.SECTIONS,
    settingsMeta,
    fieldOptions: FIELD_OPTIONS,
    iconNames: ICON_NAMES,
    openSection,
    adminSettingsPage: true,
  });
};

module.exports.updateWebsiteContent = async (req, res) => {
  const { section } = req.params;
  const currentContent = await getSiteContent();
  let content;
  try {
    content = validateSiteContent(section, req.body?.content, currentContent[section]);
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }

  const stored = await SiteSetting.findById("admin-setup").select("websiteContent").lean();
  await recordHistory({
    section,
    previous: stored?.websiteContent?.[section],
    by: req.user?.email,
  });
  await SiteSetting.findOneAndUpdate(
    { _id: "admin-setup" },
    { $set: { [`websiteContent.${section}`]: content } },
    { upsert: true, new: true },
  );
  invalidateSiteContentCache();
  res.json({ success: true, message: "Saved. The website now shows these changes." });
};

module.exports.uploadImage = async (req, res) => {
  const imageTypes = new Set([
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
  ]);
  if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
    return res.status(400).json({ error: "Select an image to upload." });
  }
  if (!imageTypes.has(req.get("Content-Type"))) {
    return res.status(415).json({
      error: "Upload a JPG, PNG, WebP, or GIF image.",
    });
  }
  if (
    !process.env.CLOUD_NAME ||
    !process.env.CLOUD_API_KEY ||
    !process.env.CLOUD_API_SECRET
  ) {
    return res.status(503).json({
      error: "Cloudinary image uploads are not configured on the server.",
    });
  }

  cloudinary.config({
    cloud_name: process.env.CLOUD_NAME,
    api_key: process.env.CLOUD_API_KEY,
    api_secret: process.env.CLOUD_API_SECRET,
  });
  try {
    const uploaded = await new Promise((resolve, reject) => {
      cloudinary.uploader
        .upload_stream({ folder: "zohostar", resource_type: "image" }, (error, result) => {
          if (error) return reject(error);
          resolve(result);
        })
        .end(req.body);
    });
    res.json({
      url: uploaded.secure_url,
      publicId: uploaded.public_id,
    });
  } catch (_error) {
    console.error("Cloudinary image upload failed.");
    res.status(502).json({
      error: "Image upload failed. Check Cloudinary configuration and try again.",
    });
  }
};

module.exports.updateContactNotificationEmail = async (req, res) => {
  const value = req.body?.contactNotificationEmail;
  const email = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    req.flash("error", "Enter a valid contact notification email address.");
    return res.redirect("/admin/dashboard");
  }

  await SiteSetting.findOneAndUpdate(
    { _id: "admin-setup" },
    { $set: { contactNotificationEmail: email } },
    { upsert: true, new: true, runValidators: true },
  );
  req.flash("success", `Contact enquiries will be sent to ${email}.`);
  res.redirect("/admin/dashboard");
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
  const wantsJson = req.is("application/json");
  const requestedState = req.body?.isSeen;
  const validStates = [true, false, "true", "false"];
  if (requestedState !== undefined && !validStates.includes(requestedState)) {
    if (wantsJson) {
      return res.status(400).json({ error: "Invalid message status." });
    }
    req.flash("error", "Invalid message status.");
    return res.redirect("/admin/contacts");
  }

  const contact = await Contact.findById(req.params.id);
  if (!contact) {
    if (wantsJson) {
      return res.status(404).json({ error: "Contact message not found." });
    }
    req.flash("error", "Contact message not found.");
    return res.redirect("/admin/contacts");
  }
  contact.isSeen =
    requestedState === undefined
      ? !contact.isSeen
      : requestedState === true || requestedState === "true";
  await contact.save();
  const message = `Message marked ${contact.isSeen ? "read" : "unread"}.`;
  if (wantsJson) {
    return res.json({
      success: true,
      isSeen: contact.isSeen,
      message,
    });
  }
  req.flash("success", message);
  res.redirect("/admin/contacts");
};

module.exports.getContactDetails = async (req, res) => {
  const contact = await Contact.findById(req.params.id);
  if (!contact) {
    return res.status(404).json({ error: "Contact message not found." });
  }
  res.json({
    id: String(contact._id),
    name: contact.name,
    email: contact.email,
    phone: contact.phone || "",
    company: contact.company || "",
    subject: contact.subject,
    message: contact.message,
    receivedAt: formatDateTime(contact.msgDate),
    isSeen: contact.isSeen,
  });
};

module.exports.replyToContact = async (req, res) => {
  const subject =
    typeof req.body?.subject === "string" ? req.body.subject.trim() : "";
  const message =
    typeof req.body?.message === "string" ? req.body.message.trim() : "";
  if (!subject || subject.length > 200 || !message || message.length > 10000) {
    return res.status(400).json({
      error: "Enter a subject and a reply of no more than 10,000 characters.",
    });
  }

  const contact = await Contact.findById(req.params.id);
  if (!contact) {
    return res.status(404).json({ error: "Contact message not found." });
  }

  try {
    await sendContactReply(contact, subject, message);
  } catch (_error) {
    console.error(`Contact reply delivery failed for ${contact._id}.`);
    return res.status(502).json({
      error: "The reply could not be sent. Check the email configuration and try again.",
    });
  }
  res.json({ success: true, message: "Reply sent successfully." });
};

module.exports.deleteContact = async (req, res) => {
  const wantsJson =
    req.is("application/json") ||
    (req.get("Accept") || "").includes("application/json");
  const contact = await Contact.findByIdAndDelete(req.params.id);
  if (!contact) {
    if (wantsJson) {
      return res.status(404).json({ error: "Contact message not found." });
    }
    req.flash("error", "Contact message not found.");
    return res.redirect("/admin/contacts");
  }
  if (wantsJson) {
    return res.json({ success: true, message: "Contact message deleted." });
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
