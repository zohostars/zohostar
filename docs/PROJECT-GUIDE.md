# Zohostar Website Guide

This guide explains the public website, administrator workflows, and how to
develop and operate the application. It describes the behavior implemented in
the repository; it is not a substitute for reviewing the privacy, terms, or
security requirements for a production business.

## What the site does

Zohostar is a server-rendered business website for Zoho setup and workflow
services. Visitors can read the service, project-example, and about pages and
send an enquiry. The project examples are illustrative, not customer case
studies.

There are no public customer accounts. Administrator accounts are separate,
restricted to the `admin` role, and are not linked from the public navigation.
Administrators can open the sign-in page directly at `/login`.

## For website visitors

1. Browse `/`, `/services`, `/projects`, or `/about`.
2. Open `/contact` and submit a name, email, topic, and message.
3. The server trims and validates the submitted values, then saves a valid
   enquiry in MongoDB. The form accepts messages up to 5,000 characters.
4. The page displays a success or error notice. New enquiries appear in the
   administrator dashboard and contact list.

Submitting the form does not currently email the business. An administrator
must review the message in the dashboard and reply using the visitor's email
address. The contact email displayed on the site is marked temporary and must
be replaced before launch.

### Public pages

| URL | Purpose |
| --- | --- |
| `/` | Homepage and overview |
| `/about` | About the business |
| `/services` | Zoho services and workflows |
| `/projects` | Illustrative project concepts |
| `/contact` | Enquiry form |
| `/privacy` | Privacy information (review before launch) |
| `/terms` | Terms of use (review before launch) |
| `/sitemap.xml` | Sitemap generated using `DOMAIN` |

## For administrators

### First administrator setup

Initial setup is intended to happen once, after MongoDB and Brevo are
configured:

1. Set `ALLOW_INITIAL_ADMIN_SIGNUP=true` in the server environment.
2. Open `/signup` directly and submit the administrator email address.
3. Enter the six-digit email verification code. It expires after 10 minutes;
   resend requests are limited to one per minute, and five incorrect attempts
   close the setup flow.
4. Create a password of at least 12 characters. Email verification must have
   happened within the previous 30 minutes.
5. The first administrator is created and the setup-complete flag is stored in
   MongoDB. The setup route closes once an administrator exists or setup is
   marked complete.
6. Set `ALLOW_INITIAL_ADMIN_SIGNUP=false` after setup. Keep it disabled during
   normal operation.

The setup uses a database lock so two simultaneous first-admin requests cannot
both claim initial setup.

### Sign in and sign out

1. Open `/login` directly; there is intentionally no public navbar link.
2. Submit the administrator email and password.
3. If the account is active and verified, a six-digit one-time code is emailed.
4. Enter the code at `/login/verify` to complete sign-in and open
   `/admin/dashboard`. Codes expire after 10 minutes, are single-use, and have
   a five-attempt limit. Resending is limited to once per minute.
5. Use **Sign out** in the administrator navigation to end the session.

An authenticated administrator sees links to the dashboard and sign-out in the
navigation. Other visitors do not see administrator links.

### Dashboard and enquiry management

- `/admin/dashboard` shows up to ten latest enquiries and the administrator
  list.
- `/admin/contacts` shows all enquiries, newest first. The **All**, **New**,
  and **Read** filters narrow the list.
- Use **Mark as read/new** to toggle an enquiry's status.
- Use **Delete** to permanently remove an enquiry.
- Use the visitor's email address to reply outside the website.

All `/admin` dashboard and contact-management actions require an authenticated,
active, verified administrator. The invite acceptance URL is the exception: it
uses a one-time invitation token instead.

### Invite another administrator

1. On `/admin/dashboard`, enter a colleague's email and send an invitation.
2. The invitee receives an email containing a one-time setup link.
3. The link expires after 24 hours. The invitee follows it and sets a password
   of at least 12 characters.
4. After password setup, the account becomes active and verified. The invitee
   then signs in through `/login` and completes email-code verification.

## For developers

### Stack

| Area | Technology |
| --- | --- |
| Server | Node.js and Express 5 |
| Templates | EJS with `ejs-mate` layouts |
| Database and models | MongoDB with Mongoose |
| Administrator authentication | Passport Local and `passport-local-mongoose` |
| Sessions | `express-session` stored in MongoDB using `connect-mongo` |
| Email | Brevo transactional email API (`@getbrevo/brevo`) for administrator verification, OTPs, and invitations |
| Styling | Tailwind CSS CLI plus handwritten CSS in `public/css/tailwind.css`; compiled output is `public/css/output.css` |
| Browser behavior | Small vanilla JavaScript files in `public/js/` |
| Security and request handling | Helmet, CSRF-token middleware, method-override, and Express body parsers |

The pages are rendered on the server. There is no client-side SPA framework or
frontend bundler. EJS views under `views/` are rendered through the shared
`views/layouts/boilerplate.ejs` layout, which includes the navigation, flash
messages, footer, stylesheet, theme initialization, and browser script.

### Request and application flow

1. `app.js` loads environment variables outside production, connects to
   MongoDB, configures Express and middleware, and starts the HTTP listener
   (default port `3000`, overridable with `PORT`).
2. Helmet, JSON/form parsers, method override, static assets, Mongo-backed
   sessions, CSRF token creation, flash messages, Passport, and shared view
   locals are configured.
3. Routers dispatch requests to page, contact, authentication, sitemap, or
   administrator handlers.
4. Controllers validate inputs, read/write Mongoose models, and render EJS
   pages or redirect with flash messages.
5. Unmatched routes return the shared 404 page; errors flow to the final error
   handler.

### Main code areas

| Path | Responsibility |
| --- | --- |
| `app.js` | Express setup, MongoDB connection, middleware, Passport, routers, and error handling |
| `routes/` | Public, authentication, administrator, and sitemap URL definitions |
| `controllers/` | Page rendering, enquiry submission, administrator authentication, and dashboard actions |
| `middleware.js` | CSRF token handling and administrator access checks |
| `models/` | Mongoose schemas for administrators, contact enquiries, and setup state |
| `views/` | EJS page templates and shared layout partials |
| `public/css/tailwind.css` | Handwritten stylesheet and theme variables |
| `public/css/output.css` | Generated stylesheet served by the site |
| `public/js/theme-init.js` | Applies the saved theme before page rendering |
| `public/js/script.js` | Theme toggle, mobile navigation, scroll behavior, and page animations |
| `utils/adminEmail.js` | Brevo email helpers for administrator workflows |
| `utils/seoMeta.json` | Per-route page metadata |

### Data stored

- **Administrator (`User`)**: name, email, role, active/verified state, and
  authentication/temporary verification fields. The schema only permits the
  `admin` role. Password hashing and local authentication are provided by
  `passport-local-mongoose`.
- **Contact (`Contact`)**: name, email, selected topic, message, received date,
  and read/unread state.
- **Site setting (`SiteSetting`)**: initial administrator setup completion and
  a short-lived lock used to make first-admin setup exclusive.
- **Session**: stored in the `zohostar_sessions` MongoDB collection. The session
  cookie is HTTP-only, `SameSite=Lax`, lasts seven days, and is marked secure
  when `NODE_ENV=production`.

### Configure and run locally

1. Create a local `.env` file and set the variables below. Do not commit this
   file or share its secrets.
2. Install dependencies with `npm install`.
3. Build the CSS with `npm run build:css`.
4. Start with `npm run dev` while developing, or `npm start` for a normal
   start.

| Variable | Required | Purpose |
| --- | --- | --- |
| `ATLASDB_URL` | Yes | MongoDB connection string |
| `SECRET` | Yes | Long, random secret for session signing and derived session-store encryption |
| `DOMAIN` | Recommended | Public origin used for sitemap URLs and administrator invitation links |
| `BREVO_API_KEY` | Required for administrator email | Brevo API key |
| `EMAIL_FROM` | Recommended | Verified sender address for Brevo; defaults to `no-reply@zohostar.com` |
| `PORT` | No | HTTP port; defaults to `3000` |
| `NODE_ENV` | No | Set to `production` in production; controls dotenv loading, proxy trust, and secure cookies |
| `ALLOW_INITIAL_ADMIN_SIGNUP` | No | Set temporarily to `true` only for first administrator setup |

The application also accepts the legacy `ATLUSDB_URL` spelling as a database
URL fallback, but new deployments should use `ATLASDB_URL`.

Useful package scripts:

```text
npm run build:css   Compile Tailwind and handwritten CSS
npm run tw          Watch and rebuild the CSS during styling work
npm run dev         Run the Express server with nodemon
npm start           Run the Express server
```

### Styling, themes, and motion

Edit handwritten styles in `public/css/tailwind.css`, then run
`npm run build:css` so the served `public/css/output.css` is current. The color
variables provide a white/navy/blue light theme and a deep-navy blue dark theme.
The theme toggle stores the preference in browser local storage; when there is
no saved preference, the browser's color-scheme preference is used.

The homepage heading cycles through a few phrases, the business-tools
illustration has subtle movement, and content reveals as it enters the
viewport. Animations respect `prefers-reduced-motion`.

### Security and operational notes

- Keep `SECRET`, `ATLASDB_URL`, and `BREVO_API_KEY` in deployment secrets or a
  local untracked `.env`, never in source control.
- Use HTTPS in production and set `NODE_ENV=production`; production cookies
  are secure and Express trusts one proxy hop.
- Auth and administrator routes verify the session CSRF token on
  state-changing requests.
- Initial administrator setup must remain disabled after the first account is
  created. Administrator email delivery depends on a valid Brevo key and
  verified sender.
- `DOMAIN` should be the correct public origin before sending invitations or
  publishing the sitemap.
- Replace the temporary contact email and review the draft privacy and terms
  pages before launch. The site currently does not send contact-submission
  notifications.
- No automated test or lint scripts are currently defined in `package.json`.

## Complete flow overview

```text
Visitor -> public pages -> contact form -> server-side validation -> MongoDB
                                                               |
Administrator <- /login <- password -> emailed OTP -> dashboard
                                                   -> review enquiry
                                                   -> reply outside website
                                                   -> mark read/unread or delete
                                                   -> invite administrator
Invitee -> email link (24-hour expiry) -> set password -> /login + emailed OTP
```
