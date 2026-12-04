module.exports.homePage = (req, res) => {
  res.render("site/home.ejs");
};

module.exports.about = (req, res) => {
  res.render("site/about.ejs", { bodyClass: "page-serif" });
};

module.exports.services = (req, res) => {
  res.render("site/services.ejs");
};

module.exports.work = (req, res) => {
  res.render("site/work.ejs");
};

module.exports.privacy = (req, res) => {
  res.render("site/privacy.ejs");
};

module.exports.terms = (req, res) => {
  res.render("site/terms.ejs");
};

function readFlashJson(req, key) {
  const [raw] = req.flash(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

module.exports.contact = (req, res) => {
  const topics = res.locals.siteContent.contactPage.topics;
  const saved = readFlashJson(req, "contactForm");
  const errors = readFlashJson(req, "contactErrors") || {};
  const sent = req.flash("contactSent").length > 0;
  const [notice] = req.flash("contactNotice");
  const [formError] = req.flash("contactError");

  let form = saved;
  if (!form) {
    // /contact?topic=Zoho%20CRM preselects a topic (used by the Services page).
    const requested = typeof req.query.topic === "string" ? req.query.topic.slice(0, 100) : "";
    const normalize = (value) => value.toLowerCase().replace(/[^a-z0-9]/g, "").replace(/s$/, "");
    const wanted = normalize(requested);
    const match =
      wanted &&
      topics.find((topic) => {
        const name = normalize(topic);
        return name && (name === wanted || wanted.startsWith(name) || name.startsWith(wanted));
      });
    form = { topics: match ? [match] : [] };
  }

  res.render("site/contact.ejs", {
    form,
    errors,
    sent,
    notice: notice || "",
    formError: formError || "",
  });
};
