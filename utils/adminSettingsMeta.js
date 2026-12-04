// Labels and help text for the generic Website settings form in the admin.
// The form is generated from the content itself (utils/siteContentDefaults.js),
// so a new field there appears in the admin automatically.

const SECTIONS = [
  { key: "brand", preview: "/", title: "Logo", help: "Leave the default to use the animated Zohostar logo that adapts to dark and light themes. Upload an image only if you want to replace it." },
  { key: "company", preview: "/contact", title: "Contact details", help: "Shown on the Contact page and in the footer. Empty fields are hidden." },
  { key: "header", preview: "/", title: "Header & navigation", help: "Menu links at the top of every page and the button on the right." },
  { key: "homePage", preview: "/", title: "Home page", help: "Hero, services cards, process, project ideas, approach and the closing call to action." },
  { key: "servicesPage", preview: "/services", title: "Services page", help: "Each service block. The anchor ID is used in links such as /services#crm." },
  { key: "workPage", preview: "/work", title: "Work page", help: "Page text. Clients and case studies are edited in “Clients & case studies”; project cards in “Project ideas”." },
  { key: "clients", preview: "/work", title: "Clients & case studies", help: "Shown on the Home and Work pages. Fill in a project title or summary to show a case study for that client on the Work page." },
  { key: "projectIdeas", preview: "/work", title: "Project ideas", help: "Illustrative project cards on the Home page (first three) and the Work page. The category creates the filter buttons." },
  { key: "aboutPage", preview: "/about", title: "About page", help: "Replace the [XX] numbers and the [Name] / [Role] team placeholders with real details. Remove a stat or member to hide it; remove all of them to hide that section." },
  { key: "contactPage", preview: "/contact", title: "Contact page & enquiry form", help: "Topics are the options visitors pick on the enquiry form." },
  { key: "zohoApps", preview: "/", title: "Zoho apps list", help: "The scrolling app tiles on the Home page and the app list on the Services page." },
  { key: "siteFooter", preview: "/", title: "Footer & social links", help: "Footer columns and social profiles. Only social platforms with a link are shown." },
];

const LABELS = {
  logoUrl: "Logo image",
  imageUrl: "Image",
  photoUrl: "Photo",
  titleLine1: "Heading — line 1",
  titleLine2: "Heading — line 2",
  words: "Rotating words (separate with |)",
  title: "Heading",
  highlight: "Highlighted words (shown in italics)",
  eyebrow: "Small label above the heading",
  description: "Description",
  primaryLabel: "Main button text",
  primaryUrl: "Main button link",
  secondaryLabel: "Second link text",
  secondaryUrl: "Second link",
  note: "Small italic note",
  hint: "Hint text",
  linkLabel: "Link text",
  linkUrl: "Link",
  buttonLabel: "Button text",
  buttonUrl: "Button link",
  ctaLabel: "Button text",
  ctaUrl: "Button link",
  label: "Small label",
  tags: "Tags (separate with commas)",
  checks: "Checklist (one item per line)",
  accent: "Accent colour",
  icon: "Icon",
  layout: "Card style",
  panel: "Right-hand panel",
  visual: "Illustration",
  id: "Anchor ID (lowercase, used in /services#id)",
  jumpLabel: "Short name (quick-jump button)",
  panelTitle: "Checklist panel heading",
  panelFooter: "Checklist panel footer",
  whatsapp: "WhatsApp number (with country code)",
  address: "Office address",
  projectTitle: "Case study — project title",
  summary: "Case study — summary",
  industry: "Case study — industry",
  year: "Case study — year",
  scope: "Case study — scope",
  category: "Filter category",
  clientsEyebrow: "Label above the client list",
  footNote: "Note under the stages",
  allLabel: "“All” filter text",
  successTitle: "Thank-you heading",
  successHighlight: "Thank-you highlighted words",
  successText: "Thank-you message",
  topicsLabel: "Topics question",
  privacyNote: "Note beside the send button",
  brandDescription: "Short description under the logo",
  bottomNote: "Bottom line (right side)",
  platform: "Platform",
  value: "Number (e.g. 40+)",
  role: "Role",
  url: "Link",
  name: "Name",
  subtitle: "Sub-heading",
};

const GROUP_LABELS = {
  hero: "Top of page (hero)",
  apps: "Zoho apps strip",
  clients: "Clients strip",
  services: "Services cards",
  process: "Process",
  projects: "Project ideas section",
  approach: "Approach",
  cta: "Closing call to action",
  story: "Story",
  stats: "Statistics",
  values: "Values",
  team: "Team",
  members: "Team members",
  ecosystem: "Zoho apps section",
  pipeline: "Development process (6 stages)",
  ideas: "Project ideas section",
  nextSteps: "“What happens next”",
  form: "Enquiry form",
  topics: "Enquiry topics",
  items: "Items",
  cards: "Cards",
  steps: "Steps",
  links: "Links",
  columns: "Footer columns",
  socialLinks: "Social links",
  paragraphs: "Paragraphs",
};

const TEXTAREA_KEYS = new Set([
  "description",
  "checks",
  "summary",
  "address",
  "brandDescription",
  "successText",
  "paragraphs",
]);

// Lists that keep a fixed set of rows (no add/remove buttons).
const FIXED_LISTS = new Set(["socialLinks"]);

const OPTION_LABELS = {
  "featured-app": "Wide — with mini app",
  "featured-flow": "Wide — with integration flow",
  standard: "Standard",
  checks: "Checklist",
  app: "Mini app preview + tags",
  flow: "Integration flow + checklist",
  pipeline: "Sales pipeline",
  invoice: "Paid invoice",
  tasks: "Task list",
};

const { FIELD_OPTIONS } = require("./siteContentDefaults");

// An empty copy of a list item, used for the "Add" button. Choice fields keep
// a valid first option so the saved item always passes validation.
function blank(value, key = "") {
  if (Array.isArray(value)) return [];
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, blank(v, k)]));
  }
  if (FIELD_OPTIONS[key]) return FIELD_OPTIONS[key][0];
  if (key === "icon") return "star";
  return "";
}

function itemTitle(item, index) {
  if (typeof item === "string") return item ? item.slice(0, 60) : `Item ${index + 1}`;
  const name = item && (item.title || item.name || item.label || item.platform || item.value);
  return name ? String(name).slice(0, 70) : `Item ${index + 1}`;
}

function humanize(key) {
  return String(key)
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/^./, (c) => c.toUpperCase());
}

function labelFor(key) {
  return LABELS[key] || humanize(key);
}

function groupLabelFor(key) {
  return GROUP_LABELS[key] || humanize(key);
}

module.exports = {
  SECTIONS,
  TEXTAREA_KEYS,
  FIXED_LISTS,
  OPTION_LABELS,
  labelFor,
  groupLabelFor,
  blank,
  itemTitle,
  humanize,
};
