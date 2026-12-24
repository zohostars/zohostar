const { Setting } = require("./models");

// Every field here appears in Admin > Ishiloops > Shop settings.
const GROUPS = [
  {
    title: "Orders and payment",
    fields: [
      ["acceptOrders", "Accept orders on the website", "bool", false, "Keep this off until photos, prices and delivery charges are ready."],
      ["codEnabled", "Offer cash on delivery", "bool", true],
      ["shippingFee", "Delivery charge (₹)", "int", 0],
      ["freeShippingAbove", "Free delivery for orders of (₹) or more. 0 = never free", "int", 0],
      ["codFee", "Extra charge for cash on delivery (₹)", "int", 0],
      ["dispatchText", "Making and delivery time", "line", "", "Shown on product pages and in the bag, for example: Made in 4 to 6 days, delivered in 3 to 5 days."],
      ["notifyEmail", "Send new order emails to", "line", "ishika.prakash06@gmail.com"],
    ],
  },
  {
    title: "Home page",
    fields: [
      ["heroNote", "Handwritten line above the heading", "line", "Handmade happiness"],
      ["heroTitle", "Main heading", "line", "Crochet gifts made to be kept"],
      ["heroText", "Text under the heading", "text", "Bouquets, cardigans, toys and bags, crocheted by hand in the colour you choose."],
      ["heroImage", "Banner photo link. Empty = the banner made from your products", "image", ""],
      ["logoUrl", "Logo image link (upload one below)", "image", ""],
    ],
  },
  {
    title: "Contact details",
    fields: [
      ["phone", "Phone", "line", "6299468998"],
      ["phone2", "Second phone", "line", "7678259037"],
      ["whatsapp", "WhatsApp number with country code", "line", "916299468998"],
      ["email", "Email", "line", "ishika.prakash06@gmail.com"],
      ["address", "Address", "text", "C-145 Yadu Apartment,\nExtension 2, Shalimar Garden,\nGhaziabad 201005"],
      ["hours", "Opening hours", "text", "Mon to Fri: 8am to 8pm\nSaturday: 10am to 7pm\nSunday: 10am to 8pm"],
      ["instagram", "Instagram link", "url", "https://www.instagram.com/ishiloops_240"],
      ["facebook", "Facebook link", "url", "https://www.facebook.com/share/18RjmbDUJB/"],
      ["twitter", "Twitter / X link", "url", ""],
    ],
  },
  {
    title: "Policies (drafts: read and correct these before you open)",
    fields: [
      ["shippingPolicy", "Delivery policy", "long", "We deliver across India by courier.\n\nMost pieces are made after you order, so making time is added before dispatch. When your parcel leaves us, we add the courier name and tracking number to your order page and email them to you.\n\nPlease check your address and phone number before you pay. If you spot a mistake, contact us before the order is dispatched."],
      ["returnsPolicy", "Returns and refunds", "long", "You can cancel an order from your order page until we start making it.\n\nIf your parcel arrives damaged or is not what you ordered, contact us with your order number and photos, and we will repair it, replace it or refund you.\n\nPieces made to your own design can be returned only if they are damaged or incorrect.\n\nApproved refunds for online payments go back to the payment method you used. For cash on delivery, we ask for your UPI ID or bank details and pay you there."],
      ["privacyPolicy", "Privacy policy", "long", "We collect your name, email, phone number and address to make and deliver your order, and to reply to you.\n\nOnline payments are handled by Razorpay. We do not see or store your card, UPI or bank login details.\n\nWe share your delivery details with the courier that carries your parcel. We use service providers for hosting, email and image storage.\n\nWe use a cookie to remember your bag and keep you signed in.\n\nTo see, correct or delete your details, email us."],
      ["termsPolicy", "Terms of use", "long", "Every piece is made by hand, so small differences in colour, size and stitch from the photos are normal.\n\nPrices are in Indian rupees. The total, including delivery, is shown before you place an order.\n\nWe may cancel an order if a piece can't be made or a price was shown in error. If you have already paid, we refund you in full.\n\nPlease send only designs and pictures that you have the right to use for custom orders."],
    ],
  },
];

const FIELDS = GROUPS.flatMap((group) => group.fields.map(([key, label, type, fallback]) => ({ key, label, type, fallback })));
const DEFAULTS = Object.fromEntries(FIELDS.map((field) => [field.key, field.fallback]));

let cache = null;
let cachedAt = 0;

async function getSettings() {
  if (cache && Date.now() - cachedAt < 15000) return cache;
  const saved = await Setting.findById("shop").lean();
  cache = { ...DEFAULTS, ...(saved?.values || {}) };
  cachedAt = Date.now();
  return cache;
}

function cleanSettings(body) {
  const values = {};
  for (const { key, label, type } of FIELDS) {
    const raw = typeof body[key] === "string" ? body[key].trim() : "";
    if (type === "bool") values[key] = body[key] === "on";
    else if (type === "int") {
      if (!/^\d{1,6}$/.test(raw || "0")) throw new Error(`${label}: enter a whole number.`);
      values[key] = Number(raw || 0);
    } else if (type === "url" || type === "image") {
      if (raw && !/^https:\/\/[^\s"'<>]{4,490}$/.test(raw)) throw new Error(`${label}: enter a full https:// link.`);
      values[key] = raw;
    } else values[key] = raw.slice(0, type === "long" ? 8000 : 500);
  }
  if (values.notifyEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.notifyEmail)) throw new Error("Enter a valid order email address.");
  values.whatsapp = values.whatsapp.replace(/\D/g, "");
  return values;
}

async function saveSettings(values) {
  await Setting.updateOne({ _id: "shop" }, { $set: { values } }, { upsert: true });
  cache = null;
}

module.exports = { GROUPS, getSettings, cleanSettings, saveSettings };
