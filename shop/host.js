// Ishiloops runs on its own subdomain but in the same Node process as Zohostar.
// SHOP_DOMAIN is the public origin, e.g. https://ishiloops.zohostar.com.
function shopOrigin() {
  if (process.env.SHOP_DOMAIN) return process.env.SHOP_DOMAIN.replace(/\/$/, "");
  const main = new URL(process.env.DOMAIN || "https://zohostar.com");
  return `${main.protocol}//ishiloops.${main.host.replace(/^www\./, "")}`;
}

function isShopHost(hostname) {
  const host = String(hostname || "").toLowerCase();
  return host === new URL(shopOrigin()).hostname || host === "ishiloops.localhost";
}

module.exports = { shopOrigin, isShopHost };
