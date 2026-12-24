const brevo = require("@getbrevo/brevo");
const { shopOrigin } = require("./host");
const { getSettings } = require("./settings");

const escape = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const money = (value) => `₹${Number(value).toLocaleString("en-IN")}`;

function layout({ title, intro, code, rows = [], button, end }) {
  const table = rows.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 22px;border-top:1px solid #fecdd3">${rows
        .map(([label, value]) => `<tr><td style="padding:10px 0;border-bottom:1px solid #fecdd3;color:#7b5360;vertical-align:top">${escape(label)}</td><td align="right" style="padding:10px 0;border-bottom:1px solid #fecdd3;white-space:pre-line">${escape(value)}</td></tr>`)
        .join("")}</table>`
    : "";
  return `<!doctype html><html lang="en"><body style="margin:0;background:#fff1f2;font-family:Lato,Arial,sans-serif;color:#4c1424;font-size:16px;line-height:1.6"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:28px 14px"><table role="presentation" width="560" cellpadding="0" cellspacing="0" style="width:100%;max-width:560px;background:#fff;border-radius:18px"><tr><td style="padding:22px 28px;background:#ffe4e6;border-radius:18px 18px 0 0;font-size:24px;font-weight:700;color:#be123c">Ishiloops</td></tr><tr><td style="padding:28px"><h1 style="margin:0 0 14px;font-size:23px;line-height:1.3">${escape(title)}</h1><p style="margin:0 0 22px;white-space:pre-line">${escape(intro)}</p>${code ? `<p style="margin:0 0 22px;padding:18px;background:#fff1f2;border-radius:12px;text-align:center;font-size:32px;font-weight:700;letter-spacing:8px">${escape(code)}</p>` : ""}${table}${button ? `<p style="margin:0 0 22px"><a href="${escape(button[1])}" style="display:inline-block;padding:13px 24px;border-radius:99px;background:#e11d48;color:#fff;text-decoration:none;font-weight:700">${escape(button[0])}</a></p>` : ""}${end ? `<p style="margin:0;color:#7b5360;font-size:14px">${escape(end)}</p>` : ""}</td></tr></table></td></tr></table></body></html>`;
}

async function send(to, subject, parts, replyTo) {
  if (!process.env.BREVO_API_KEY) {
    if (process.env.NODE_ENV === "development") console.log(`[dev email] to ${to}: ${subject}${parts.code ? ` (code ${parts.code})` : ""}`);
    else console.error("Shop email not sent: BREVO_API_KEY is not configured.");
    return false;
  }
  const api = new brevo.TransactionalEmailsApi();
  api.setApiKey(brevo.TransactionalEmailsApiApiKeys.apiKey, process.env.BREVO_API_KEY);
  await api.sendTransacEmail({
    sender: { email: process.env.SHOP_EMAIL_FROM || process.env.EMAIL_FROM || "no-reply@zohostar.com", name: "Ishiloops" },
    to: [{ email: to }],
    ...(replyTo ? { replyTo: { email: replyTo } } : {}),
    subject,
    htmlContent: layout(parts),
  });
  return true;
}

// An email problem must never undo an order that is already saved.
const quietly = (work) => work().catch((error) => console.error("Shop email failed:", error?.message || error));

function orderRows(order) {
  return [
    ...order.items.map((item) => [`${item.name}${item.size ? `, ${item.size}` : ""}${item.colour ? `, ${item.colour}` : ""} × ${item.qty}`, money(item.price * item.qty)]),
    ...(order.discount ? [[`Coupon ${order.coupon}`, `-${money(order.discount)}`]] : []),
    ["Delivery", order.shipping ? money(order.shipping) : "Free"],
    ...(order.codFee ? [["Cash on delivery charge", money(order.codFee)]] : []),
    [order.method === "cod" ? "To pay on delivery" : "Paid", money(order.total)],
    ["Deliver to", [order.address.name, order.address.line1, order.address.line2, `${order.address.city} ${order.address.pincode}`, order.address.state, order.address.phone].filter(Boolean).join("\n")],
  ];
}

const orderLink = (order) => `${shopOrigin()}/o/${order.token}`;

module.exports = {
  signInCode: (email, code) => send(email, "Your Ishiloops sign-in code", { title: "Your sign-in code", intro: "Enter this code to sign in. It works for 10 minutes.", code, end: "If you didn't ask for this, you can ignore this email." }),

  orderPlaced: (order) =>
    quietly(async () => {
      const settings = await getSettings();
      await quietly(() => send(order.email, `Order ${order.number} confirmed`, { title: `Thank you, ${order.address.name}`, intro: `We have your order ${order.number}.${settings.dispatchText ? ` ${settings.dispatchText}` : ""}`, rows: orderRows(order), button: ["View your order", orderLink(order)] }, settings.email));
      if (settings.notifyEmail) {
        await send(settings.notifyEmail, `New order ${order.number}: ${money(order.total)}`, { title: `New order from ${order.address.name}`, intro: `${order.method === "cod" ? "Cash on delivery" : "Paid online"}. Email: ${order.email}${order.note ? `\nNote: ${order.note}` : ""}`, rows: orderRows(order), button: ["Open orders", `${(process.env.DOMAIN || "https://zohostar.com").replace(/\/$/, "")}/admin/shop/orders/${order._id}`] }, order.email);
      }
    }),

  orderUpdate: (order) =>
    quietly(async () => {
      const settings = await getSettings();
      const words = {
        making: ["We're making your order", "Your pieces are on the hook. We'll email you again when they are dispatched."],
        shipped: ["Your order is on its way", [order.courier && `Courier: ${order.courier}`, order.trackingNumber && `Tracking number: ${order.trackingNumber}`].filter(Boolean).join("\n") || "Your parcel has been handed to the courier."],
        delivered: ["Your order was delivered", "We hope you love it. You can leave a review from your order page."],
        cancelled: ["Your order was cancelled", order.paymentStatus === "refund_due" ? `We will refund ${money(order.total)} to the payment method you used.` : "Nothing more is needed from you."],
      }[order.status];
      if (words) await send(order.email, `${words[0]} (${order.number})`, { title: words[0], intro: words[1], button: ["View your order", orderLink(order)] }, settings.email);
    }),

  refunded: (order) => quietly(() => send(order.email, `Refund started for ${order.number}`, { title: "Your refund has started", intro: `We have refunded ${money(order.total)} through Razorpay. Your bank decides how soon it shows in your account.`, button: ["View your order", orderLink(order)] })),

  newRequest: (request) =>
    quietly(async () => {
      const { notifyEmail } = await getSettings();
      if (!notifyEmail) return;
      const name = { custom: "custom design request", contact: "message", feedback: "feedback" }[request.kind];
      await send(notifyEmail, `New ${name} from ${request.name}`, { title: `New ${name}`, intro: request.message, rows: [["Name", request.name], ["Phone", request.phone], ["Email", request.email], ["Item", request.item], ["Budget", request.budget], ["Needed by", request.neededBy], ["Rating", request.rating || ""], ["Pictures", request.images.join("\n")]].filter(([, value]) => value) }, request.email || undefined);
    }),
};
