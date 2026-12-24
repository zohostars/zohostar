# Ishiloops shop

The shop runs inside the Zohostar app. A request for the shop's host name goes to `shop/`; every other request goes to Zohostar as before. The two sites have separate cookies and security rules, and share the MongoDB database (shop collections start with `shop_`) and the administrator login.

## Go live

1. **DNS:** where the zohostar.com DNS is managed, add a record named `ishiloops` that points to the same server as zohostar.com (an A record with the same IP address, or the CNAME your host gives you).
2. **Host:** add `ishiloops.zohostar.com` as a second domain of the same app and turn on SSL for it. If you use Nginx, add the name to `server_name`, pass on the `Host` header, and run Certbot for it.
3. **Environment:** set `SHOP_DOMAIN=https://ishiloops.zohostar.com` and restart. Brevo and Cloudinary use the same variables as Zohostar.
4. **Products:** sign in at `https://zohostar.com/login`, open **Ishiloops shop** and choose **Add my products** (or run `npm run shop:seed`). Running it again never changes existing products.
5. **Photos:** choose **Move photos to Cloudinary** on the same page.
6. **Razorpay:** see below.
7. **Shop settings:** set delivery charges and making time, read the four policies, then switch on **Accept orders on the website**.

## Razorpay

1. In the Razorpay dashboard, create API keys. Start with test mode.
2. Set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`, then restart. Without them, the shop offers only cash on delivery.
3. Add a webhook with the address `https://ishiloops.zohostar.com/payment/webhook`, a long random secret, and the events `payment.captured` and `order.paid`. Set the same secret as `RAZORPAY_WEBHOOK_SECRET`.
4. Place a test order, then a refund, before you switch to live keys.

The server works out every price, checks Razorpay's signature, and fetches the payment from Razorpay before it confirms an order. An unpaid online order holds its stock for 30 minutes.

## Colours

Every product has a colour list. When a customer picks a colour, `shop/public/tint.js` changes the matching yarn in the photo on their screen. In the product form you can tap the yarn that should change, test a colour, or add a real photo for a colour, which is then shown instead. The chosen colour is saved with the order.

## Home page

The banner text and photo are in **Shop settings**. Products ticked for the home page appear under Featured products. "What our customers say" appears by itself once you publish a review from a delivered order. Newsletter emails can be downloaded from **Requests**; the shop only collects them.

## Run locally

Set `DOMAIN=http://localhost:3000`, `SHOP_DOMAIN=http://ishiloops.localhost:3000` and `NODE_ENV=development`, then open `http://ishiloops.localhost:3000`. Without a Brevo key, sign-in codes are printed in the terminal.

## Good to know

- `/admin/backup` covers Zohostar content only. Use MongoDB Atlas backups for shop data; orders can also be downloaded as CSV.
- Stock left empty means made to order.
- The payment check for unfinished orders runs every five minutes inside the app, so the app must stay running.
