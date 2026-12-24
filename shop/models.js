const mongoose = require("mongoose");
const { Schema } = mongoose;
const text = (max, extra = {}) => ({ type: String, trim: true, maxlength: max, ...extra });
const rupees = (extra = {}) => ({ type: Number, min: 0, max: 1000000, validate: Number.isInteger, ...extra });
const model = (name, schema, collection) => mongoose.models[name] || mongoose.model(name, schema, collection);

const categorySchema = new Schema({
  name: text(60, { required: true }),
  slug: { type: String, required: true, unique: true },
  blurb: text(200),
  image: text(500),
  art: { type: String, default: "bouquet" },
  tone: { type: String, default: "rose" },
  order: { type: Number, default: 0 },
  isActive: { type: Boolean, default: true },
});

const productSchema = new Schema(
  {
    name: text(120, { required: true }),
    slug: { type: String, required: true, unique: true },
    category: { type: Schema.Types.ObjectId, ref: "ShopCategory", required: true, index: true },
    description: text(4000, { default: "" }),
    details: { type: [{ _id: false, label: text(60), value: text(300) }], default: [] },
    keywords: text(300, { default: "" }),
    price: rupees({ required: true, min: 1 }),
    mrp: rupees({ default: 0 }),
    // null means "made to order": no stock count is kept.
    stock: { type: Number, default: null, min: 0 },
    sizes: { type: [String], default: [] },
    // Colours a customer can pick. "image" is an optional real photo of that colour;
    // without one, the photo is recoloured on screen (public/tint.js).
    colours: { type: [{ _id: false, name: text(40), hex: { type: String, match: /^#[0-9a-f]{6}$/ }, image: text(500) }], default: [] },
    customColour: { type: Boolean, default: true },
    // Which yarn colour in the photo changes: { base, tol, min, dark, box }.
    tint: { type: Schema.Types.Mixed, default: null },
    images: { type: [{ _id: false, url: text(500), publicId: text(200) }], default: [] },
    // Drawing shown until a photo is uploaded.
    art: { type: String, default: "bouquet" },
    tone: { type: String, default: "rose" },
    clearance: { type: Boolean, default: false },
    featured: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    position: { type: Number, default: 0 },
    sold: { type: Number, default: 0 },
    ratingSum: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
  },
  { timestamps: true },
);

const addressFields = {
  name: text(80, { required: true }),
  phone: text(10, { required: true }),
  line1: text(160, { required: true }),
  line2: text(160, { default: "" }),
  city: text(80, { required: true }),
  state: text(60, { required: true }),
  pincode: text(6, { required: true }),
};

const ORDER_STATUSES = ["pending_payment", "confirmed", "making", "shipped", "delivered", "cancelled"];
const PAYMENT_STATUSES = ["pending", "cod", "paid", "expired", "refund_due", "refunding", "refunded"];

const orderSchema = new Schema(
  {
    number: { type: String, required: true, unique: true },
    token: { type: String, required: true, unique: true },
    email: text(254, { required: true, lowercase: true, index: true }),
    address: new Schema(addressFields, { _id: false }),
    items: [
      {
        _id: false,
        product: { type: Schema.Types.ObjectId, ref: "ShopProduct" },
        name: String,
        slug: String,
        image: String,
        art: String,
        tone: String,
        size: String,
        colour: String,
        hex: String,
        tint: Schema.Types.Mixed,
        qty: Number,
        price: Number,
        held: Boolean,
      },
    ],
    note: text(500, { default: "" }),
    subtotal: Number,
    discount: { type: Number, default: 0 },
    coupon: { type: String, default: "" },
    shipping: { type: Number, default: 0 },
    codFee: { type: Number, default: 0 },
    total: Number,
    method: { type: String, enum: ["online", "cod"], required: true },
    paymentStatus: { type: String, enum: PAYMENT_STATUSES, required: true },
    status: { type: String, enum: ORDER_STATUSES, required: true, index: true },
    // True once stock and coupon use have been given back.
    released: { type: Boolean, default: false },
    razorpayOrderId: { type: String, index: true },
    razorpayPaymentId: String,
    refundId: String,
    attention: { type: String, default: "" },
    courier: text(80, { default: "" }),
    trackingNumber: text(80, { default: "" }),
    trackingUrl: text(500, { default: "" }),
    timeline: { type: [{ _id: false, status: String, at: Date, note: String }], default: [] },
    payBy: Date,
  },
  { timestamps: true },
);

const couponSchema = new Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true, match: /^[A-Z0-9]{3,20}$/ },
    type: { type: String, enum: ["percent", "flat"], required: true },
    value: rupees({ required: true, min: 1 }),
    maxDiscount: rupees({ default: 0 }),
    minOrder: rupees({ default: 0 }),
    usageLimit: rupees({ default: 0 }),
    used: { type: Number, default: 0 },
    expiresAt: Date,
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

const reviewSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: "ShopProduct", required: true },
    order: { type: Schema.Types.ObjectId, ref: "ShopOrder", required: true },
    name: text(80, { required: true }),
    rating: { type: Number, min: 1, max: 5, required: true },
    text: text(1500, { default: "" }),
    status: { type: String, enum: ["pending", "approved", "hidden"], default: "pending" },
  },
  { timestamps: true },
);
reviewSchema.index({ order: 1, product: 1 }, { unique: true });
reviewSchema.index({ product: 1, status: 1 });

const customerSchema = new Schema(
  {
    email: text(254, { required: true, unique: true, lowercase: true }),
    name: text(80, { default: "" }),
    phone: text(10, { default: "" }),
    addresses: { type: [new Schema(addressFields)], default: [] },
    wishlist: { type: [String], default: [] },
    otp: String,
    otpExpires: Date,
    otpSentAt: Date,
    otpAttempts: { type: Number, default: 0 },
  },
  { timestamps: true },
);

const requestSchema = new Schema(
  {
    kind: { type: String, enum: ["custom", "contact", "feedback"], required: true },
    name: text(80, { required: true }),
    email: text(254, { default: "", lowercase: true }),
    phone: text(10, { default: "" }),
    item: text(80, { default: "" }),
    budget: text(40, { default: "" }),
    neededBy: text(20, { default: "" }),
    rating: { type: Number, min: 0, max: 5, default: 0 },
    message: text(3000, { required: true }),
    images: { type: [String], default: [] },
    isDone: { type: Boolean, default: false },
  },
  { timestamps: true },
);

const subscriberSchema = new Schema({ email: text(254, { required: true, unique: true, lowercase: true }) }, { timestamps: true });

const settingSchema = new Schema({ _id: String, values: { type: Schema.Types.Mixed, default: {} } });

module.exports = {
  ORDER_STATUSES,
  Category: model("ShopCategory", categorySchema, "shop_categories"),
  Product: model("ShopProduct", productSchema, "shop_products"),
  Order: model("ShopOrder", orderSchema, "shop_orders"),
  Coupon: model("ShopCoupon", couponSchema, "shop_coupons"),
  Review: model("ShopReview", reviewSchema, "shop_reviews"),
  Customer: model("ShopCustomer", customerSchema, "shop_customers"),
  Request: model("ShopRequest", requestSchema, "shop_requests"),
  Subscriber: model("ShopSubscriber", subscriberSchema, "shop_subscribers"),
  Setting: model("ShopSetting", settingSchema, "shop_settings"),
};
