const SiteSetting = require("../models/siteSetting");
const {
  DEFAULT_SITE_CONTENT,
  SOCIAL_PLATFORMS,
  FIELD_OPTIONS,
} = require("./siteContentDefaults");
const { ICON_NAMES } = require("./icons");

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

// Contact details that were saved empty or as "[Phone number]"-style
// placeholders fall back to the real default, or are hidden if there is none.
const isPlaceholder = (value) => /^\s*\[[^\]]*\]\s*$/.test(String(value || ""));
function withRealCompanyDetails(content) {
  const company = content.company || {};
  for (const key of Object.keys(company)) {
    if (String(company[key] || "").trim() && !isPlaceholder(company[key])) continue;
    const fallback = DEFAULT_SITE_CONTENT.company?.[key];
    company[key] = isPlaceholder(fallback) ? "" : fallback || "";
  }
  return content;
}

async function getSiteContent() {
  if (cachedContent && Date.now() < cacheExpiresAt) return cachedContent;
  const settings = await SiteSetting.findById("admin-setup")
    .select("websiteContent")
    .lean();
  cachedContent = withRealCompanyDetails(
    mergeWithDefaults(DEFAULT_SITE_CONTENT, withLegacyContent(settings?.websiteContent)),
  );
  cacheExpiresAt = Date.now() + CACHE_TTL_MS;
  return cachedContent;
}

// Content saved before the 2026 redesign lived in other sections (footer,
// navigation, home, about, services, partners). Those stay in the database
// untouched, so the old site can be restored. Until the new footer section is
// saved once, reuse the social links and description from the old footer.
function withLegacyContent(stored) {
  if (!isRecord(stored)) return stored;
  const content = { ...stored };
  const oldFooter = stored.footer;
  if (!content.siteFooter && isRecord(oldFooter)) {
    const siteFooter = {};
    if (typeof oldFooter.brandDescription === "string" && oldFooter.brandDescription.trim()) {
      siteFooter.brandDescription = oldFooter.brandDescription;
    }
    if (Array.isArray(oldFooter.socialLinks)) {
      const urls = new Map(
        oldFooter.socialLinks
          .filter((item) => isRecord(item) && typeof item.url === "string")
          .map((item) => [item.platform, item.url]),
      );
      siteFooter.socialLinks = DEFAULT_SITE_CONTENT.siteFooter.socialLinks.map((item) => ({
        platform: item.platform,
        url: urls.has(item.platform) ? urls.get(item.platform) : item.url,
      }));
    }
    content.siteFooter = siteFooter;
  }
  return content;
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
  const iconNames = new Set(ICON_NAMES);
  const visit = (value, key) => {
    if (typeof value === "string") {
      if (FIELD_OPTIONS[key] && !FIELD_OPTIONS[key].includes(value)) {
        throw new Error(`Choose a valid ${key} option.`);
      }
      if (key === "icon" && !iconNames.has(value)) {
        throw new Error("Choose a valid icon.");
      }
      if (key === "platform" && !SOCIAL_PLATFORMS.includes(value)) {
        throw new Error("Website settings contain an unknown social platform.");
      }
      if (key === "id" && !/^[a-z0-9-]{1,40}$/.test(value)) {
        throw new Error("Section IDs may use lowercase letters, numbers and dashes only.");
      }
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
          ["logoUrl", "imageUrl", "photoUrl"].includes(key) &&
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
      if (value.length > 40) {
        throw new Error("A settings list cannot contain more than 40 items.");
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
  FIELD_OPTIONS,
  SITE_CONTENT_SECTIONS,
  SOCIAL_PLATFORMS,
  getSiteContent,
  invalidateSiteContentCache,
  mergeWithDefaults,
  validateSiteContent,
};
