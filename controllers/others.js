const Contact = require("../models/contact");

module.exports.contact = async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();
    const email = String(req.body.email || "").trim().toLowerCase();
    const subject = String(req.body.subject || "").trim();
    const message = String(req.body.message || "").trim();

    if (
      !name ||
      name.length > 100 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      email.length > 254 ||
      !subject ||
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
