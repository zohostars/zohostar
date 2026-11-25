const brevo = require("@getbrevo/brevo");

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
  await api.sendTransacEmail({
    sender: sender(),
    to: [{ email }],
    subject: "Your Zohostar administrator sign-in code",
    textContent: `Your sign-in code is ${code}. It expires in 10 minutes.`,
    htmlContent: `<p>Your Zohostar sign-in code is <strong>${code}</strong>.</p><p>It expires in 10 minutes. If you did not try to sign in, you can ignore this message.</p>`,
  });
}

async function sendAdminVerification(email, code) {
  const api = createEmailApi();
  await api.sendTransacEmail({
    sender: sender(),
    to: [{ email }],
    subject: "Verify your Zohostar administrator email",
    textContent: `Your email verification code is ${code}. It expires in 10 minutes.`,
    htmlContent: `<p>Your Zohostar email verification code is <strong>${code}</strong>.</p><p>It expires in 10 minutes.</p>`,
  });
}

async function sendAdminInvite(email, inviteUrl) {
  const api = createEmailApi();
  await api.sendTransacEmail({
    sender: sender(),
    to: [{ email }],
    subject: "You have been invited to administer Zohostar",
    textContent: `An administrator invited you to Zohostar. Set your password using this link: ${inviteUrl}. The link expires in 24 hours.`,
    htmlContent: `<p>An administrator invited you to manage Zohostar.</p><p><a href="${inviteUrl}">Create your administrator password</a></p><p>This link expires in 24 hours. If you were not expecting this invitation, you can ignore this message.</p>`,
  });
}

module.exports = { sendAdminOtp, sendAdminVerification, sendAdminInvite };
