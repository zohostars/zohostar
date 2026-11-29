const mongoose = require("mongoose");

const siteSettingSchema = new mongoose.Schema(
  {
    _id: String,
    adminSetupComplete: {
      type: Boolean,
      default: false,
    },
    adminSetupLock: String,
    adminSetupLockExpires: Date,
    contactNotificationEmail: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: 254,
      match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    },
    websiteContent: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  { versionKey: false },
);

module.exports = mongoose.model("SiteSetting", siteSettingSchema);
