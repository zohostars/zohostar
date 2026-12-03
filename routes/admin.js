const express = require("express");
const {
  isLoggedIn,
  isAdmin,
  verifyCsrfToken,
  adminInviteLimiter,
} = require("../middleware");
const adminController = require("../controllers/admin");
const backupController = require("../controllers/backup");

const router = express.Router();

router.post(
  "/settings/upload",
  isLoggedIn,
  isAdmin,
  express.raw({
    type: ["image/jpeg", "image/png", "image/webp", "image/gif"],
    limit: "5mb",
  }),
  verifyCsrfToken,
  adminController.uploadImage,
);

// Backups can be larger than the site-wide 64 KB JSON limit, so this route
// parses its own body, and only after the administrator is verified.
router.post(
  "/backup/restore",
  isLoggedIn,
  isAdmin,
  verifyCsrfToken,
  express.json({ limit: "25mb" }),
  backupController.restoreBackup,
);

router.use(verifyCsrfToken);
router.get("/invite/:token", adminController.renderAdministratorInvite);
router.post("/invite/:token", adminController.completeAdministratorInvite);

router.use(isLoggedIn, isAdmin);

router.get("/dashboard", adminController.adminDashboard);
router.get("/settings", adminController.renderWebsiteSettings);
router.post(
  "/settings/contact-email",
  adminController.updateContactNotificationEmail,
);
router.post("/settings/:section", adminController.updateWebsiteContent);
router.get("/contacts", adminController.contactSubmissions);
router.get("/contacts/:id/details", adminController.getContactDetails);
router.patch("/contacts/:id/toggle-seen", adminController.toggleSeen);
router.post("/contacts/:id/reply", adminController.replyToContact);
router.delete("/contacts/:id", adminController.deleteContact);
router.post("/admins", adminInviteLimiter, adminController.inviteAdministrator);
router.get("/backup", backupController.renderBackup);
router.get("/backup/download", backupController.downloadBackup);
router.post("/backup/history/:index/undo", backupController.undoHistory);

module.exports = router;
