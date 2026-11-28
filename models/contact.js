const mongoose = require("mongoose");

const contactSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
  },
  email: {
    type: String,
    required: true,
    lowercase: true,
    trim: true,
  },
  subject: {
    type: String,
    enum: [
      "Website design or development",
      "Custom web app or portal",
      "Zoho CRM",
      "Zoho Books or Inventory",
      "Zoho Desk or customer support",
      "Zoho People, Projects or collaboration",
      "Integrations or workflow automation",
      "Custom app or integration",
      "Something else",
    ],
    required: true,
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
  isSeen: {
    type: Boolean,
    default: false,
  },

});

module.exports = mongoose.model("Contact", contactSchema);
