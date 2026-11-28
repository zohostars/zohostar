const Contact = require("../models/contact");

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

    await Contact.create({
      name,
      email,
      subject,
      message,
    });

    req.flash("success", "Thank you. Your message has been received.");
    res.redirect("/contact");
  } catch (error) {
    console.error("Contact form submission failed:", error);
    req.flash("error", "We could not save your message. Please try again.");
    res.redirect("/contact");
  }
};
