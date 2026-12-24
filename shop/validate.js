const STATES = ["Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chandigarh", "Chhattisgarh", "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jammu and Kashmir", "Jharkhand", "Karnataka", "Kerala", "Ladakh", "Lakshadweep", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Puducherry", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal"];

const line = (value, max = 160) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "");
const block = (value, max = 3000) => (typeof value === "string" ? value.replace(/\r\n/g, "\n").trim().slice(0, max) : "");
const email = (value) => {
  const clean = line(value, 254).toLowerCase();
  return /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(clean) ? clean : "";
};
const phone = (value) => {
  const digits = line(value, 20).replace(/\D/g, "").replace(/^(?:91|0)(?=\d{10}$)/, "");
  return /^[6-9]\d{9}$/.test(digits) ? digits : "";
};

function address(body) {
  const value = {
    name: line(body.name, 80),
    phone: phone(body.phone),
    line1: line(body.line1),
    line2: line(body.line2),
    city: line(body.city, 80),
    state: STATES.includes(body.state) ? body.state : "",
    pincode: /^[1-9]\d{5}$/.test(line(body.pincode, 6)) ? line(body.pincode, 6) : "",
  };
  const errors = {};
  if (!value.name) errors.name = "Enter the name for the parcel.";
  if (!value.phone) errors.phone = "Enter a 10-digit Indian mobile number.";
  if (!value.line1) errors.line1 = "Enter the house number and street.";
  if (!value.city) errors.city = "Enter the city or town.";
  if (!value.state) errors.state = "Choose a state.";
  if (!value.pincode) errors.pincode = "Enter a 6-digit PIN code.";
  return { value, errors };
}

module.exports = { STATES, line, block, email, phone, address };
