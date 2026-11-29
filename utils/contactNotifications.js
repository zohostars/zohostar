const SiteSetting = require("../models/siteSetting");
const User = require("../models/user");

const SETTING_ID = "admin-setup";
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeEmail(value, source) {
  if (typeof value !== "string" || !value.trim()) return "";
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    throw new Error(`${source} contains an invalid contact notification email.`);
  }
  return email;
}

module.exports.getContactNotificationEmail = async (defaultEmail = "") => {
  const setting = await SiteSetting.findById(SETTING_ID).select(
    "contactNotificationEmail",
  );
  const savedEmail = normalizeEmail(
    setting?.contactNotificationEmail,
    "Site settings",
  );
  if (savedEmail) return savedEmail;

  const environmentEmail = normalizeEmail(
    process.env.CONTACT_NOTIFICATION_EMAIL,
    "CONTACT_NOTIFICATION_EMAIL",
  );
  if (environmentEmail) return environmentEmail;

  const fallbackEmail = normalizeEmail(defaultEmail, "Administrator account");
  if (fallbackEmail) return fallbackEmail;

  const administrator = await User.findOne({
    role: "admin",
    isActive: true,
    isVerified: true,
  }).select("email");
  return normalizeEmail(administrator?.email, "Administrator account");
};
