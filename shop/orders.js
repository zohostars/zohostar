const crypto = require("crypto");
const { Order, Product, Coupon } = require("./models");
const razorpay = require("./razorpay");
const mail = require("./mail");

const PAY_WINDOW_MS = 30 * 60 * 1000;
const event = (status, note = "") => ({ status, at: new Date(), note });

function orderNumber() {
  const date = new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(2, 10).replace(/-/g, "");
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return `IL${date}${Array.from({ length: 5 }, () => letters[crypto.randomInt(letters.length)]).join("")}`;
}

// Takes counted stock. The filter makes this safe when two people buy the last one.
async function holdStock(items) {
  const done = [];
  for (const item of items) {
    if (!item.held) continue;
    const result = await Product.updateOne({ _id: item.product, stock: { $gte: item.qty } }, { $inc: { stock: -item.qty } });
    if (!result.modifiedCount) {
      await returnStock(done);
      return item;
    }
    done.push(item);
  }
  return null;
}

async function returnStock(items) {
  for (const item of items) {
    // The type check skips a product that was switched to "made to order" meanwhile.
    if (item.held) await Product.updateOne({ _id: item.product, stock: { $gte: 0 } }, { $inc: { stock: item.qty } });
  }
}

async function takeCoupon(coupon) {
  if (!coupon) return true;
  const filter = { _id: coupon._id, isActive: true };
  if (coupon.usageLimit) filter.used = { $lt: coupon.usageLimit };
  return Boolean((await Coupon.updateOne(filter, { $inc: { used: 1 } })).modifiedCount);
}

async function release(order) {
  const first = await Order.updateOne({ _id: order._id, released: false }, { $set: { released: true } });
  if (!first.modifiedCount) return;
  await returnStock(order.items);
  if (order.coupon) await Coupon.updateOne({ code: order.coupon, used: { $gt: 0 } }, { $inc: { used: -1 } });
}

async function placeOrder({ priced, email, address, note, method }) {
  const items = priced.lines.map((line) => ({
    product: line.product._id,
    name: line.product.name,
    slug: line.product.slug,
    image: line.image,
    art: line.product.art,
    tone: line.product.tone,
    size: line.size,
    colour: line.colour,
    hex: line.hex,
    tint: line.product.tint,
    qty: line.qty,
    price: line.product.price,
    held: line.product.stock !== null,
  }));
  const short = await holdStock(items);
  if (short) throw new Error(`${short.name} just sold out in that quantity. Update your bag and try again.`);
  if (!(await takeCoupon(priced.coupon))) {
    await returnStock(items);
    throw new Error("This coupon has just been fully used. Remove it and try again.");
  }
  const online = method === "online";
  let order;
  try {
    order = await Order.create({
      number: orderNumber(),
      token: crypto.randomBytes(24).toString("hex"),
      email,
      address,
      note,
      items,
      subtotal: priced.subtotal,
      discount: priced.discount,
      coupon: priced.coupon?.code || "",
      shipping: priced.shipping,
      codFee: priced.codFee,
      total: priced.total,
      method,
      paymentStatus: online ? "pending" : "cod",
      status: online ? "pending_payment" : "confirmed",
      payBy: online ? new Date(Date.now() + PAY_WINDOW_MS) : undefined,
      timeline: [event(online ? "pending_payment" : "confirmed")],
    });
  } catch (error) {
    await returnStock(items);
    if (priced.coupon) await Coupon.updateOne({ _id: priced.coupon._id }, { $inc: { used: -1 } });
    throw error;
  }
  if (online) {
    try {
      const created = await razorpay.createOrder(order);
      order.razorpayOrderId = created.id;
      await order.save();
    } catch (error) {
      console.error(`Razorpay order failed for ${order.number}:`, error.message);
      await Order.updateOne({ _id: order._id }, { $set: { status: "cancelled", paymentStatus: "expired" }, $push: { timeline: event("cancelled", "Payment could not be started.") } });
      await release(order);
      throw new Error("The payment page couldn't be opened, and you have not been charged. Try again in a minute.");
    }
  } else {
    await afterConfirmed(order);
  }
  return order;
}

async function afterConfirmed(order) {
  for (const item of order.items) await Product.updateOne({ _id: item.product }, { $inc: { sold: item.qty } });
  mail.orderPlaced(order);
}

// Called by the browser check, the webhook and the sweeper. Only the first one wins.
async function markPaid(razorpayOrderId, payment) {
  const order = await Order.findOne({ razorpayOrderId });
  if (!order) return null;
  if (payment.order_id !== razorpayOrderId || payment.currency !== "INR" || payment.amount !== order.total * 100 || payment.status !== "captured") {
    throw new Error(`Payment ${payment.id} does not match order ${order.number}.`);
  }
  const paid = await Order.findOneAndUpdate(
    { _id: order._id, paymentStatus: { $in: ["pending", "expired"] } },
    { $set: { paymentStatus: "paid", status: "confirmed", razorpayPaymentId: payment.id }, $push: { timeline: event("confirmed", "Payment received.") } },
    { new: true },
  );
  if (!paid) return Order.findById(order._id);
  if (paid.released) {
    // The payment arrived after the 30-minute hold had ended.
    const short = await holdStock(paid.items);
    const attention = short
      ? `Paid after the payment time ran out, and ${short.name} is now out of stock. Make it, or cancel and refund.`
      : "Paid after the payment time ran out. The stock was still available.";
    await Order.updateOne({ _id: paid._id }, { $set: { attention, ...(short ? {} : { released: false }) } });
    if (!short && paid.coupon) await Coupon.updateOne({ code: paid.coupon }, { $inc: { used: 1 } });
  }
  await afterConfirmed(paid);
  return paid;
}

// Confirms a payment with Razorpay itself, capturing it if the account is set to manual capture.
async function confirmPayment(razorpayOrderId, paymentId) {
  let payment = await razorpay.getPayment(paymentId);
  if (payment.status === "authorized" && payment.order_id === razorpayOrderId) payment = await razorpay.capture(paymentId, payment.amount);
  return markPaid(razorpayOrderId, payment);
}

async function cancelOrder(order, { by, from, note = "" }) {
  const paid = order.paymentStatus === "paid";
  const cancelled = await Order.findOneAndUpdate(
    { _id: order._id, status: { $in: from }, paymentStatus: order.paymentStatus },
    {
      $set: { status: "cancelled", paymentStatus: paid ? "refund_due" : order.method === "cod" ? "cod" : "expired" },
      $push: { timeline: event("cancelled", note || `Cancelled by ${by}.`) },
    },
    { new: true },
  );
  if (!cancelled) return null;
  await release(cancelled);
  if (order.status !== "pending_payment") {
    for (const item of cancelled.items) await Product.updateOne({ _id: item.product, sold: { $gte: item.qty } }, { $inc: { sold: -item.qty } });
  }
  return cancelled;
}

async function refundOrder(id) {
  const order = await Order.findOneAndUpdate({ _id: id, status: "cancelled", paymentStatus: "refund_due" }, { $set: { paymentStatus: "refunding" } }, { new: true });
  if (!order) throw new Error("This order has no refund waiting.");
  try {
    const refund = await razorpay.refund(order.razorpayPaymentId, order.total * 100, order.number);
    await Order.updateOne({ _id: id }, { $set: { paymentStatus: "refunded", refundId: refund.id }, $push: { timeline: event("refunded", `₹${order.total.toLocaleString("en-IN")} refunded.`) } });
  } catch (error) {
    if (error.razorpayStatus >= 400 && error.razorpayStatus < 500) {
      await Order.updateOne({ _id: id }, { $set: { paymentStatus: "refund_due" } });
      throw new Error(`Razorpay refused the refund: ${error.message}`);
    }
    // No clear answer: do not allow a second refund until someone has checked.
    await Order.updateOne({ _id: id }, { $set: { attention: "The refund request got no clear answer. Check this payment in the Razorpay dashboard before trying anything else." } });
    throw new Error("Razorpay did not answer clearly. Check this payment in the Razorpay dashboard.");
  }
  return Order.findById(id);
}

// Gives stock back when an online payment is not finished in time.
async function sweep() {
  const late = await Order.find({ status: "pending_payment", payBy: { $lt: new Date() } }).limit(50);
  for (const order of late) {
    try {
      if (order.razorpayOrderId) {
        const { items = [] } = await razorpay.getOrderPayments(order.razorpayOrderId);
        const payment = items.find((item) => ["captured", "authorized"].includes(item.status));
        if (payment) {
          await confirmPayment(order.razorpayOrderId, payment.id);
          continue;
        }
      }
      await cancelOrder(order, { by: "system", from: ["pending_payment"], note: "Payment was not completed in time." });
    } catch (error) {
      console.error(`Could not check unpaid order ${order.number}:`, error.message);
    }
  }
}

function startSweeper() {
  setInterval(() => sweep().catch((error) => console.error("Order check failed:", error.message)), 5 * 60 * 1000).unref();
}

module.exports = { event, placeOrder, markPaid, confirmPayment, cancelOrder, refundOrder, sweep, startSweeper };
