const mongoose = require("mongoose");

// Older enquiries (before December 2026) have no phone, company or topics.
// Those fields are therefore checked by the contact controller, not marked
// required here, so older records can still be updated (e.g. marked read).
const contactSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    maxlength: 100,
  },
  email: {
    type: String,
    required: true,
    lowercase: true,
    trim: true,
    maxlength: 254,
  },
  phone: {
    type: String,
    trim: true,
    maxlength: 20,
  },
  company: {
    type: String,
    trim: true,
    maxlength: 150,
  },
  topics: {
    type: [String],
    default: undefined,
  },
  // Human-readable summary of the topics; kept for older records and emails.
  subject: {
    type: String,
    required: true,
    maxlength: 600,
  },
  message: {
    type: String,
    required: true,
    maxlength: 5000,
  },
  msgDate: {
    type: Date,
    required: true,
    default: Date.now,
  },
  // Where the enquiry came from: the contact form or the website chat.
  source: {
    type: String,
    enum: ["form", "chat"],
    default: undefined,
  },
  isSeen: {
    type: Boolean,
    default: false,
  },
});

module.exports = mongoose.model("Contact", contactSchema);
