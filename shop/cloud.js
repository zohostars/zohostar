const { v2: cloudinary } = require("cloudinary");

const isConfigured = () => Boolean(process.env.CLOUD_NAME && process.env.CLOUD_API_KEY && process.env.CLOUD_API_SECRET);

function client() {
  cloudinary.config({ cloud_name: process.env.CLOUD_NAME, api_key: process.env.CLOUD_API_KEY, api_secret: process.env.CLOUD_API_SECRET });
  return cloudinary;
}

// Looks at the file itself, because a Content-Type header can say anything.
function isImage(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return false;
  const start = buffer.subarray(0, 4).toString("hex");
  return start.startsWith("ffd8ff") || start === "89504e47" || (start === "52494646" && buffer.subarray(8, 12).toString() === "WEBP");
}

const upload = (buffer, folder) =>
  new Promise((resolve, reject) => {
    client()
      .uploader.upload_stream({ folder, resource_type: "image", transformation: { width: 2000, height: 2000, crop: "limit" } }, (error, result) =>
        error ? reject(error) : resolve({ url: result.secure_url, publicId: result.public_id }),
      )
      .end(buffer);
  });

const isOurs = (url) => typeof url === "string" && isConfigured() && /^[^\s"'<>\\]{1,500}$/.test(url) && url.startsWith(`https://res.cloudinary.com/${process.env.CLOUD_NAME}/image/upload/`);

// Asks Cloudinary for a smaller, modern-format copy.
function img(url, width) {
  const match = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.+)$/.exec(url || "");
  return match ? `${match[1]}f_auto,q_auto,c_limit,w_${width}/${match[2]}` : url;
}

module.exports = { isConfigured, isImage, isOurs, upload, img };
