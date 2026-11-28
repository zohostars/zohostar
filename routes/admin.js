const express = require("express");
const {
  isLoggedIn,
  isAdmin,
  verifyCsrfToken,
  adminInviteLimiter,
} = require("../middleware");
const adminController = require("../controllers/admin");

const router = express.Router();

router.use(verifyCsrfToken);
router.get("/invite/:token", adminController.renderAdministratorInvite);
router.post("/invite/:token", adminController.completeAdministratorInvite);

router.use(isLoggedIn, isAdmin);

router.get("/dashboard", adminController.adminDashboard);
router.get("/contacts", adminController.contactSubmissions);
router.get("/contacts/:id/details", adminController.getContactDetails);
router.patch("/contacts/:id/toggle-seen", adminController.toggleSeen);
router.delete("/contacts/:id", adminController.deleteContact);
router.post("/admins", adminInviteLimiter, adminController.inviteAdministrator);

module.exports = router;
