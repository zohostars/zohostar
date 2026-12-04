// Default website content for the 2026 redesign. Every value here can be
// edited from /admin/settings. Values are strings (or lists of objects/strings)
// so the admin form and the server validator can check their shape.
//
// Conventions used by the admin form:
//   accent  -> one of blue | green | yellow | red
//   icon    -> a name from utils/icons.js
//   *Url    -> a link or image address
//   tags    -> comma-separated words
//   checks  -> one item per line
// Lists whose first item is empty are hidden on the site until filled in.

const SOCIAL_PLATFORMS = [
  "LinkedIn",
  "Instagram",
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

const DEFAULT_SOCIAL_URLS = {
  LinkedIn: "https://www.linkedin.com/company/zohostar/",
  Instagram: "https://www.instagram.com/zohostar/",
  YouTube: "https://www.youtube.com/@zohostar",
  Facebook: "https://www.facebook.com/zohostar/",
  X: "https://x.com/zohostar",
};

const cta = (eyebrow, title, highlight, description, buttonLabel, linkLabel, linkUrl) => ({
  eyebrow,
  title,
  highlight,
  description,
  buttonLabel,
  buttonUrl: "/contact",
  linkLabel,
  linkUrl,
});

const DEFAULT_SITE_CONTENT = {
  brand: {
    logoUrl: "/images/zohostar-logo.svg",
  },

  header: {
    links: [
      { label: "Services", url: "/services" },
      { label: "Work", url: "/work" },
      { label: "About", url: "/about" },
      { label: "Contact", url: "/contact" },
    ],
    ctaLabel: "Let's talk",
    ctaUrl: "/contact",
  },

  company: {
    email: "info@zohostar.com",
    phone: "+91 70688 44134",
    whatsapp: "+91 70688 44134",
    address: "",
  },

  siteFooter: {
    brandDescription:
      "Thoughtful websites, custom apps and connected business tools designed to make everyday work simpler.",
    columns: [
      {
        title: "Explore",
        links: [
          { label: "Services", url: "/services" },
          { label: "Work", url: "/work" },
          { label: "About us", url: "/about" },
          { label: "Contact", url: "/contact" },
        ],
      },
      {
        title: "Services",
        links: [
          { label: "Zoho Creator", url: "/services#creator" },
          { label: "Zoho CRM", url: "/services#crm" },
          { label: "Books & Inventory", url: "/services#books" },
          { label: "Websites", url: "/services#web" },
          { label: "Integrations", url: "/services#integrations" },
        ],
      },
    ],
    socialLinks: SOCIAL_PLATFORMS.map((platform) => ({
      platform,
      url: DEFAULT_SOCIAL_URLS[platform] || "",
    })),
    bottomNote: "Zoho and Zoho product names are trademarks of Zoho Corporation.",
  },

  homePage: {
    hero: {
      eyebrow: "A calmer way to run your business",
      titleLine1: "Good work",
      titleLine2: "deserves",
      words: "good systems.|calmer days.|connected teams.|custom websites.|business apps.",
      description:
        "We help growing teams bring customer, finance and everyday operations together with Zoho — and build custom websites and business apps around the way your business actually works.",
      primaryLabel: "Tell us what you need",
      primaryUrl: "/contact",
      secondaryLabel: "Explore our services",
      secondaryUrl: "/services",
      note: "Clear advice. Thoughtful builds. Support from real people.",
    },
    apps: {
      eyebrow: "Zoho apps we build on",
      hint: "Hover to pause",
    },
    clients: {
      eyebrow: "Businesses that work with us",
      linkLabel: "See our work",
      linkUrl: "/work",
    },
    services: {
      eyebrow: "(01) — What we help with",
      title: "Less busywork.",
      highlight: "More good work.",
      description:
        "From the first conversation to the final handover, we make your Zoho tools useful and add custom websites or apps where they help your team most.",
      cards: [
        {
          layout: "featured-app",
          accent: "yellow",
          icon: "layers",
          label: "01 · Featured",
          title: "Zoho Creator apps",
          description:
            "Low-code business apps, approval flows, client portals and dashboards — built on Zoho Creator for the processes no off-the-shelf app quite covers.",
          tags: "Forms, Workflows, Portals, Deluge",
          url: "/services#creator",
        },
        {
          layout: "standard",
          accent: "blue",
          icon: "users",
          label: "02",
          title: "Zoho CRM",
          description:
            "Organise leads, follow-ups and customer conversations with a CRM shaped around your sales process.",
          tags: "Blueprints, Deluge",
          url: "/services#crm",
        },
        {
          layout: "standard",
          accent: "green",
          icon: "box",
          label: "03",
          title: "Books & Inventory",
          description:
            "Bring invoicing, expenses, stock and routine approvals into a clearer, more reliable flow.",
          tags: "GST, Warehouses",
          url: "/services#books",
        },
        {
          layout: "standard",
          accent: "red",
          icon: "headset",
          label: "04",
          title: "Desk, People & Projects",
          description:
            "Connect service, people and project tools so your team spends less time switching between tabs.",
          tags: "Desk, People, Projects",
          url: "/services#teams",
        },
        {
          layout: "standard",
          accent: "blue",
          icon: "browser",
          label: "05",
          title: "Websites",
          description:
            "A clear, responsive website that makes your offer obvious — with every enquiry landing straight in Zoho CRM.",
          tags: "Design, Build, SEO",
          url: "/services#web",
        },
        {
          layout: "standard",
          accent: "green",
          icon: "grid",
          label: "06",
          title: "Custom apps & portals",
          description:
            "Turn a specific process into a practical web application, internal tool or customer portal.",
          tags: "Web apps, Catalyst",
          url: "/services#apps",
        },
        {
          layout: "featured-flow",
          accent: "red",
          icon: "link",
          label: "07",
          title: "Integrations & APIs",
          description:
            "Connect Zoho to payment gateways, e-commerce, WhatsApp and your own systems through REST APIs, webhooks and Zoho Flow.",
          tags: "REST, Webhooks, Zoho Flow",
          url: "/services#integrations",
        },
      ],
    },
    process: {
      eyebrow: "(02) — A clear, collaborative process",
      title: "From first thought to",
      highlight: "ready for real work.",
      description:
        "Good digital tools come from understanding the people and process behind them. We keep each step clear, useful and collaborative.",
      steps: [
        {
          label: "Understand",
          title: "Start with your goals",
          description:
            "We learn what you need to achieve, who the solution is for and which parts of your process need to work better.",
        },
        {
          label: "Shape",
          title: "Design the right fit",
          description:
            "We agree on the approach, key features and priorities — a website, a custom app, a Zoho setup or all three.",
        },
        {
          label: "Build",
          title: "Build and refine",
          description:
            "Configuration, Deluge, integrations and websites, reviewed with you at every milestone.",
        },
        {
          label: "Support",
          title: "Launch and hand over",
          description:
            "Training, useful documentation and support from real people once you're live.",
        },
      ],
    },
    projects: {
      eyebrow: "(03) — Project ideas",
      title: "Where we usually",
      highlight: "help.",
      description:
        "Illustrative project concepts. Specific scope and outcomes depend on your business needs.",
      linkLabel: "See all work",
      linkUrl: "/work",
    },
    approach: {
      eyebrow: "(04) — A considered approach",
      title: "Technology should",
      highlight: "fit your people.",
      description:
        "We start by listening. Then we map the small, everyday details that make your business yours — before we configure a screen or build a custom website or app.",
      linkLabel: "A little about us",
      linkUrl: "/about",
      items: [
        {
          icon: "code",
          accent: "blue",
          title: "Developers, not just configurators",
          description:
            "When settings run out, we write Deluge, work with the APIs and build on Catalyst.",
        },
        {
          icon: "browser",
          accent: "green",
          title: "Websites that feed your CRM",
          description:
            "Your site, forms and Zoho data are designed together, so leads arrive clean.",
        },
        {
          icon: "document",
          accent: "yellow",
          title: "Useful handover",
          description: "Sensible setup and documentation your team can own — no black boxes.",
        },
        {
          icon: "headset",
          accent: "red",
          title: "Support from real people",
          description: "We stay around for fixes, changes and the next phase of your setup.",
        },
      ],
    },
    cta: cta(
      "Start with a conversation",
      "What would you like to make",
      "easier?",
      "Tell us what's slowing your team down. We'll come back with an honest view of what Zoho — or a custom build — can do about it.",
      "Let's talk",
      "",
      "",
    ),
  },

  servicesPage: {
    hero: {
      eyebrow: "Our services",
      title: "Websites, apps and systems",
      highlight: "built around you.",
      description:
        "We design and build responsive websites and custom applications, and help businesses configure Zoho and connect their everyday tools. We shape the work around your goals and requirements.",
    },
    items: [
      {
        id: "creator",
        panel: "app",
        accent: "yellow",
        icon: "layers",
        label: "01 / Custom workflows",
        title: "Zoho Creator",
        jumpLabel: "Zoho Creator",
        description:
          "Low-code apps built on Zoho Creator for approvals, operations, field teams and client portals — quick to launch and easy to change as your business grows.",
        checks:
          "Forms, reports and pages shaped around your process\nApproval flows, schedules and Deluge automation\nCustomer and vendor portals\nMobile apps for teams in the field\nConnected to Zoho CRM, Books and outside APIs",
        tags: "Forms, Reports, Workflows, Portals, Deluge",
        buttonLabel: "Discuss a Creator app",
      },
      {
        id: "crm",
        panel: "checks",
        accent: "blue",
        icon: "users",
        label: "02 / Customer relationships",
        title: "Zoho CRM",
        jumpLabel: "Zoho CRM",
        description:
          "Organise leads, follow-ups and customer conversations with a CRM shaped around your sales process.",
        checks:
          "Modules, layouts and fields for your sales process\nBlueprints, workflow rules and assignment\nDeluge functions and client scripts\nData migration and clean-up\nReports, dashboards and team training",
        tags: "Blueprints, Deluge, Client scripts, Migration",
        buttonLabel: "Discuss your CRM",
      },
      {
        id: "books",
        panel: "checks",
        accent: "green",
        icon: "box",
        label: "03 / Finance & inventory",
        title: "Zoho Books & Inventory",
        jumpLabel: "Books & Inventory",
        description:
          "Bring invoicing, expenses, stock and routine approvals into a clearer, more reliable flow.",
        checks:
          "Invoice, quote and GST template setup\nItems, warehouses and stock movements\nApproval workflows for bills and expenses\nPayment gateway and bank feed connections\nZoho CRM ↔ Books sync",
        tags: "GST, Warehouses, Approvals, Payments",
        buttonLabel: "Discuss your finance setup",
      },
      {
        id: "teams",
        panel: "checks",
        accent: "red",
        icon: "headset",
        label: "04 / Teams & service",
        title: "Zoho Desk, People & Projects",
        jumpLabel: "Desk, People & Projects",
        description:
          "Connect service, people and project tools so your team can spend less time switching between tabs.",
        checks:
          "Help desk channels, SLAs and ticket routing\nEmployee records, leave and attendance\nProject templates, tasks and timesheets\nAutomations across your Zoho apps\nTraining so your team actually uses it",
        tags: "Desk, People, Projects, Automation",
        buttonLabel: "Discuss your team tools",
      },
      {
        id: "web",
        panel: "checks",
        accent: "blue",
        icon: "browser",
        label: "05 / Digital presence",
        title: "Websites & digital experiences",
        jumpLabel: "Websites",
        description:
          "Plan and build a responsive website that makes your offer clear and guides visitors to a useful next step.",
        checks:
          "Page structure and content guidance\nVisual direction and responsive design\nInteractive details and animation\nEnquiry forms connected to Zoho CRM\nSpeed, SEO basics and analytics",
        tags: "Design, Build, SEO, CRM forms",
        buttonLabel: "Discuss a website",
      },
      {
        id: "apps",
        panel: "checks",
        accent: "green",
        icon: "grid",
        label: "06 / Custom software",
        title: "Custom apps & portals",
        jumpLabel: "Custom apps & portals",
        description:
          "Turn a specific process into a practical web application, internal tool or customer portal. We start by agreeing on the workflows and essential features.",
        checks:
          "Workflow and feature mapping\nInternal tools and dashboards\nCustomer and partner portals\nCatalyst serverless back-ends\nRole-based access and handover notes",
        tags: "Web apps, Portals, Catalyst",
        buttonLabel: "Discuss an app",
      },
      {
        id: "integrations",
        panel: "flow",
        accent: "red",
        icon: "link",
        label: "07 / Connected tools",
        title: "Integrations & APIs",
        jumpLabel: "Integrations",
        description:
          "Connect Zoho to payment gateways, e-commerce, WhatsApp and your own systems through REST APIs, webhooks and Zoho Flow.",
        checks:
          "REST API and webhook integrations\nZoho Flow automations\nPayment, e-commerce and messaging tools",
        tags: "REST, Webhooks, Zoho Flow",
        buttonLabel: "Discuss a workflow",
      },
    ],
    panelTitle: "What's included",
    panelFooter: "01 Plan → 02 Build → 03 Refine",
    ecosystem: {
      eyebrow: "Zoho apps we work with",
      title: "One ecosystem,",
      highlight: "set up properly.",
      description:
        "We configure, customise and connect these apps — and build on top of them when settings aren't enough.",
    },
    cta: cta(
      "Not sure where to begin?",
      "Let's find the right",
      "first step.",
      "",
      "Get in touch",
      "See our work",
      "/work",
    ),
  },

  aboutPage: {
    hero: {
      eyebrow: "About Zohostar",
      title: "Thoughtful technology,",
      highlight: "human first.",
      description:
        "Zohostar helps businesses build useful digital experiences — from websites and custom apps to connected Zoho workflows.",
    },
    story: {
      eyebrow: "How we think",
      title: "Start with the work,",
      highlight: "not the software.",
      paragraphs: [
        "Every business has its own rhythm: the way it meets a customer, keeps a promise, and gets work over the line. Our approach is to understand that rhythm first, then shape technology around it.",
        "That may mean a clear, responsive website, a custom app for a unique process, a better-connected Zoho setup, or a combination of all three. We aim for useful, understandable digital tools your team can own.",
      ],
      linkLabel: "Tell us about your business",
      linkUrl: "/contact",
    },
    stats: [
      { value: "50+", label: "Projects delivered" },
      { value: "5+", label: "Years working with Zoho" },
      { value: "30+", label: "Businesses supported" },
      { value: "30+", label: "Zoho apps configured" },
    ],
    pipeline: {
      eyebrow: "Our development process",
      title: "How every project",
      highlight: "moves forward.",
      description:
        "Six clear stages — the same for a one-page website or a full Zoho rollout — so you always know what's happening and what comes next.",
      steps: [
        { icon: "clipboard", accent: "blue", title: "Discovery & planning", description: "We learn your goals, users and current process, then agree a clear scope, timeline and deliverables.", tags: "Workshops · Scope · Roadmap" },
        { icon: "layout", accent: "green", title: "Design & prototyping", description: "Wireframes, layouts and clickable prototypes you review early, so changes happen before any code.", tags: "Wireframes · UI/UX · Feedback" },
        { icon: "code", accent: "yellow", title: "Development", description: "Zoho configuration, Deluge, integrations and front-end work in a sandbox, shared at every milestone.", tags: "Deluge · APIs · Sandbox" },
        { icon: "shield", accent: "red", title: "Testing & quality assurance", description: "Functional, data and security checks using real scenarios, plus user acceptance testing with your team.", tags: "UAT · Data · Security" },
        { icon: "cloudUpload", accent: "blue", title: "Deployment & go-live", description: "A planned rollout with data migration, training and handover notes — released in stages where it helps.", tags: "Migration · Training · Handover" },
        { icon: "refresh", accent: "green", title: "Continuous improvement", description: "After launch we monitor, fix and plan the next phase, so the system grows with your business.", tags: "Support · Monitoring · Next phase" },
      ],
      footNote: "Hover any stage — or watch the pipeline run on its own.",
      linkLabel: "Plan your project with us",
      linkUrl: "/contact",
    },
    values: {
      eyebrow: "What we value",
      title: "Three habits behind",
      highlight: "every build.",
      description: "Clear advice. Thoughtful builds. Support from real people.",
      items: [
        {
          icon: "headset",
          accent: "blue",
          title: "Listen closely",
          description:
            "We ask about the real process behind the request, including the small exceptions that matter.",
        },
        {
          icon: "document",
          accent: "green",
          title: "Keep it clear",
          description:
            "We favour sensible setup and useful documentation over complexity for its own sake.",
        },
        {
          icon: "person",
          accent: "yellow",
          title: "Build together",
          description:
            "Your people know the work best. We make room for feedback and practical handover.",
        },
      ],
    },
    team: {
      eyebrow: "The team",
      title: "The people you'll",
      highlight: "work with.",
      description:
        "Add team photos, names and roles here — consultants, developers and designers your clients will actually talk to.",
      members: [
        { name: "Ishika", role: "Founder", photoUrl: "/images/team/founder.webp" },
        { name: "[Name]", role: "[Zoho consultant]", photoUrl: "" },
        { name: "Prashant Singh", role: "Sr. Zoho Developer", photoUrl: "/images/team/sr-zoho-developer.webp" },
        { name: "Saurabh Mishra", role: "Full Stack Developer", photoUrl: "/images/team/full-stack-developer.webp" },
      ],
    },
    cta: cta(
      "Start with a conversation",
      "Tell us about",
      "your business.",
      "",
      "Let's talk",
      "See our work",
      "/work",
    ),
  },

  workPage: {
    hero: {
      eyebrow: "Our work",
      title: "Projects & the people",
      highlight: "behind them.",
      description:
        "The businesses we work with, and the kind of problems we solve with Zoho, websites and custom apps.",
    },
    clientsEyebrow: "Clients",
    ideas: {
      eyebrow: "Project ideas",
      title: "The kind of work",
      highlight: "we're asked for.",
      description:
        "Illustrative project concepts. Specific scope and outcomes depend on your business needs.",
      allLabel: "All",
    },
    cta: cta(
      "Your project could be next",
      "What would you like to make",
      "easier?",
      "",
      "Let's talk",
      "Explore services",
      "/services",
    ),
  },

  contactPage: {
    hero: {
      eyebrow: "Contact",
      title: "Let's make something",
      highlight: "easier.",
      description:
        "Tell us a little about your business and what you'd like to improve. We'll reply with clear, practical next steps.",
    },
    nextSteps: {
      eyebrow: "What happens next",
      items: [
        "We read your message and come back with a few questions.",
        "A short call to understand your process and goals.",
        "A clear proposal with scope, approach and next steps.",
      ],
    },
    form: {
      title: "Tell us what you need",
      subtitle: "It only takes a minute.",
      topicsLabel: "What can we help with?",
      privacyNote: "We'll only use this to reply to you.",
      buttonLabel: "Send enquiry",
      successTitle: "Thanks — your message",
      successHighlight: "is on its way.",
      successText:
        "We'll read it properly and get back to you with a few questions and next steps.",
    },
    topics: [
      "Zoho Creator",
      "Zoho CRM",
      "Books & Inventory",
      "Desk, People & Projects",
      "Website",
      "Custom app",
      "Integration",
      "Not sure yet",
    ],
  },

  clients: {
    items: [
      {
        name: "Bhagwati Computer",
        logoUrl: "",
        accent: "blue",
        projectTitle: "",
        summary: "",
        tags: "",
        industry: "",
        year: "",
        scope: "",
        imageUrl: "",
      },
      {
        name: "Oswaal Books",
        logoUrl: "",
        accent: "green",
        projectTitle: "",
        summary: "",
        tags: "",
        industry: "",
        year: "",
        scope: "",
        imageUrl: "",
      },
      {
        name: "Thinkhub India",
        logoUrl: "",
        accent: "yellow",
        projectTitle: "",
        summary: "",
        tags: "",
        industry: "",
        year: "",
        scope: "",
        imageUrl: "",
      },
    ],
  },

  projectIdeas: {
    items: [
      {
        visual: "pipeline",
        accent: "blue",
        category: "Websites & CRM",
        eyebrow: "Customer growth",
        title: "A clearer path from first enquiry to loyal customer.",
        description:
          "Help visitors understand your offer and take a clear next step — straight into Zoho CRM.",
        tags: "Website, Zoho CRM, Forms",
      },
      {
        visual: "invoice",
        accent: "green",
        category: "Finance",
        eyebrow: "Finance workflows",
        title: "Less chasing, more confidence in the numbers.",
        description:
          "Bring invoices and everyday finance work into a clearer flow with Zoho Books and Inventory.",
        tags: "Zoho Books, Inventory, Deluge",
      },
      {
        visual: "tasks",
        accent: "yellow",
        category: "Creator apps",
        eyebrow: "Team operations",
        title: "A workspace that keeps the whole team in step.",
        description:
          "Connect people, projects and customer work in one workspace built on Zoho Creator.",
        tags: "Creator, Projects, People",
      },
    ],
  },

  zohoApps: {
    items: [
      ["Zoho CRM", "Sales", "users"],
      ["Zoho Books", "Finance", "book"],
      ["Zoho Inventory", "Stock", "box"],
      ["Zoho Creator", "Low-code apps", "layers"],
      ["Zoho Desk", "Support", "headset"],
      ["Zoho People", "HR", "badge"],
      ["Zoho Projects", "Work", "kanban"],
      ["Zoho Analytics", "Reports", "chart"],
      ["Zoho Flow", "Automation", "flow"],
      ["Zoho Catalyst", "Serverless", "bolt"],
      ["Zoho Sign", "e-Signatures", "pen"],
      ["Zoho Forms", "Forms", "form"],
      ["Zoho Commerce", "E-commerce", "cart"],
      ["Zoho One", "Full suite", "star"],
    ].map(([name, category, icon]) => ({ name, category, icon })),
  },
};

// Allowed values for fields that are chosen from a list in the admin form.
const FIELD_OPTIONS = {
  accent: ["blue", "green", "yellow", "red"],
  layout: ["standard", "featured-app", "featured-flow"],
  panel: ["checks", "app", "flow"],
  visual: ["pipeline", "invoice", "tasks"],
};

module.exports = { DEFAULT_SITE_CONTENT, SOCIAL_PLATFORMS, FIELD_OPTIONS };
