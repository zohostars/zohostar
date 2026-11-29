const transformations = {
  brand: "f_auto,q_auto,w_640,h_300,c_limit",
  partner: "f_auto,q_auto,w_360,h_190,c_limit",
  content: "f_auto,q_auto,w_1200,h_900,c_limit",
};

function optimizeImageUrl(url, variant = "content") {
  if (typeof url !== "string") return url;
  const uploadPath = /^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\//;
  const uploadMatch = url.match(uploadPath);
  if (!uploadMatch) return url;

  const assetPath = url.slice(uploadMatch[0].length);
  const firstSegment = assetPath.split("/")[0];
  if (
    firstSegment.includes(",") ||
    /^(?:f_auto|q_auto|w_\d+|h_\d+|c_(?:fit|limit|fill|scale|crop|thumb|pad)|g_auto)(?:,|$)/.test(
      firstSegment,
    )
  ) {
    return url;
  }

  const transform = transformations[variant] || transformations.content;
  return `${uploadMatch[0]}${transform}/${assetPath}`;
}

module.exports = optimizeImageUrl;
