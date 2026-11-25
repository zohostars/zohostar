const mongoose = require("mongoose");
const passportLocalMongoose =
  require("passport-local-mongoose").default ||
  require("passport-local-mongoose");

const Schema = mongoose.Schema;

const userSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    role: {
      type: String,
      enum: ["admin"],
      default: "admin",
    },
    isActive: {
      type: Boolean,
      default: true,
    },

    isVerified: {
      type: Boolean,
      default: false,
    },

    otp: String,
    otpExpires: Date,
    otpSentAt: Date,
    otpAttempts: {
      type: Number,
      default: 0,
    },
    invitationToken: String,
    invitationExpires: Date,
    invitationLock: String,
    invitationLockExpires: Date,
  },
  {
    timestamps: true,
  },
);
// Passport-local plugin
userSchema.plugin(passportLocalMongoose, {
  usernameField: "email",
  limitAttempts: true,
  maxAttempts: 3,
  interval: 100,
  maxInterval: 300000,
  unlockInterval: 60000,
  errorMessages: {
    MissingPasswordError: "No password was given",
    AttemptTooSoonError: "Account is currently locked. Try again later",
    TooManyAttemptsError:
      "Too many unsuccessful login attempts. Please try again in 5 minutes.",
    NoSaltValueStoredError: "Authentication failed. No salt value stored",
    IncorrectPasswordError: "Invalid email or password",
    IncorrectUsernameError: "Invalid email or password",
    MissingUsernameError: "Email is required",
    UserExistsError: "This email is already registered!",
  },
});

module.exports = mongoose.model("User", userSchema);
