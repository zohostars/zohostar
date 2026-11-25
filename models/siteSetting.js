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
  },
  { versionKey: false },
);

module.exports = mongoose.model("SiteSetting", siteSettingSchema);
