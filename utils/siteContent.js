const SiteSetting = require("../models/siteSetting");

const SOCIAL_PLATFORMS = [
  "Instagram",
  "LinkedIn",
  "YouTube",
  "Facebook",
  "X",
  "WhatsApp",
  "Pinterest",
  "TikTok",
  "Threads",
  "GitHub",
  "Telegram",
  "Snapchat",
];

const DEFAULT_SITE_CONTENT = {
  brand: {
    logoUrl: "/images/zohostar-logo.svg",
  },
  navigation: {
    links: [
      { label: "Home", url: "/" },
      { label: "Services", url: "/services" },
      { label: "Projects", url: "/projects" },
      { label: "Contact", url: "/contact" },
    ],
  },
  footer: {
    brandDescription:
      "Thoughtful websites, custom apps and connected business tools designed to make everyday work simpler.",
    columns: [
      {
        title: "Explore",
        links: [
          { label: "Services", url: "/services" },
          { label: "Project examples", url: "/projects" },
          { label: "About us", url: "/about" },
        ],
      },
      {
        title: "Get in touch",
        links: [
          { label: "info@zohostar.com", url: "mailto:info@zohostar.com" },
          { label: "Send an enquiry", url: "/contact" },
          { label: "Privacy", url: "/privacy" },
          { label: "Terms", url: "/terms" },
        ],
      },
      {
        title: "Services",
        links: [
          { label: "Website development", url: "/services#web" },
          { label: "Custom apps & portals", url: "/services#apps" },
          { label: "Zoho CRM", url: "/services#crm" },
          { label: "Books & Inventory", url: "/services#operations" },
          { label: "Zoho Desk & team apps", url: "/services#workspaces" },
          { label: "Integrations & workflows", url: "/services#integrations" },
        ],
      },
    ],
    socialLinks: [
      { platform: "Instagram", url: "https://www.instagram.com/zohostar/" },
      {
        platform: "LinkedIn",
        url: "https://www.linkedin.com/company/zohostar/",
      },
      { platform: "YouTube", url: "https://www.youtube.com/@zohostar" },
      { platform: "Facebook", url: "https://www.facebook.com/zohostar/" },
      { platform: "X", url: "https://x.com/zohostar" },
      ...SOCIAL_PLATFORMS.filter(
        (platform) =>
          !["Instagram", "LinkedIn", "YouTube", "Facebook", "X"].includes(
            platform,
          ),
      ).map((platform) => ({ platform, url: "" })),
    ],
    bottomNote: "Built for thoughtful, dependable business systems.",
  },
  home: {
    hero: {
      eyebrow: "A calmer way to run your business",
      title: "Good work deserves",
      highlight: "good systems.",
      words: "good systems.|calmer days.|connected teams.|custom websites.|business apps.",
      description:
        "We help growing teams bring customer, finance and everyday operations together with Zoho—and build custom websites and business apps around the way your business actually works.",
      primaryLabel: "Tell us what you need",
      primaryUrl: "/contact",
      secondaryLabel: "Explore our services",
      secondaryUrl: "/services",
      note: "Clear advice. Thoughtful builds. Support from real people.",
      footerLine:
        "Thoughtful Zoho and digital solutions for everyday business",
    },
    servicesSection: {
      eyebrow: "What we help with",
      title: "Less busywork.",
      highlight: "More good work.",
      description:
        "From the first conversation to the final handover, we make your Zoho tools useful and add custom websites or apps where they help your team most.",
      cards: [
        {
          number: "01",
          icon: "↗",
          tone: "coral",
          title: "Custom websites & apps",
          description:
            "Build a polished website or a practical app around the way your business and customers work.",
          linkLabel: "Explore website services",
          url: "/services#web",
        },
        {
          number: "02",
          icon: "↗",
          tone: "green",
          title: "Customer relationships",
          description:
            "Organise leads, follow-ups and customer conversations with a CRM shaped around your sales process.",
          linkLabel: "Zoho CRM",
          url: "/services#crm",
        },
        {
          number: "03",
          icon: "⌁",
          tone: "green",
          title: "Finance & operations",
          description:
            "Bring invoicing, expenses, stock and routine approvals into a clearer, more reliable flow.",
          linkLabel: "Books & operations",
          url: "/services#operations",
        },
        {
          number: "04",
          icon: "✳",
          tone: "blue",
          title: "Connected workspaces",
          description:
            "Connect service, people and project tools so your team can spend less time switching between tabs.",
          linkLabel: "Explore Zoho apps",
          url: "/services#workspaces",
        },
      ],
    },
    approach: {
      eyebrow: "A considered approach",
      title: "Technology should fit",
      highlight: "your people.",
      description:
        "We start by listening. Then we map the small, everyday details that make your business yours—before we configure a screen or build a custom website or app.",
      linkLabel: "A little about us",
      url: "/about",
    },
    process: {
      eyebrow: "A clear, collaborative process",
      title: "From first thought to",
      highlight: "ready for real work.",
      description:
        "Good digital tools come from understanding the people and process behind them. We keep each step clear, useful and collaborative.",
      steps: [
        {
          index: "01 / Understand",
          title: "Start with your goals",
          description:
            "We learn what you need to achieve, who the solution is for and which parts of your current process need to work better.",
        },
        {
          index: "02 / Shape",
          title: "Design the right fit",
          description:
            "We agree on the approach, key features and priorities—whether that means a website, a custom app or a connected Zoho setup.",
        },
        {
          index: "03 / Build & refine",
          title: "Make it useful",
          description:
            "We build, configure and test with your feedback, then provide a considered handover so your team knows what to do next.",
        },
      ],
    },
    projectIdeas: {
      eyebrow: "Ways we can help",
      title: "Made for real",
      highlight: "working days.",
      description:
        "These are examples of the kinds of projects we can shape together—not a list of client case studies.",
      cards: [
        {
          tag: "Customer growth",
          title: "A clearer path from first enquiry to loyal customer.",
          description:
            "Help visitors understand your offer and take a clear next step.",
          imageUrl: "/images/Collaborative%20Office%20Consultation.png",
        },
        {
          tag: "Finance workflows",
          title: "Less chasing, more confidence in the numbers.",
          description:
            "Bring invoices and everyday finance work into a clearer flow.",
          imageUrl: "/images/Focused%20Office%20Document%20Review.png",
        },
        {
          tag: "Team operations",
          title: "A workspace that keeps the whole team in step.",
          description:
            "Connect people, projects and customer work in one workspace.",
          imageUrl: "/images/Collaborative%20Teamwork%20in%20a%20Modern%20Office.png",
        },
      ],
      disclaimer:
        "Illustrative project concepts. Specific scope and outcomes depend on your business needs.",
      linkLabel: "Explore project ideas",
      url: "/projects",
    },
    cta: {
      eyebrow: "Start with a conversation",
      title: "What would you like to",
      highlight: "make easier?",
      buttonLabel: "Let’s talk",
      url: "/contact",
    },
  },
  about: {
    hero: {
      eyebrow: "About Zohostar",
      title: "Thoughtful technology,",
      highlight: "human first.",
      description:
        "Zohostar helps businesses build useful digital experiences—from websites and custom apps to connected Zoho workflows.",
    },
    story: {
      eyebrow: "How we think",
      title: "Start with the work,",
      highlight: "not the software.",
      paragraphs: [
        "Every business has its own rhythm: the way it meets a customer, keeps a promise, and gets work over the line. Our approach is to understand that rhythm first, then shape technology around it.",
        "That may mean a clear, responsive website, a custom app for a unique process, a better-connected Zoho setup, or a combination of all three. We aim for useful, understandable digital tools your team can own.",
      ],
      imageUrl: "/images/Collaborative%20Office%20Consultation.png",
      imageAlt: "A team discussing a project around a table",
      linkLabel: "Tell us about your business",
      url: "/contact",
    },
    values: [
      {
        number: "01",
        title: "Listen closely",
        description:
          "We ask about the real process behind the request, including the small exceptions that matter.",
      },
      {
        number: "02",
        title: "Keep it clear",
        description:
          "We favour sensible setup and useful documentation over complexity for its own sake.",
      },
      {
        number: "03",
        title: "Build together",
        description:
          "Your people know the work best. We make room for feedback and practical handover.",
      },
    ],
  },
  services: {
    hero: {
      eyebrow: "Our services",
      title: "Websites, apps and systems",
      highlight: "built around you.",
      description:
        "We design and build responsive websites and custom applications, and help businesses configure Zoho and connect their everyday tools. We shape the work around your goals and requirements.",
    },
    items: [
      {
        id: "web",
        number: "01",
        eyebrow: "Digital presence",
        title: "Websites & digital experiences",
        description:
          "Plan and build a responsive website that makes your offer clear and guides visitors to a useful next step. We can shape the page structure, visual direction and interactive details around your audience and business goals.",
        linkLabel: "Discuss a website",
      },
      {
        id: "apps",
        number: "02",
        eyebrow: "Custom software",
        title: "Custom apps & portals",
        description:
          "Turn a specific process into a practical web application, internal tool or customer portal. We start by agreeing on the workflows and essential features, then shape an approach that fits your users and existing systems.",
        linkLabel: "Discuss an app idea",
      },
      {
        id: "crm",
        number: "03",
        eyebrow: "Customer relationships",
        title: "Zoho CRM",
        description:
          "Set up leads, accounts, deals and follow-ups to match your sales journey. We can help with fields, layouts, automations, reports and a considered data import.",
        linkLabel: "Talk about CRM",
      },
      {
        id: "operations",
        number: "04",
        eyebrow: "Finance & inventory",
        title: "Zoho Books & Inventory",
        description:
          "Make routine finance and inventory work easier to follow, from invoices and expenses to stock movements and approvals—based on your accounting and operational needs.",
        linkLabel: "Talk about Books & Inventory",
      },
      {
        id: "workspaces",
        number: "05",
        eyebrow: "Teams & service",
        title: "Zoho Desk, People & Projects",
        description:
          "Bring customer support, internal people processes and project delivery into clearer shared workflows, with roles and visibility suited to your team. We can also discuss marketing, analytics and other Zoho apps.",
        linkLabel: "Talk about team apps",
      },
      {
        id: "integrations",
        number: "06",
        eyebrow: "Custom workflows",
        title: "Zoho Creator & integrations",
        description:
          "When standard screens don’t quite fit, explore a custom app or connect the tools you already use. We’ll first check the requirements, integrations and available plan features together.",
        linkLabel: "Discuss a workflow",
      },
    ],
    cta: {
      eyebrow: "Not sure where to begin?",
      title: "Let’s find the",
      highlight: "right first step.",
      buttonLabel: "Get in touch",
      url: "/contact",
    },
  },
  partners: {
    eyebrow: "Working together",
    title: "Trusted partners",
    description:
      "A few of the teams and tools we work with.",
    items: [{ name: "", url: "", logoUrl: "" }],
  },
};

const SITE_CONTENT_SECTIONS = Object.keys(DEFAULT_SITE_CONTENT);
const CACHE_TTL_MS = 15_000;
let cachedContent;
let cacheExpiresAt = 0;

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function mergeWithDefaults(defaultValue, storedValue) {
  if (Array.isArray(defaultValue)) {
    if (!Array.isArray(storedValue)) return clone(defaultValue);
    const itemDefault = defaultValue[0];
    return storedValue.map((item, index) =>
      mergeWithDefaults(defaultValue[index] || itemDefault || {}, item),
    );
  }
  if (isRecord(defaultValue)) {
    const stored = isRecord(storedValue) ? storedValue : {};
    return Object.fromEntries(
      Object.entries(defaultValue).map(([key, defaultEntry]) => [
        key,
        mergeWithDefaults(defaultEntry, stored[key]),
      ]),
    );
  }
  return storedValue === undefined ? defaultValue : storedValue;
}

async function getSiteContent() {
  if (cachedContent && Date.now() < cacheExpiresAt) return cachedContent;
  const settings = await SiteSetting.findById("admin-setup")
    .select("websiteContent")
    .lean();
  cachedContent = mergeWithDefaults(
    DEFAULT_SITE_CONTENT,
    settings?.websiteContent,
  );
  cacheExpiresAt = Date.now() + CACHE_TTL_MS;
  return cachedContent;
}

function invalidateSiteContentCache() {
  cachedContent = undefined;
  cacheExpiresAt = 0;
}

function validateSiteContent(section, content, baseContent) {
  if (!SITE_CONTENT_SECTIONS.includes(section) || !isRecord(content)) {
    throw new Error("Choose a valid website settings section.");
  }

  const assertPatchShape = (expected, patch) => {
    if (patch === undefined) return;
    if (Array.isArray(expected)) {
      if (!Array.isArray(patch)) {
        throw new Error("Website settings contain an invalid list.");
      }
      if (expected.length) {
        patch.forEach((entry) => assertPatchShape(expected[0], entry));
      }
      return;
    }
    if (isRecord(expected)) {
      if (!isRecord(patch)) {
        throw new Error("Website settings contain an invalid section.");
      }
      Object.entries(patch).forEach(([key, patchValue]) => {
        if (!Object.prototype.hasOwnProperty.call(expected, key)) {
          throw new Error("Website settings contain an unknown field.");
        }
        assertPatchShape(expected[key], patchValue);
      });
      return;
    }
    if (typeof patch !== typeof expected) {
      throw new Error("Website settings contain an invalid field.");
    }
  };
  assertPatchShape(DEFAULT_SITE_CONTENT[section], content);
  const normalized = mergeWithDefaults(
    baseContent || DEFAULT_SITE_CONTENT[section],
    content,
  );
  const assertShape = (expected, actual) => {
    if (Array.isArray(expected)) {
      if (!Array.isArray(actual)) {
        throw new Error("Website settings contain an invalid list.");
      }
      if (expected.length) {
        actual.forEach((entry) => assertShape(expected[0], entry));
      }
      return;
    }
    if (isRecord(expected)) {
      if (!isRecord(actual)) {
        throw new Error("Website settings contain an invalid section.");
      }
      Object.entries(expected).forEach(([key, expectedValue]) =>
        assertShape(expectedValue, actual[key]),
      );
      return;
    }
    if (typeof actual !== typeof expected) {
      throw new Error("Website settings contain an invalid field.");
    }
  };
  assertShape(DEFAULT_SITE_CONTENT[section], normalized);
  const visit = (value, key) => {
    if (typeof value === "string") {
      if (value.length > 5000) {
        throw new Error("Website text fields must be 5,000 characters or fewer.");
      }
      if (key === "url" || key === "href" || key.endsWith("Url")) {
        const url = value.trim();
        const safeRelative = url.startsWith("/") && !url.startsWith("//");
        const safeFragment = url.startsWith("#");
        const safeProtocol =
          /^(https?:\/\/|mailto:|tel:)/i.test(url) &&
          !/[\u0000-\u001f]/.test(url);
        if (url && !safeRelative && !safeFragment && !safeProtocol) {
          throw new Error("Links must use a site path, HTTPS, email, or telephone URL.");
        }
        if (
          url &&
          ["logoUrl", "imageUrl"].includes(key) &&
          !safeRelative &&
          !/^https:\/\/res\.cloudinary\.com\/[a-z0-9_-]+\/image\/upload\//i.test(
            url,
          )
        ) {
          throw new Error("Images must use a site path or a Cloudinary image URL.");
        }
      }
      return;
    }
    if (Array.isArray(value)) {
      if (value.length > 30) {
        throw new Error("A settings list cannot contain more than 30 items.");
      }
      value.forEach((entry) => visit(entry, key));
      return;
    }
    if (isRecord(value)) {
      Object.entries(value).forEach(([childKey, childValue]) =>
        visit(childValue, childKey),
      );
    }
  };
  visit(normalized, "");
  return normalized;
}

module.exports = {
  DEFAULT_SITE_CONTENT,
  SITE_CONTENT_SECTIONS,
  SOCIAL_PLATFORMS,
  getSiteContent,
  invalidateSiteContentCache,
  mergeWithDefaults,
  validateSiteContent,
};
