const express = require("express");
const authController = require("../controllers/adminAuth");
const {
  verifyCsrfToken,
  authenticationLimiter,
  verificationCodeLimiter,
} = require("../middleware");

const router = express.Router();

router.use(verifyCsrfToken);
router.get("/signup", authController.renderInitialSignup);
router.post(
  "/signup/send-code",
  authenticationLimiter,
  verificationCodeLimiter,
  authController.sendInitialSignupCode,
);
router.get("/signup/verify", authController.renderSignupVerification);
router.post(
  "/signup/verify",
  authenticationLimiter,
  authController.verifyInitialSignupEmail,
);
router.get("/signup/password", authController.renderInitialPasswordForm);
router.post(
  "/signup/password",
  authenticationLimiter,
  authController.createInitialAdmin,
);

router.get("/login", authController.renderLogin);
router.post("/login", authenticationLimiter, authController.loginWithPassword);
router.get("/login/verify", authController.renderLoginVerification);
router.post("/login/verify", authenticationLimiter, authController.verifyLoginCode);
router.post(
  "/login/verify/resend",
  authenticationLimiter,
  verificationCodeLimiter,
  authController.resendLoginCode,
);
router.post("/logout", authController.logout);

module.exports = router;
