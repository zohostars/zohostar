const express = require("express");
const router = express.Router();
const othersController = require("../controllers/others");
const { verifyCsrfToken, contactSubmissionLimiter } = require("../middleware");

router.use(verifyCsrfToken);
router.post("/contact", contactSubmissionLimiter, othersController.contact);
router.post("/chat", contactSubmissionLimiter, othersController.chat);

module.exports = router;
