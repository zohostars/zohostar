const brevo = require("@getbrevo/brevo");
const { renderBrandedEmail } = require("./emailTemplate");
const formatDateTime = require("./dateTime");

function createEmailApi() {
  if (!process.env.BREVO_API_KEY) {
    throw new Error("BREVO_API_KEY must be configured to send administrator email.");
  }

  const api = new brevo.TransactionalEmailsApi();
  api.setApiKey(
    brevo.TransactionalEmailsApiApiKeys.apiKey,
    process.env.BREVO_API_KEY,
  );
  return api;
}

function sender() {
  const email = process.env.EMAIL_FROM || "no-reply@zohostar.com";
  return { email, name: "Zohostar" };
}

async function sendAdminOtp(email, code) {
  const api = createEmailApi();
  const content = renderBrandedEmail({
    preheader: "Your Zohostar administrator sign-in code",
    title: "Your sign-in code",
    intro:
      "Use this one-time code to finish signing in to your Zohostar administrator account.",
    code,
    notice:
      "This code expires in 10 minutes. Zohostar staff will never ask you to share it.",
    footer:
      "You received this email because a sign-in was requested for your Zohostar administrator account.",
  });
  await api.sendTransacEmail({
    sender: sender(),
    to: [{ email }],
    subject: "Your Zohostar administrator sign-in code",
    ...content,
  });
}

async function sendAdminVerification(email, code) {
  const api = createEmailApi();
  const content = renderBrandedEmail({
    preheader: "Verify your Zohostar administrator email",
    title: "Verify your email address",
    intro:
      "Enter this one-time code to verify the email address for your Zohostar administrator account.",
    code,
    notice:
      "This code expires in 10 minutes. If you did not request it, you can ignore this email.",
    footer:
      "You received this email because an administrator account setup was started with this address.",
  });
  await api.sendTransacEmail({
    sender: sender(),
    to: [{ email }],
    subject: "Verify your Zohostar administrator email",
    ...content,
  });
}

async function sendAdminInvite(email, inviteUrl) {
  const api = createEmailApi();
  const content = renderBrandedEmail({
    preheader: "You’ve been invited to administer Zohostar",
    title: "You’re invited to Zohostar",
    intro: "An administrator has invited you to help manage the Zohostar workspace.",
    action: {
      label: "Create your administrator password",
      url: inviteUrl,
    },
    notice:
      "This invitation link expires in 24 hours. If you were not expecting this invitation, you can ignore this email.",
    footer: "You received this email because an administrator invited you to Zohostar.",
  });
  await api.sendTransacEmail({
    sender: sender(),
    to: [{ email }],
    subject: "You have been invited to administer Zohostar",
    ...content,
  });
}

async function sendContactNotification(email, contact, { via = "form" } = {}) {
  const api = createEmailApi();
  const fromChat = via === "chat";
  const content = renderBrandedEmail({
    preheader: fromChat
      ? "A visitor left their details in the Zohostar website chat"
      : "A new enquiry was submitted through the Zohostar website",
    title: fromChat ? "New website chat" : "New contact enquiry",
    intro: fromChat
      ? "A visitor chatted with the Zohostar website assistant and left their details. The full chat is below."
      : "A visitor has sent a new enquiry through the Zohostar contact form.",
    details: [
      { label: "Name", value: contact.name },
      { label: "Email", value: contact.email },
      ...(contact.phone ? [{ label: "Mobile", value: contact.phone }] : []),
      ...(contact.company ? [{ label: "Company", value: contact.company }] : []),
      { label: "Topic", value: contact.subject },
      { label: "Received", value: formatDateTime(contact.msgDate) },
    ],
    message: contact.message,
    notice: "Reply directly to this email to respond to the person who sent the enquiry.",
    footer:
      "You received this notification because contact email alerts are enabled for Zohostar.",
  });
  await api.sendTransacEmail({
    sender: sender(),
    to: [{ email }],
    replyTo: { email: contact.email },
    subject: `${fromChat ? "New website chat" : "New Zohostar enquiry"} from ${String(contact.name).slice(0, 60)}`,
    ...content,
  });
}

async function sendContactReply(contact, subject, message) {
  const api = createEmailApi();
  const content = renderBrandedEmail({
    preheader: "A reply from Zohostar about your enquiry",
    title: "A reply to your enquiry",
    intro: `Hello ${contact.name}, we have replied to your message.`,
    message,
    notice: "Reply to this email if you have any follow-up questions.",
    footer:
      "You received this message because you contacted Zohostar through the website.",
  });
  await api.sendTransacEmail({
    sender: sender(),
    to: [{ email: contact.email, name: contact.name }],
    replyTo: sender(),
    subject,
    ...content,
  });
}

// Thank-you email to the person who sent the contact form. Sent from the
// business inbox (verify this address as a sender in Brevo).
const CONTACT_SIGNATURE = {
  name: process.env.CONTACT_SIGNATURE_NAME || "Satyaveer Singh",
  phone: process.env.CONTACT_SIGNATURE_PHONE || "+91 70688 44134",
  email: process.env.CONTACT_FROM_EMAIL || "info@zohostar.com",
};

async function sendContactThankYou(contact) {
  const api = createEmailApi();
  const name = String(contact.name || "").trim() || "there";
  const siteUrl = (process.env.DOMAIN || "https://zohostar.com").replace(/\/$/, "");
  const content = renderBrandedEmail({
    preheader: "Thank you for connecting with Zohostar — we've received your enquiry",
    title: "Thank you for connecting with us!",
    intro: `Hi ${name}, thank you for reaching out to Zohostar. We've successfully received your enquiry. Our team will review your requirements and get back to you shortly.`,
    details: [
      { label: "Name", value: contact.name },
      { label: "Email", value: contact.email },
      ...(contact.phone ? [{ label: "Phone", value: contact.phone }] : []),
      ...(contact.subject ? [{ label: "Interested in", value: contact.subject }] : []),
      ...(contact.message ? [{ label: "Message", value: contact.message }] : []),
    ],
    action: { label: "Visit our website", url: siteUrl },
    outro: "Our team will contact you soon to discuss the next steps.",
    signature: [
      "Warm regards,",
      CONTACT_SIGNATURE.name,
      "Zohostar",
      `Phone: ${CONTACT_SIGNATURE.phone}`,
      `Email: ${CONTACT_SIGNATURE.email}`,
      `Website: ${siteUrl.replace(/^https?:\/\//, "")}`,
    ],
    notice: "If anything is urgent, simply reply to this email or call us on the number above.",
    footer: "You received this email because you contacted Zohostar through zohostar.com.",
  });
  await api.sendTransacEmail({
    sender: { email: CONTACT_SIGNATURE.email, name: "Zohostar" },
    to: [{ email: contact.email, name: contact.name }],
    replyTo: { email: CONTACT_SIGNATURE.email, name: `${CONTACT_SIGNATURE.name} · Zohostar` },
    subject: "Thank you for connecting with Zohostar",
    ...content,
  });
}

module.exports = {
  sendContactThankYou,
  sendAdminOtp,
  sendAdminVerification,
  sendAdminInvite,
  sendContactNotification,
  sendContactReply,
};
