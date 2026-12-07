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

// Website chat assistant. The chat itself runs in the browser (public/js/chat.js);
// once the visitor has given their name and email, the answers are saved as an
// enquiry and the chat is emailed to the chat inbox (CHAT_NOTIFICATION_EMAIL,
// info@zohostar.com by default) and to the contact-alert address if different.
const CHAT_SERVICES = [
  "Zoho Books & finance",
  "Zoho CRM & sales",
  "Zoho Creator / custom app",
  "Zoho Inventory",
  "Website",
  "Something else",
];

module.exports.chat = async (req, res) => {
  const body = req.body || {};
  if (asText(body.website)) return res.json({ ok: true }); // honeypot
  const service = asText(body.service).trim();
  const chat = {
    service: CHAT_SERVICES.includes(service) ? service : "Something else",
    need: asText(body.need).trim().slice(0, 2000),
    name: asText(body.name).trim().slice(0, 100),
    email: asText(body.email).trim().toLowerCase().slice(0, 254),
    phoneRaw: asText(body.phone).trim().slice(0, 20),
  };
  const errors = {};
  if (!chat.name) errors.name = "Please tell us your name.";
  if (!EMAIL_PATTERN.test(chat.email)) errors.email = "That email doesn't look right. Please check it.";
  const phone = chat.phoneRaw ? normalizePhone(chat.phoneRaw) : null;
  if (chat.phoneRaw && !phone) errors.phone = "Please enter a valid number, e.g. +91 98765 43210, or skip it.";
  if (Object.keys(errors).length) return res.status(400).json({ ok: false, errors });

  const transcript = [
    "Assistant: Hi! What can we help you with?",
    `Visitor: ${chat.service}`,
    "Assistant: Tell us a little about what you need.",
    `Visitor: ${chat.need || "(skipped)"}`,
    "Assistant: What's your name?",
    `Visitor: ${chat.name}`,
    "Assistant: Which email should we reply to?",
    `Visitor: ${chat.email}`,
    "Assistant: A phone or WhatsApp number? (optional)",
    `Visitor: ${phone || "(skipped)"}`,
  ].join("\n");

  let contact;
  try {
    contact = await Contact.create({
      name: chat.name,
      email: chat.email,
      phone: phone || undefined,
      topics: [chat.service],
      subject: `Website chat: ${chat.service}`,
      message: transcript,
      source: "chat",
    });
  } catch (error) {
    console.error("Website chat could not be saved:", error);
    return res.status(500).json({ ok: false, message: "We couldn't save your message. Please try again." });
  }

  const recipients = new Set([
    (process.env.CHAT_NOTIFICATION_EMAIL || "info@zohostar.com").trim().toLowerCase(),
  ]);
  try {
    const alertEmail = await getContactNotificationEmail();
    if (alertEmail) recipients.add(String(alertEmail).trim().toLowerCase());
  } catch (error) {
    console.error("Could not read the contact alert address:", error);
  }
  let notified = false;
  for (const recipient of recipients) {
    try {
      await sendContactNotification(recipient, contact, { via: "chat" });
      notified = true;
    } catch (error) {
      console.error(`Chat ${contact._id} was saved, but the email to ${recipient} failed:`, error);
    }
  }
  try {
    await sendContactThankYou(contact);
  } catch (error) {
    console.error(`Thank-you email for chat ${contact._id} could not be sent:`, error);
  }
  res.json({ ok: true, notified });
};

module.exports.CHAT_SERVICES = CHAT_SERVICES;
module.exports.normalizePhone = normalizePhone;
