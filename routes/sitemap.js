const express = require("express");

const router = express.Router();
const pages = ["/", "/about", "/services", "/projects", "/contact", "/privacy", "/terms"];

router.get("/sitemap.xml", (req, res) => {
  const baseUrl = (process.env.DOMAIN || "https://zohostar.com").replace(/\/$/, "");
  const urls = pages
    .map((page) => `<url><loc>${baseUrl}${page}</loc></url>`)
    .join("");

  res.type("application/xml").send(
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`,
  );
});

router.get("/robots.txt", (req, res) => {
  const baseUrl = (process.env.DOMAIN || "https://zohostar.com").replace(/\/$/, "");
  res.type("text/plain").send(
    `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /login\nDisallow: /signup\n\nSitemap: ${baseUrl}/sitemap.xml\n`,
  );
});

module.exports = router;
