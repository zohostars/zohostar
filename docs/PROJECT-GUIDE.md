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

1. Browse `/`, `/services`, `/work`, or `/about` (`/projects` redirects to `/work`).
2. Open `/contact` and submit a name, email, **mobile number (required)**, optional
   company, one or more topics, and a message.
3. The server trims and validates the submitted values, then saves a valid
   enquiry in MongoDB. The form accepts messages up to 5,000 characters.
4. The page displays a success or error notice. New enquiries appear in the
   administrator dashboard and contact list. Received times are displayed in
   India Standard Time (IST), independently of the server's configured timezone.

The enquiry is saved in MongoDB. The app also attempts to email a notification
to the configured contact recipient; if that notification fails, the saved
message remains available in the administrator dashboard. Administrators can
open a message in a responsive dialog, which marks unread messages as read.
They can separately mark messages read/unread, delete them, and reply from the
admin panel through Brevo. The notification recipient is selected in this
order: saved administrator dashboard setting, `CONTACT_NOTIFICATION_EMAIL`,
then the first active, verified administrator.

### Public pages

| URL | Purpose |
| --- | --- |
| `/` | Homepage and overview |
| `/about` | About the business |
| `/services` | Zoho services and workflows |
| `/work` | Clients, case studies and illustrative project ideas |
| `/contact` | Enquiry form |
| `/privacy` | Privacy information (review before launch) |
| `/terms` | Terms of use (review before launch) |
| `/sitemap.xml` | Sitemap generated using `DOMAIN` |
| `/robots.txt` | Crawler rules and the configured sitemap URL |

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
  list, with links to enquiry management and website settings.
- `/admin/contacts` shows all enquiries, newest first. The **All**, **New**,
  and **Read** filters narrow the list.
- **View enquiry** opens a scrollable message dialog and automatically marks
  an unread enquiry as read. Separate read/new and delete actions are also
  available; the dialog includes a reply form.
- Replies are sent to the visitor through Brevo using the configured sender.
- `/admin/settings` edits the logo, navbar, footer columns, social links,
  homepage, about page, services page, and partner logos. Content is stored in
  MongoDB and defaults to the current site copy so an unconfigured site is not
  blank.
- Image upload controls use Cloudinary; the homepage partner strip appears
  only for saved partner entries with both a name and a logo. Images stay in
  Cloudinary; public templates add delivery-time auto-format, quality, and
  size transformations without changing the saved original URL.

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
| Email | Brevo transactional email API (`@getbrevo/brevo`) for administrator, contact-notification, and reply emails |
| Image uploads | Cloudinary (`cloudinary`) for administrator-managed website images |
| Styling | Tailwind CSS CLI plus handwritten CSS in `public/css/tailwind.css`; compiled output is `public/css/output.css` |
| Browser behavior | Small vanilla JavaScript files in `public/js/` |
| Security and request handling | Helmet, CSRF-token middleware, method-override, and Express body parsers |

The pages are rendered on the server. There is no client-side SPA framework or
frontend bundler. EJS views under `views/` are rendered through the shared
`views/layouts/boilerplate.ejs` layout, which includes the navigation, flash
messages, footer, stylesheet, theme initialization, and browser script.

#### Website content and image flow

1. The public page controller renders an EJS template using the current
   `SiteSetting.websiteContent` document. If no CMS values have been saved,
   `utils/siteContent.js` supplies prefilled defaults matching the existing
   site content.
2. An administrator edits sections in `/admin/settings`. The browser submits
   the section to `/admin/settings/:section`; the server validates it, saves
   only that section in MongoDB, and invalidates the short-lived content cache.
3. Image controls post files to `/admin/settings/upload`. The authenticated
   server uploads to Cloudinary and returns the secure URL; the settings form
   saves that original URL with the rest of the section.
4. Public EJS templates pass Cloudinary image URLs through
   `utils/optimizeImageUrl.js`. It adds `f_auto`, `q_auto`, and bounded
   dimensions at render time. Partner/brand marks use `c_fit` to preserve the
   entire logo; content images use `c_limit`. Non-Cloudinary URLs are unchanged.
   Partner, project, and about images are lazy-loaded and decoded asynchronously.

If Cloudinary is not configured, existing static/default images still work,
but the administrator upload control returns a clear configuration error.
Adding a new uploadable content section requires updating the CMS defaults and
validation in `utils/siteContent.js`, the administrator form, and the matching
public template.

#### Contact and administrator endpoints

| Method and path | Access | Purpose |
| --- | --- | --- |
| `POST /contact` | Public, rate-limited, CSRF protected | Validate and save an enquiry; attempt notification email |
| `GET /admin/contacts` | Administrator | Filter and list enquiries |
| `GET /admin/contacts/:id/details` | Administrator | Load one enquiry for the dialog |
| `PATCH /admin/contacts/:id/toggle-seen` | Administrator | Mark read or unread; JSON response is supported |
| `POST /admin/contacts/:id/reply` | Administrator | Send a reply through Brevo |
| `DELETE /admin/contacts/:id` | Administrator | Delete an enquiry |
| `POST /admin/settings/upload` | Administrator | Upload an image to Cloudinary |
| `POST /admin/settings/:section` | Administrator | Validate and save an editable content section |
| `POST /admin/settings/contact-email` | Administrator | Set the contact notification recipient |
| `POST /admin/admins` | Administrator | Invite another administrator |

State-changing requests are CSRF protected. Admin endpoints require an
authenticated, active, verified administrator; public visitors cannot access
the CMS or contact-management APIs.

#### Sitemap, robots, and page SEO

- `/sitemap.xml` is generated from the public page list in
  `routes/sitemap.js`, using the `DOMAIN` origin. It contains the public
  homepage, about, services, projects, contact, privacy, and terms pages; it
  excludes admin/auth routes.
- `/robots.txt` is generated dynamically from the same configured `DOMAIN`.
  It permits normal crawling, disallows `/admin`, `/login`, and `/signup`, and
  points crawlers to the matching sitemap.
- Page titles and descriptions live in `utils/seoMeta.json`. When adding a
  public page, add its route, metadata, and sitemap entry. The shared layout
  outputs the description, Open Graph tags, absolute social image URL, and a
  canonical URL for indexed pages. Private, unknown, and auth/admin paths get
  `noindex, nofollow`.
- Before launch, configure the exact HTTPS `DOMAIN`, check
  `https://your-domain/sitemap.xml` and `/robots.txt`, and submit the sitemap
  URL in Google Search Console or the search engine webmaster console. Ensure
  the site is publicly reachable and the chosen domain matches canonical URLs.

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
| `utils/adminEmail.js` | Brevo email helpers for administrator and contact workflows |
| `utils/siteContent.js` | Prefilled website content defaults, validation, and cache |
| `utils/optimizeImageUrl.js` | Cloudinary URL delivery transformations for public images |
| `utils/seoMeta.json` | Per-route page metadata |

### Data stored

- **Administrator (`User`)**: name, email, role, active/verified state, and
  authentication/temporary verification fields. The schema only permits the
  `admin` role. Password hashing and local authentication are provided by
  `passport-local-mongoose`.
- **Contact (`Contact`)**: name, email, selected topic, message, received date,
  and read/unread state.
- **Site setting (`SiteSetting`)**: initial administrator setup state, contact
  notification recipient, and editable website content.
- **Session**: stored in the `zohostar_sessions` MongoDB collection. The session
  cookie is HTTP-only, `SameSite=Lax`, lasts seven days, and is marked secure
  when `NODE_ENV=production`.

### Configure and run locally

1. Create a local `.env` file and set the variables below. Do not commit this
   file or share its secrets. Set `NODE_ENV=development` for local HTTP
   testing; `production` enables secure-only session cookies.
2. Install dependencies with `npm install`.
3. Build the CSS with `npm run build:css`.
4. Start with `npm run dev` while developing, or `npm start` for a normal
   start.

| Variable | Required | Purpose |
| --- | --- | --- |
| `ATLASDB_URL` | Yes | MongoDB connection string |
| `SECRET` | Yes | Long, random secret for session signing and derived session-store encryption |
| `DOMAIN` | Recommended | Public origin used for sitemap/robots URLs, canonical/social URLs, and administrator invitation links; set to `http://localhost:3000` locally and your HTTPS origin in production |
| `BREVO_API_KEY` | Required for administrator email | Brevo API key |
| `EMAIL_FROM` | Recommended | Verified sender address for Brevo; defaults to `no-reply@zohostar.com` |
| `CONTACT_NOTIFICATION_EMAIL` | No | Optional new-enquiry email recipient; can also be set in the administrator dashboard |
| `PORT` | No | HTTP port; defaults to `3000` |
| `NODE_ENV` | No | Use `development` locally; set to `production` behind HTTPS in production. Controls dotenv loading, proxy trust, and secure cookies |
| `ALLOW_INITIAL_ADMIN_SIGNUP` | No | Set temporarily to `true` only for first administrator setup |
| `CLOUD_NAME`, `CLOUD_API_KEY`, `CLOUD_API_SECRET` | Optional | Cloudinary credentials for admin image uploads |

The application also accepts the legacy `ATLUSDB_URL` spelling as a database
URL fallback, but new deployments should use `ATLASDB_URL`.

#### Creating provider credentials

Keep all credentials in the untracked local `.env` file or the deployment
platform's secret manager. Never put API secrets in browser JavaScript, EJS,
Git, screenshots, or support messages.

1. **MongoDB Atlas**: create a MongoDB project and cluster, create a database
   user, and allow the development machine or production server's IP under
   Network Access. Copy the driver's connection string and set its database
   name; save the final value as `ATLASDB_URL`. Restrict network access and
   database privileges to what the application needs.
2. **Session secret**: generate a long random value locally, for example with
   `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`,
   then set the output as `SECRET`. Do not reuse it across unrelated apps.
3. **Brevo email**: in Brevo, create an API key from the API keys settings.
   Verify the sender address or domain in the sender settings, then set the
   key as `BREVO_API_KEY` and the verified sender as `EMAIL_FROM`. The same
   integration sends initial-admin verification codes, administrator login
   codes, invitations, contact notifications, and replies. See
   [Brevo API documentation](https://developers.brevo.com/docs/getting-started).
4. **Cloudinary image uploads (optional)**: create a Cloudinary account and
   copy the Cloud name, API Key, and API Secret from the account dashboard.
   Set them as `CLOUD_NAME`, `CLOUD_API_KEY`, and `CLOUD_API_SECRET`. All three
   are needed for uploads; uploads are handled by the authenticated server
   route and accept JPEG, PNG, WebP, or GIF files up to 5 MB. See
   [Cloudinary documentation](https://cloudinary.com/documentation).
5. **Application origin**: set `DOMAIN` to the canonical origin without a
   trailing slash, such as `https://www.example.com`. Locally, use
   `http://localhost:3000` so generated links and SEO URLs point to the local
   server.

After changing environment variables, restart the application. In production,
set secrets through the host's secret/configuration settings and do not upload
the local `.env` file.

#### Local first-admin and contact test

1. Start MongoDB (local or Atlas) and configure `ATLASDB_URL`, `SECRET`,
   `BREVO_API_KEY`, and a Brevo-verified `EMAIL_FROM`. Set
   `NODE_ENV=development`, `DOMAIN=http://localhost:3000`, and temporarily
   `ALLOW_INITIAL_ADMIN_SIGNUP=true`.
2. Run `npm install`, `npm run build:css`, and `npm run dev`, then open
   `http://localhost:3000/signup`.
3. Enter an email inbox you can access, verify the emailed six-digit code,
   and create a password of at least 12 characters. Set
   `ALLOW_INITIAL_ADMIN_SIGNUP=false` after the first administrator is made.
4. Sign in at `/login` with the password and email code. Open
   `/admin/dashboard` to select the notification recipient and
   `/admin/settings` to edit the site.
5. Open `/contact` in a separate browser session and submit a test enquiry.
   Confirm it appears in `/admin/contacts`; open it to test automatic
   read-marking, separate read/unread controls, and reply. If email delivery
   fails, check the server log and the Brevo sender/key configuration. A valid
   enquiry is saved before the notification attempt, so delivery trouble does
   not erase it.

For local HTTP testing, keep `NODE_ENV=development`; production cookies are
secure-only and require HTTPS.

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

The homepage heading cycles through configured phrases, the business-tools
illustration and partner strip move automatically, and content reveals as it
enters the viewport. The services overview supports horizontal scrolling on
desktop and mobile. Animations respect `prefers-reduced-motion`.

### Security and operational notes

- Keep `SECRET`, `ATLASDB_URL`, `BREVO_API_KEY`, and Cloudinary credentials in deployment secrets or a
  local untracked `.env`, never in source control.
- Use HTTPS in production and set `NODE_ENV=production`; production cookies
  are secure and Express trusts one proxy hop.
- Auth and administrator routes verify the session CSRF token on
  state-changing requests.
- Initial administrator setup must remain disabled after the first account is
  created. Administrator email delivery depends on a valid Brevo key and
  verified sender.
- `DOMAIN` should be the correct public origin before sending invitations or
  publishing the sitemap or canonical links.
- Configure a monitored contact notification address and review the privacy
  and terms pages before launch. Contact notifications and replies require a valid Brevo
  key and verified sender; image uploads require all three Cloudinary values.
- No automated test or lint scripts are currently defined in `package.json`.

## Complete flow overview

```text
Visitor -> public pages -> contact form -> server-side validation -> MongoDB
                                                               |
Administrator <- /login <- password -> emailed OTP -> dashboard
                                                   -> view/reply in admin dialog
                                                   -> mark read/unread or delete
                                                   -> invite administrator
Administrator -> /admin/settings -> edit website content -> MongoDB
                              -> upload images -> Cloudinary
Invitee -> email link (24-hour expiry) -> set password -> /login + emailed OTP
```

## December 2026 redesign notes

- Public pages use `views/layouts/site.ejs`, `views/site/*.ejs`, `public/css/site.css`
  and `public/js/site.js`. Fonts are self-hosted in `public/fonts` (SIL OFL).
  Admin and sign-in pages keep `views/layouts/boilerplate.ejs` and the Tailwind
  build in `public/css/output.css`.
- The theme (dark by default) is stored in the browser under `zs-theme`.
- All public text lives in `utils/siteContentDefaults.js` and is edited from
  `/admin/settings`. That form is generated from the defaults, so adding a field
  there makes it editable automatically. Lists support add, remove and reorder.
- Content saved before the redesign (sections `home`, `about`, `services`,
  `navigation`, `footer`, `partners`) is left untouched in the database so the
  previous version can be restored. Social links from the old footer are reused
  until the new footer section is saved.
- Enquiries now store `phone` (required by the form), `company` and `topics`.
  Older enquiries without a phone keep working.
- `/admin/backup`: download a JSON backup (website content, enquiry email
  setting and enquiries — never admin accounts), undo any of the last 40 settings
  saves, or restore a backup file (content is replaced; enquiries are only added
  when missing).
- Rolling back the code: deploy the `backup-before-redesign` git tag (or the
  backup zip). The old content is still in the database, so the old site comes
  back as it was.
