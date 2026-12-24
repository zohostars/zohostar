const mongoose = require("mongoose");
const { Product, Coupon } = require("./models");

const MAX_QTY = 10;
const lineKey = (line) => [line.id, line.size || "", line.colour || ""].join("|");
const picture = (product) => product.images?.[0]?.url || "";

function cleanQty(value) {
  const qty = Number(value);
  return Number.isInteger(qty) && qty > 0 ? Math.min(qty, MAX_QTY) : 1;
}

// "" means the colour in the photo. Returns null when the colour can't be ordered.
function findColour(product, value) {
  const wanted = String(value || "").trim();
  if (!wanted || !product.colours.length) return { name: "", hex: "", image: "" };
  const listed = product.colours.find((colour) => colour.name === wanted);
  if (listed) return { name: listed.name, hex: listed.hex, image: listed.image || "" };
  const own = product.customColour && /^Custom (#[0-9a-f]{6})$/.exec(wanted);
  return own ? { name: wanted, hex: own[1], image: "" } : null;
}

// Checks a product and its chosen options before it goes in the bag.
async function makeLine(body) {
  const id = String(body.id || "");
  const product = mongoose.isValidObjectId(id) ? await Product.findOne({ _id: id, isActive: true }).lean() : null;
  if (!product) throw new Error("This piece is no longer available.");
  if (product.stock === 0) throw new Error(`${product.name} is sold out.`);
  const size = product.sizes.length ? String(body.size || "") : "";
  const colour = findColour(product, body.colour);
  if (product.sizes.length && !product.sizes.includes(size)) throw Object.assign(new Error("Choose a size first."), { product });
  if (!colour) throw Object.assign(new Error("That colour is not available. Choose another."), { product });
  return { line: { id, size, colour: colour.name, qty: cleanQty(body.qty) }, product };
}

function addLine(cart, line) {
  const found = cart.find((item) => lineKey(item) === lineKey(line));
  if (found) found.qty = Math.min(found.qty + line.qty, MAX_QTY);
  else if (cart.length >= 30) throw new Error("Your bag is full. Place this order first, then add more.");
  else cart.push(line);
}

function couponDiscount(coupon, subtotal) {
  const raw = coupon.type === "percent" ? Math.floor((subtotal * Math.min(coupon.value, 100)) / 100) : coupon.value;
  const capped = coupon.type === "percent" && coupon.maxDiscount ? Math.min(raw, coupon.maxDiscount) : raw;
  // An order always costs at least ₹1, because a ₹0 payment can't be taken.
  return Math.max(0, Math.min(capped, subtotal - 1));
}

async function findCoupon(code, subtotal) {
  const coupon = await Coupon.findOne({ code: String(code || "").trim().toUpperCase().slice(0, 20), isActive: true }).lean();
  if (!coupon) throw new Error("This coupon code isn't valid.");
  if (coupon.expiresAt && coupon.expiresAt < new Date()) throw new Error("This coupon has expired.");
  if (coupon.usageLimit && coupon.used >= coupon.usageLimit) throw new Error("This coupon has been fully used.");
  if (subtotal < coupon.minOrder) throw new Error(`Add ₹${(coupon.minOrder - subtotal).toLocaleString("en-IN")} more to use this coupon.`);
  return coupon;
}

// Prices always come from the database, never from the browser.
async function priceCart(cart, { couponCode, method, settings }) {
  const products = await Product.find({ _id: { $in: cart.map((line) => line.id) }, isActive: true }).lean();
  const byId = new Map(products.map((product) => [String(product._id), product]));
  const wanted = new Map();
  const lines = [];
  for (const line of cart) {
    const product = byId.get(line.id);
    if (!product) {
      lines.push({ key: lineKey(line), qty: line.qty, missing: true, problem: "This piece is no longer available. Remove it to continue." });
      continue;
    }
    const total = (wanted.get(line.id) || 0) + line.qty;
    wanted.set(line.id, total);
    let problem = "";
    if (product.stock !== null && total > product.stock) {
      problem = product.stock ? `Only ${product.stock} left. Lower the quantity.` : "Sold out. Remove it to continue.";
    } else if ((product.sizes.length && !product.sizes.includes(line.size)) || !findColour(product, line.colour)) {
      problem = "That option has changed. Remove it and choose again.";
    }
    const colour = findColour(product, line.colour) || { hex: "", image: "" };
    lines.push({ ...line, key: lineKey(line), product, hex: colour.image ? "" : colour.hex, image: colour.image || picture(product), amount: product.price * line.qty, problem });
  }
  const good = lines.filter((line) => !line.missing);
  const subtotal = good.reduce((sum, line) => sum + line.amount, 0);
  let coupon = null;
  let couponError = "";
  if (couponCode && subtotal) {
    try {
      coupon = await findCoupon(couponCode, subtotal);
    } catch (error) {
      couponError = error.message;
    }
  }
  const discount = coupon ? couponDiscount(coupon, subtotal) : 0;
  const free = settings.freeShippingAbove > 0 && subtotal - discount >= settings.freeShippingAbove;
  const shipping = !subtotal || free ? 0 : settings.shippingFee;
  const codFee = subtotal && method === "cod" ? settings.codFee : 0;
  return {
    lines,
    count: cart.reduce((sum, line) => sum + line.qty, 0),
    subtotal,
    coupon,
    couponError,
    discount,
    shipping,
    codFee,
    total: subtotal - discount + shipping + codFee,
    toFree: settings.freeShippingAbove > 0 && settings.shippingFee > 0 && !free ? settings.freeShippingAbove - (subtotal - discount) : 0,
    hasProblem: lines.some((line) => line.problem),
  };
}

module.exports = { MAX_QTY, makeLine, addLine, lineKey, findCoupon, priceCart, cleanQty };
