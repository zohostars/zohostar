module.exports.homePage = (req, res) => {
  res.render("zohostar/home.ejs");
};

module.exports.about = (req, res) => {
  res.render("others/about.ejs");
};
module.exports.services = (req, res) => {
  res.render("others/services.ejs");
};
module.exports.projects = (req, res) => {
  res.render("others/projects.ejs");
};
module.exports.privacy = (req, res) => {
  res.render("others/privacy.ejs");
};
module.exports.terms = (req, res) => {
  res.render("others/terms.ejs");
};
module.exports.contact = (req, res) => {
  res.render("others/contact.ejs");
};
