# Zohostar

Zohostar is a business website for Zoho application setup, workflows and enquiries. The public site includes service information, illustrative project ideas, contact details, and draft privacy/terms pages. Project cards are explicitly examples, not client case studies.

## Run locally

1. Copy `.env.example` to `.env` and configure the required variables below.
   Use `NODE_ENV=development` and `DOMAIN=http://localhost:3000` for local HTTP
   testing; production mode enables secure-only cookies.
2. Install dependencies with `npm install`.
3. Build the Tailwind stylesheet with `npm run build:css`.
4. Start the server with `npm run dev` or `npm start`.

For the complete public visitor, administrator, developer, stack, and request-flow
guide, see [docs/PROJECT-GUIDE.md](./docs/PROJECT-GUIDE.md).

The server uses MongoDB and Brevo transactional email for administrator verification, sign-in codes and invitations.
After signing in, use `/admin/contacts` to view enquiries and reply from the
scrollable message dialog. Use `/admin/settings` to update the public logo,
navigation, footer, homepage, about/services copy and partner logos. Image
uploads require the optional Cloudinary credentials below. See
[docs/PROJECT-GUIDE.md](./docs/PROJECT-GUIDE.md) for provider setup, the full
website flow, image delivery, and sitemap/SEO behavior.

## Environment

- `ATLASDB_URL`: MongoDB connection string.
- `SECRET`: long, random session secret.
- `DOMAIN`: public site origin, for example `https://zohostar.com`.
- `BREVO_API_KEY`: Brevo transactional email API key.
- `EMAIL_FROM`: verified sender address in Brevo, for example `no-reply@zohostar.com`.
- `CONTACT_NOTIFICATION_EMAIL`: optional recipient for new enquiry notifications; otherwise the admin settings or active administrator address is used.
- `ALLOW_INITIAL_ADMIN_SIGNUP`: set to `true` only while creating the first administrator.
- `CLOUD_NAME`, `CLOUD_API_KEY`, `CLOUD_API_SECRET`: optional Cloudinary credentials used for admin image uploads.

The initial administrator setup is available only when this flag is enabled and no administrator exists. It verifies the email, then asks for a password. After creation, set the environment flag to `false`. Administrators can invite other administrators from `/admin/dashboard`. Invitation links expire after 24 hours. Admin sign-in requires a password and a six-digit email code.

## Content to confirm before launch

Set the public contact details and notification recipient to monitored business addresses, and add confirmed phone, address and social details if needed. Review the privacy and terms pages against the actual business and applicable legal requirements before publishing.

Zoho is a third-party product brand. The site describes Zohostar as an independent business and does not claim Zoho partnership, certification or endorsement.
