const Contact = require("../models/contact");
const { getContactNotificationEmail } = require("../utils/contactNotifications");
const { sendContactNotification } = require("../utils/adminEmail");

module.exports.contact = async (req, res) => {
  try {
    const body = req.body || {};
    const fields = [body.name, body.email, body.subject, body.message];
    if (!fields.every((field) => typeof field === "string")) {
      req.flash("error", "Please check the contact form and try again.");
      return res.redirect("/contact");
    }

    const [rawName, rawEmail, rawSubject, rawMessage] = fields;
    const name = rawName.trim();
    const email = rawEmail.trim().toLowerCase();
    const subject = rawSubject.trim();
    const message = rawMessage.trim();
    const validSubject = Contact.schema.path("subject").enumValues.includes(subject);

    if (
      !name ||
      name.length > 100 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      email.length > 254 ||
      !validSubject ||
      !message ||
      message.length > 5000
    ) {
      req.flash("error", "Please check the contact form and try again.");
      return res.redirect("/contact");
    }

    const contact = await Contact.create({ name, email, subject, message });
    try {
      const recipient = await getContactNotificationEmail();
      if (!recipient) {
        throw new Error("No contact notification recipient is configured.");
      }
      await sendContactNotification(recipient, contact);
      req.flash("success", "Thank you. Your message has been received.");
    } catch (notificationError) {
      console.error(
        `Contact ${contact._id} was saved, but its email notification failed:`,
        notificationError,
      );
      req.flash(
        "warning",
        "Your enquiry was received, but its email notification could not be sent. Please contact us directly if you need an immediate response.",
      );
    }
    res.redirect("/contact");
  } catch (error) {
    console.error("Contact form submission failed:", error);
    req.flash("error", "We could not save your message. Please try again.");
    res.redirect("/contact");
  }
};
