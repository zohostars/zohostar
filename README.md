# Zohostar

Zohostar is a business website for Zoho application setup, workflows and enquiries. The public site includes service information, illustrative project ideas, contact details, and draft privacy/terms pages. Project cards are explicitly examples, not client case studies.

## Run locally

1. Configure the environment variables below in your local `.env`.
2. Install dependencies with `npm install`.
3. Build the Tailwind stylesheet with `npm run build:css`.
4. Start the server with `npm run dev` or `npm start`.

For the complete public visitor, administrator, developer, stack, and request-flow
guide, see [docs/PROJECT-GUIDE.md](./docs/PROJECT-GUIDE.md).

The server uses MongoDB and Brevo transactional email for administrator verification, sign-in codes and invitations.

## Environment

- `ATLASDB_URL`: MongoDB connection string.
- `SECRET`: long, random session secret.
- `DOMAIN`: public site origin, for example `https://zohostar.com`.
- `BREVO_API_KEY`: Brevo transactional email API key.
- `EMAIL_FROM`: verified sender address in Brevo, for example `no-reply@zohostar.com`.
- `ALLOW_INITIAL_ADMIN_SIGNUP`: set to `true` only while creating the first administrator.

The initial administrator setup is available only when this flag is enabled and no administrator exists. It verifies the email, then asks for a password. After creation, the database closes initial setup automatically; set the environment flag back to `false` as well. Administrators can invite other administrators from `/admin/dashboard`. Invitation links expire after 24 hours. Admin sign-in requires a password and a six-digit email code.

## Content to confirm before launch

The contact email shown in the public site is temporary. Replace it with a monitored business address, and add confirmed phone, address and social details if needed. Review the draft privacy and terms pages against the actual business and applicable legal requirements before publishing.

Zoho is a third-party product brand. The site describes Zohostar as an independent business and does not claim Zoho partnership, certification or endorsement.
