const express = require("express");
const authController = require("../controllers/adminAuth");
const { verifyCsrfToken } = require("../middleware");

const router = express.Router();

router.use(verifyCsrfToken);
router.get("/signup", authController.renderInitialSignup);
router.post("/signup/send-code", authController.sendInitialSignupCode);
router.get("/signup/verify", authController.renderSignupVerification);
router.post("/signup/verify", authController.verifyInitialSignupEmail);
router.get("/signup/password", authController.renderInitialPasswordForm);
router.post("/signup/password", authController.createInitialAdmin);

router.get("/login", authController.renderLogin);
router.post("/login", authController.loginWithPassword);
router.get("/login/verify", authController.renderLoginVerification);
router.post("/login/verify", authController.verifyLoginCode);
router.post("/login/verify/resend", authController.resendLoginCode);
router.post("/logout", authController.logout);

module.exports = router;
