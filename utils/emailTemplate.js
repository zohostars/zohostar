const HTML_ENTITIES = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

// Email clients (Gmail, Outlook) strip inline SVG, so the logo is a hosted PNG.
const SITE_URL = (process.env.DOMAIN || "https://zohostar.com").replace(/\/$/, "");
const SITE_HOST = SITE_URL.replace(/^https?:\/\//, "");
const LOGO_URL = process.env.EMAIL_LOGO_URL || `${SITE_URL}/images/email-logo.png`;

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => HTML_ENTITIES[character]);
}

function safeActionUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error("Email action URL must be a valid absolute URL.");
  }
  if (!["http:", "https:"].includes(url.protocol)) {
    throw new Error("Email action URL must use HTTP or HTTPS.");
  }
  return url.href;
}

function renderBrandedEmail({
  preheader,
  title,
  intro,
  code,
  details = [],
  message,
  outro,
  action,
  notice,
  signature = [],
  footer = "This is an automated email from Zohostar.",
}) {
  const paragraphs = [];
  if (intro) {
    paragraphs.push(
      `<p style="margin:0 0 22px;color:#444b5c;font-size:16px;line-height:1.65;">${escapeHtml(intro)}</p>`,
    );
  }
  if (code) {
    paragraphs.push(
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 22px;"><tr><td align="center" style="padding:22px 16px;border:1px solid #e4e7f0;border-radius:8px;background:#f5f6ff;color:#312e81;font-family:Arial,Helvetica,sans-serif;font-size:32px;font-weight:700;letter-spacing:9px;">${escapeHtml(code)}</td></tr></table>`,
    );
  }
  if (details.length) {
    const rows = details
      .map(
        ({ label, value }) =>
          `<tr><td style="padding:11px 14px;border-bottom:1px solid #e7e9ef;"><span style="display:block;color:#697084;font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;">${escapeHtml(label)}</span><span style="display:block;margin-top:4px;color:#171923;font-size:15px;line-height:1.5;white-space:pre-line;">${escapeHtml(value)}</span></td></tr>`,
      )
      .join("");
    paragraphs.push(
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 22px;border:1px solid #e7e9ef;border-radius:8px;background:#fbfcfe;">${rows}</table>`,
    );
  }
  if (message) {
    paragraphs.push(
      `<div style="margin:0 0 22px;padding:16px;border-left:3px solid #4f46e5;background:#f7f8fc;color:#303545;font-size:15px;line-height:1.7;white-space:normal;">${escapeHtml(message).replace(/\r?\n/g, "<br>")}</div>`,
    );
  }
  if (outro) {
    paragraphs.push(
      `<p style="margin:0 0 22px;color:#444b5c;font-size:16px;line-height:1.65;">${escapeHtml(outro)}</p>`,
    );
  }
  const actionUrl = action ? safeActionUrl(action.url) : null;
  if (action) {
    paragraphs.push(
      `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:26px 0 22px;"><tr><td align="center" style="border-radius:6px;background:#4f46e5;"><a href="${escapeHtml(actionUrl)}" style="display:inline-block;padding:14px 22px;border:1px solid #4f46e5;border-radius:6px;color:#ffffff;font-family:Arial,Helvetica,sans-serif;font-size:15px;font-weight:700;text-decoration:none;">${escapeHtml(action.label)}</a></td></tr></table><p style="margin:0 0 22px;color:#697084;font-size:13px;line-height:1.6;">If the button doesn’t work, copy and paste this link into your browser:<br><a href="${escapeHtml(actionUrl)}" style="color:#4338ca;overflow-wrap:anywhere;">${escapeHtml(actionUrl)}</a></p>`,
    );
  }
  if (signature.length) {
    const [first, ...rest] = signature;
    paragraphs.push(
      `<p style="margin:0 0 22px;color:#303545;font-size:15px;line-height:1.7;">${escapeHtml(first)}<br>${rest
        .map((line, index) =>
          index === 0
            ? `<strong style="color:#171923;">${escapeHtml(line)}</strong>`
            : escapeHtml(line),
        )
        .join("<br>")}</p>`,
    );
  }
  if (notice) {
    paragraphs.push(
      `<p style="margin:0;color:#697084;font-size:13px;line-height:1.65;">${escapeHtml(notice)}</p>`,
    );
  }

  const textSections = [title, intro];
  if (code) textSections.push(`Your verification code: ${code}`);
  if (details.length) {
    textSections.push(
      details.map(({ label, value }) => `${label}: ${value}`).join("\n"),
    );
  }
  if (message) textSections.push(`Message:\n${message}`);
  if (outro) textSections.push(outro);
  if (action) textSections.push(`${action.label}: ${actionUrl}`);
  if (signature.length) textSections.push(signature.join("\n"));
  if (notice) textSections.push(notice);
  textSections.push(`${footer}\n© ${new Date().getFullYear()} Zohostar · ${SITE_URL}`);

  const htmlContent = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>${escapeHtml(title)}</title>
  </head>
  <body style="margin:0;padding:0;background:#f1f3f8;color:#171923;font-family:Arial,Helvetica,sans-serif;">
    <span style="display:none!important;visibility:hidden;opacity:0;color:transparent;height:0;width:0;overflow:hidden;">${escapeHtml(preheader || title)}</span>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f3f8;">
      <tr>
        <td align="center" style="padding:32px 14px;">
          <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;border-collapse:separate;border-spacing:0;">
            <tr>
              <td style="padding:20px 30px;background:#ffffff;border-radius:10px 10px 0 0;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td align="center">
                      <a href="${escapeHtml(SITE_URL)}" style="text-decoration:none;"><img src="${escapeHtml(LOGO_URL)}" width="180" height="86" alt="Zohostar" style="display:block;width:180px;height:86px;border:0;outline:none;text-decoration:none;color:#171923;font-size:22px;font-weight:700;"></a>
                    </td>
                  </tr>
                  <tr>
                    <td align="center" style="padding-top:6px;color:#697084;font-size:12px;letter-spacing:.04em;">
                      Thoughtful technology for better work
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr><td style="height:4px;background:#4f46e5;font-size:0;line-height:0;">&nbsp;</td></tr>
            <tr>
              <td style="padding:34px 30px 30px;background:#ffffff;">
                <h1 style="margin:0 0 18px;color:#171923;font-size:25px;line-height:1.25;letter-spacing:-.02em;">${escapeHtml(title)}</h1>
                ${paragraphs.join("\n")}
              </td>
            </tr>
            <tr>
              <td style="padding:20px 30px;background:#f8f9fc;border-top:1px solid #e7e9ef;border-radius:0 0 10px 10px;color:#697084;font-size:12px;line-height:1.6;">
                <p style="margin:0 0 5px;">${escapeHtml(footer)}</p>
                <p style="margin:0;">© ${new Date().getFullYear()} Zohostar · <a href="${escapeHtml(SITE_URL)}" style="color:#4338ca;text-decoration:none;">${escapeHtml(SITE_HOST)}</a></p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return {
    htmlContent,
    textContent: textSections.filter(Boolean).join("\n\n"),
  };
}

module.exports = { renderBrandedEmail };
