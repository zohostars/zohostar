const Contact = require("../models/contact");
const { getContactNotificationEmail } = require("../utils/contactNotifications");
const { sendContactNotification, sendContactThankYou } = require("../utils/adminEmail");

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Accepts Indian and international numbers: digits with optional +, spaces,
// dashes and brackets. 10 digits for a plain Indian mobile, 7–15 otherwise.
function normalizePhone(raw) {
  const value = raw.trim().replace(/\s+/g, " ");
  if (!/^[0-9+()\-\s]{7,20}$/.test(value)) return null;
  if ((value.match(/\+/g) || []).length > 1 || (value.includes("+") && !value.startsWith("+"))) {
    return null;
  }
  const digits = value.replace(/\D/g, "");
  if (digits.length < 7 || digits.length > 15) return null;
  if (!value.startsWith("+") && digits.length === 10 && !/^[6-9]/.test(digits)) {
    // A 10-digit number without a country code is treated as an Indian mobile.
    return null;
  }
  return value;
}

const asText = (value) => (typeof value === "string" ? value : "");

module.exports.contact = async (req, res) => {
  const body = req.body || {};
  const allowedTopics = res.locals.siteContent.contactPage.topics
    .map((topic) => String(topic).trim())
    .filter(Boolean);

  const form = {
    name: asText(body.name).trim().slice(0, 100),
    email: asText(body.email).trim().toLowerCase().slice(0, 254),
    phone: asText(body.phone).trim().slice(0, 20),
    company: asText(body.company).trim().slice(0, 150),
    message: asText(body.message).trim().slice(0, 5000),
    topics: (Array.isArray(body.topics) ? body.topics : [body.topics])
      .filter((topic) => typeof topic === "string")
      .map((topic) => topic.trim())
      .filter((topic, index, list) => allowedTopics.includes(topic) && list.indexOf(topic) === index),
  };

  const errors = {};
  if (!form.name) errors.name = "Please enter your name.";
  if (!EMAIL_PATTERN.test(form.email)) errors.email = "Please enter a valid email address.";
  const phone = form.phone ? normalizePhone(form.phone) : null;
  if (!form.phone) errors.phone = "Please enter your mobile number.";
  else if (!phone) errors.phone = "Please enter a valid mobile number, e.g. +91 98765 43210.";
  if (allowedTopics.length && !form.topics.length) {
    errors.topics = "Choose at least one topic.";
  }
  if (!form.message) errors.message = "Please write a short message.";

  if (Object.keys(errors).length) {
    req.flash("contactForm", JSON.stringify(form));
    req.flash("contactErrors", JSON.stringify(errors));
    req.flash("contactError", "Please check the highlighted fields and try again.");
    return res.redirect("/contact#enquiry");
  }

  let contact;
  try {
    contact = await Contact.create({
      name: form.name,
      email: form.email,
      phone,
      company: form.company || undefined,
      topics: form.topics,
      subject: form.topics.length ? form.topics.join(", ") : "General enquiry",
      message: form.message,
    });
  } catch (error) {
    console.error("Contact form submission failed:", error);
    req.flash("contactForm", JSON.stringify(form));
    req.flash("contactError", "We could not save your message. Please try again.");
    return res.redirect("/contact#enquiry");
  }

  try {
    const recipient = await getContactNotificationEmail();
    if (!recipient) {
      throw new Error("No contact notification recipient is configured.");
    }
    await sendContactNotification(recipient, contact);
  } catch (notificationError) {
    console.error(
      `Contact ${contact._id} was saved, but its email notification failed:`,
      notificationError,
    );
    req.flash(
      "contactNotice",
      "Your enquiry was received, but our email alert could not be sent. If it's urgent, please also email or call us directly.",
    );
  }
  // The visitor's thank-you email must never block or fail the submission.
  try {
    await sendContactThankYou(contact);
  } catch (thankYouError) {
    console.error(`Thank-you email for contact ${contact._id} could not be sent:`, thankYouError);
  }
  req.flash("contactSent", "1");
  res.redirect("/contact#enquiry");
};

module.exports.normalizePhone = normalizePhone;
