const crypto = require("crypto");

const API = process.env.RAZORPAY_API_URL || "https://api.razorpay.com/v1";
const keyId = () => process.env.RAZORPAY_KEY_ID || "";
const keySecret = () => process.env.RAZORPAY_KEY_SECRET || "";
const isConfigured = () => Boolean(keyId() && keySecret());

async function call(method, path, body, headers = {}) {
  const response = await fetch(`${API}${path}`, {
    method,
    headers: {
      Authorization: `Basic ${Buffer.from(`${keyId()}:${keySecret()}`).toString("base64")}`,
      "Content-Type": "application/json",
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20000),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data?.error?.description || `Razorpay returned ${response.status}.`);
    error.razorpayStatus = response.status;
    throw error;
  }
  return data;
}

function safeEqual(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

const hmac = (value, secret) => crypto.createHmac("sha256", secret).update(value).digest("hex");

module.exports = {
  isConfigured,
  keyId,
  createOrder: (order) =>
    call("POST", "/orders", {
      amount: order.total * 100,
      currency: "INR",
      receipt: order.number,
      notes: { order: order.number },
    }),
  getPayment: (id) => call("GET", `/payments/${encodeURIComponent(id)}`),
  getOrderPayments: (id) => call("GET", `/orders/${encodeURIComponent(id)}/payments`),
  capture: (id, amount) => call("POST", `/payments/${encodeURIComponent(id)}/capture`, { amount, currency: "INR" }),
  refund: (id, amount, orderNumber) =>
    call("POST", `/payments/${encodeURIComponent(id)}/refund`, { amount, receipt: `refund-${orderNumber}`, notes: { order: orderNumber } }),
  validCheckoutSignature: (orderId, paymentId, signature) =>
    Boolean(keySecret()) && safeEqual(hmac(`${orderId}|${paymentId}`, keySecret()), signature),
  validWebhookSignature: (rawBody, signature) =>
    Boolean(process.env.RAZORPAY_WEBHOOK_SECRET) && safeEqual(hmac(rawBody, process.env.RAZORPAY_WEBHOOK_SECRET), signature),
};
