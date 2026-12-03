const express = require("express");
const router = express.Router();
const homeController = require("../controllers/home.js");

router.get("/", homeController.homePage);
router.get("/about", homeController.about);
router.get("/services", homeController.services);
router.get("/work", homeController.work);
router.get("/projects", (req, res) => res.redirect(301, "/work"));
router.get("/privacy", homeController.privacy);
router.get("/terms", homeController.terms);
router.get("/contact", homeController.contact);

module.exports = router;
