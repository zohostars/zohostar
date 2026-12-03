const mongoose = require("mongoose");
const Contact = require("../models/contact");
const SiteSetting = require("../models/siteSetting");
const formatDateTime = require("../utils/dateTime");
const {
  DEFAULT_SITE_CONTENT,
  SITE_CONTENT_SECTIONS,
  invalidateSiteContentCache,
  validateSiteContent,
} = require("../utils/siteContent");
const settingsMeta = require("../utils/adminSettingsMeta");

const SETTING_ID = "admin-setup";
const HISTORY_ID = "content-history";
const HISTORY_LIMIT = 40;
const BACKUP_FORMAT = "zohostar-backup";
const MAX_CONTACTS = 50000;

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function sectionTitle(key) {
  if (key === "__all__") return "Whole website (all sections)";
  return settingsMeta.SECTIONS.find((section) => section.key === key)?.title || key;
}

// Saves the value a section had before a change, newest first.
async function recordHistory({ section, previous, by, reason = "Settings saved" }) {
  const entry = {
    at: new Date(),
    section,
    by: by || "",
    reason,
    hadValue: previous !== undefined,
    previous: previous === undefined ? null : previous,
  };
  await SiteSetting.updateOne(
    { _id: HISTORY_ID },
    { $push: { history: { $each: [entry], $position: 0, $slice: HISTORY_LIMIT } } },
    { upsert: true },
  );
}

module.exports.recordHistory = recordHistory;

module.exports.renderBackup = async (req, res) => {
  const [historyDoc, contactCount] = await Promise.all([
    SiteSetting.findById(HISTORY_ID).select("history").lean(),
    Contact.countDocuments(),
  ]);
  const history = (historyDoc?.history || []).map((entry, index) => ({
    index,
    at: formatDateTime(entry.at),
    section: sectionTitle(entry.section),
    by: entry.by,
    reason: entry.reason,
  }));
  res.render("admin/backup.ejs", { history, contactCount, adminSettingsPage: true });
};

module.exports.downloadBackup = async (req, res) => {
  const [setting, contacts] = await Promise.all([
    SiteSetting.findById(SETTING_ID)
      .select("websiteContent contactNotificationEmail")
      .lean(),
    Contact.find().sort({ msgDate: -1 }).lean(),
  ]);
  const backup = {
    format: BACKUP_FORMAT,
    version: 1,
    exportedAt: new Date().toISOString(),
    site: process.env.DOMAIN || "",
    settings: {
      websiteContent: setting?.websiteContent || {},
      contactNotificationEmail: setting?.contactNotificationEmail || "",
    },
    contacts: contacts.map((contact) => ({
      _id: String(contact._id),
      name: contact.name,
      email: contact.email,
      phone: contact.phone,
      company: contact.company,
      topics: contact.topics,
      subject: contact.subject,
      message: contact.message,
      msgDate: contact.msgDate,
      isSeen: contact.isSeen,
    })),
  };
  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
  res.set("Content-Type", "application/json; charset=utf-8");
  res.set("Content-Disposition", `attachment; filename="zohostar-backup-${stamp}.json"`);
  res.set("Cache-Control", "no-store");
  res.send(JSON.stringify(backup, null, 2));
};

module.exports.restoreBackup = async (req, res) => {
  const backup = req.body?.backup;
  const restoreContent = req.body?.restoreContent === true;
  const restoreContacts = req.body?.restoreContacts === true;
  if (!isRecord(backup) || backup.format !== BACKUP_FORMAT || !isRecord(backup.settings)) {
    return res.status(400).json({ error: "This file is not a Zohostar backup." });
  }
  if (!restoreContent && !restoreContacts) {
    return res.status(400).json({ error: "Choose what to restore." });
  }

  const summary = [];

  if (restoreContent) {
    const incoming = backup.settings.websiteContent;
    if (!isRecord(incoming)) {
      return res.status(400).json({ error: "The backup has no website content." });
    }
    // Check every current section before changing anything.
    const nextContent = {};
    try {
      for (const section of SITE_CONTENT_SECTIONS) {
        if (incoming[section] === undefined) continue;
        nextContent[section] = validateSiteContent(
          section,
          incoming[section],
          DEFAULT_SITE_CONTENT[section],
        );
      }
    } catch (error) {
      return res.status(400).json({ error: `Website content: ${error.message}` });
    }
    // Sections from the previous site design are kept as they are, so the old
    // code can be restored with its content too.
    for (const [key, value] of Object.entries(incoming)) {
      if (SITE_CONTENT_SECTIONS.includes(key) || key === "__proto__") continue;
      if (/^[a-zA-Z][a-zA-Z0-9]{0,40}$/.test(key) && isRecord(value)) nextContent[key] = value;
    }

    const current = await SiteSetting.findById(SETTING_ID).select("websiteContent").lean();
    await recordHistory({
      section: "__all__",
      previous: current?.websiteContent || {},
      by: req.user?.email,
      reason: "Before restoring a backup",
    });
    const update = { $set: { websiteContent: nextContent } };
    const email = backup.settings.contactNotificationEmail;
    if (typeof email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254) {
      update.$set.contactNotificationEmail = email.toLowerCase();
    }
    await SiteSetting.updateOne({ _id: SETTING_ID }, update, { upsert: true });
    invalidateSiteContentCache();
    summary.push(`website content (${Object.keys(nextContent).length} sections)`);
  }

  if (restoreContacts) {
    const contacts = Array.isArray(backup.contacts) ? backup.contacts.slice(0, MAX_CONTACTS) : [];
    let restored = 0;
    let skipped = 0;
    for (const raw of contacts) {
      if (!isRecord(raw) || !mongoose.isValidObjectId(raw._id)) {
        skipped += 1;
        continue;
      }
      const doc = new Contact({
        _id: raw._id,
        name: raw.name,
        email: raw.email,
        phone: raw.phone || undefined,
        company: raw.company || undefined,
        topics: Array.isArray(raw.topics) ? raw.topics.filter((t) => typeof t === "string").slice(0, 20) : undefined,
        subject: raw.subject,
        message: raw.message,
        msgDate: raw.msgDate,
        isSeen: raw.isSeen === true,
      });
      try {
        await doc.validate();
        // Only add enquiries that are missing; never overwrite existing ones.
        const result = await Contact.updateOne(
          { _id: doc._id },
          { $setOnInsert: doc.toObject() },
          { upsert: true },
        );
        if (result.upsertedCount) restored += 1;
      } catch {
        skipped += 1;
      }
    }
    summary.push(`${restored} missing enquiries added${skipped ? `, ${skipped} skipped` : ""}`);
  }

  res.json({ success: true, message: `Restored ${summary.join(" and ")}.` });
};

module.exports.undoHistory = async (req, res) => {
  const index = Number(req.params.index);
  const historyDoc = await SiteSetting.findById(HISTORY_ID).select("history").lean();
  const entry = Number.isInteger(index) ? historyDoc?.history?.[index] : null;
  if (!entry) {
    req.flash("error", "That saved version could not be found.");
    return res.redirect("/admin/backup");
  }

  const current = await SiteSetting.findById(SETTING_ID).select("websiteContent").lean();
  if (entry.section === "__all__") {
    await recordHistory({
      section: "__all__",
      previous: current?.websiteContent || {},
      by: req.user?.email,
      reason: "Before undo",
    });
    await SiteSetting.updateOne(
      { _id: SETTING_ID },
      { $set: { websiteContent: isRecord(entry.previous) ? entry.previous : {} } },
      { upsert: true },
    );
  } else {
    if (!/^[a-zA-Z][a-zA-Z0-9]{0,40}$/.test(entry.section)) {
      req.flash("error", "That saved version cannot be restored.");
      return res.redirect("/admin/backup");
    }
    await recordHistory({
      section: entry.section,
      previous: current?.websiteContent?.[entry.section],
      by: req.user?.email,
      reason: "Before undo",
    });
    const path = `websiteContent.${entry.section}`;
    const update = entry.hadValue
      ? { $set: { [path]: entry.previous } }
      : { $unset: { [path]: 1 } };
    await SiteSetting.updateOne({ _id: SETTING_ID }, update, { upsert: true });
  }
  invalidateSiteContentCache();
  req.flash("success", `Restored “${sectionTitle(entry.section)}” to the version from ${formatDateTime(entry.at)}.`);
  res.redirect("/admin/backup");
};
