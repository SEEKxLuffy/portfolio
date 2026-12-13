# Setup and release

## Local development

Use Node 24. Run `npm ci` from the repository root and `npm --prefix backend ci`. Copy the two `.env.example` files to their corresponding local `.env` files if needed. Existing local environment files may point at production. Check the database and storage targets before starting the backend, and use an isolated database for edits and tests.

Local frontend setup defaults to `http://localhost:3000` for the API. Production defaults to the existing Render URL. Set `VITE_API_URL` only if the default is unsuitable. The dev server's normal origin is `http://localhost:5173`. If the port changes, add the exact new origin to `CORS_ORIGINS`.

### Configuration

| Variable | Where | Meaning |
| --- | --- | --- |
| `VITE_API_URL` | Frontend | Public API base URL. This value is visible in the built JavaScript. |
| `VITE_SITE_URL` | Frontend | Canonical public origin. Used for metadata and robots.txt. |
| VITE_DEPLOYMENT_ENV | Frontend | Use staging for a dedicated staging project. Vercel Preview is treated as staging automatically. |
| PORTFOLIO_ENV | Backend | Explicitly use staging or production on Render. |
| STAGING_SUPABASE_REF, PRODUCTION_SUPABASE_REF | Backend | Required in staging. Use distinct Supabase project references. |
| `DATABASE_URL` | Backend | PostgreSQL connection string for the intended environment. Use a role permitted to manage the existing tables with RLS enabled. |
| `DB_SSL_CA` | Backend | Trusted PostgreSQL CA PEM. Newlines can be stored as literal `\n`. Use the CA for the chosen Supabase endpoint. |
| `DB_SSL_MODE` | Backend | Certificate and hostname verification by default. Use `disable` only for an isolated loopback PostgreSQL development database that lacks TLS. |
| `SUPABASE_URL` | Backend | Supabase project origin. |
| `SUPABASE_SERVICE_ROLE_KEY` | Backend | Server-only Storage credential. |
| `SUPABASE_STORAGE_BUCKET` | Backend | Existing public profile image bucket, default `portfolio-images`. |
| `SUPABASE_PRIVATE_BUCKET` | Backend | Private media and résumé bucket, default `portfolio-media`. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Backend | Single admin identity and a unique generated password of 12 to 256 characters. |
| `CORS_ORIGINS` | Backend | Comma-separated exact trusted frontend origins. Include approved previews explicitly. |
| `PUBLIC_SITE_URL` | Backend | The same canonical site origin used by `VITE_SITE_URL`. Used in the published-only sitemap. |
| `TRUST_PROXY_HOPS` | Backend | Number of verified trusted proxy hops. Defaults to 0. Verify the Render ingress path before choosing a nonzero value. |
| `CONTACT_WEBHOOK_URL`, `CONTACT_WEBHOOK_TOKEN` | Backend | Optional HTTPS notification endpoint and bearer credential. The event contains a message ID only. Email delivery depends on the receiving integration. |

Apply migrations to your isolated development database, then run `npm start` from `backend` and `npm run dev` from the root. Private media and PDF upload require the storage configuration. The HTML résumé works independently of PDF upload.

## Database migrations

The V2 SQL files upgrade a database which already has the seven legacy portfolio tables. Use the synthetic [fixture schema](backend/tests/schema.fixture.sql) for isolated smoke testing only. For a fresh real installation, create the seven legacy tables using verified schema-only DDL from your Supabase project before applying V2. The fixture creates synthetic records and throwaway roles and is for tests.

1. Obtain the current schema and policy inventory from the intended environment. Compare it with the seven legacy tables and the migrations. Locate existing rows with equivalent Palmora or VisionIT titles, and review any existing client roles before changing grants.
2. Review [001_portfolio_cms.sql](backend/migrations/001_portfolio_cms.sql). It adds columns and tables, backfills unique slugs, and enables row-level security. It revokes direct portfolio table grants from `PUBLIC` and the Supabase `anon` and `authenticated` roles where present. Confirm the Express role retains its required grants and RLS access. Check any existing services that rely on direct PostgREST table access.
3. Run the [read-only import preview](backend/migrations/preview_project_import.sql). Import 002 refuses duplicates, prefix-only matches, and slug conflicts unless an applicable explicit resolution is chosen. Follow the [database guide](DATABASE_MIGRATION_GUIDE.md) for same-session overrides and repeatability.
4. Apply the two files in numerical order against an isolated database. Both are transactional. Compare row counts, the two imported slugs, publication status, and indirect asset references. Stage and approve production application separately.

For a PostgreSQL instance you have explicitly identified as isolated, use an appropriately configured connection profile and run `psql -X -v ON_ERROR_STOP=1 -f backend/migrations/001_portfolio_cms.sql`, followed by the corresponding command for `002_featured_case_studies.sql`. Avoid putting passwords or connection strings on the command line.

## Tests and browser fixtures

```powershell
npm run build
npm --prefix backend run typecheck
npm --prefix backend test
```

The backend test command runs the pinned PGlite migration suite on in-memory PostgreSQL and fails on skipped tests. Playwright Core and axe-core are also pinned in the backend lockfile.

```powershell
$env:PORTFOLIO_CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe"
$env:PORTFOLIO_QA_OUTPUT = "$PWD/.local-qa/portfolio-v2.1"
& ./backend/node_modules/.bin/tsx.cmd backend/tests/browser.mjs
& ./backend/node_modules/.bin/tsx.cmd backend/tests/staging-browser.mjs
```

Leave ports 5173 and 5187 free. The first test runs a loopback API against fixtures. The staging browser test intercepts its mock host before any network requests leave Chrome. Neither test reads backend deployment credentials. Validate actual provider configuration in an approved staging environment.

## Authentication and storage

Admin sessions have a random 256-bit bearer token. The server stores its digest in memory for up to eight hours and invalidates it on logout. Browser storage is tab-scoped. A backend restart expires all sessions. The current design assumes a single API instance and loses rate-limit counters on restart. A script running on the trusted frontend could still read its tab's token, so keep the frontend CSP and avoid untrusted scripts.

The existing public profile bucket continues to serve the public avatar. Create a separate private `portfolio-media` bucket. Limit both buckets to 5 MiB per upload and the intended MIME types. Keep browser upload, listing, deletion and private reads disabled unless a separately reviewed policy requires them. Use only the backend service role to upload or sign private assets. Anonymous public file requests are checked against published content and settings before the API generates a short-lived URL. Media archive retains bytes for recovery. Treat upload type/signature checks as basic validation and review PDFs before publishing.

## Manual release checklist

1. Rotate the admin password used in frontend history and the PostgreSQL password found in historical configuration. Update the server environment with fresh values. Revoke old credentials after consumers have moved to the replacement. Rotate any credential reused elsewhere or found in shared backups. Decide separately whether to rewrite Git history and coordinate any force-push with all clones. The local SQL backup is under `.local-backups` and ignored.
2. Back up production PostgreSQL and Storage privately. Verify the backup and capture current table grants, RLS settings, database row counts, hosting configuration, and deploy IDs for rollback.
3. Rehearse on staging using a production-like schema and sanitized data. Configure verified DB TLS, the storage buckets, and an exact staging CORS origin. Verify the actual forward-proxy chain before setting `TRUST_PROXY_HOPS`. Keep it at 0 if the chain is uncertain, which can cause shared throttling behind a proxy.
4. Review the live schema, roles and seed preview. After approval, suspend the legacy backend and independently retire its database access before either migration. Follow the [cutover checklist](DEPLOYMENT_CHECKLIST.md#6-apply-migrations-and-deploy).
5. Configure the V2 Render service and dedicated runtime role. Use /api/ready for the Render HTTP Health Check Path, /api/test for process liveness and /api/site for a content smoke test.
6. Configure Vercel per environment. The production sitemap follows the configured backend. Staging has no sitemap, emits noindex and blocks browser writes until the API identifies as ready staging.
7. Verify the homepage shows Palmora Resort and VisionIT Trade first, old public routes still resolve, public endpoints hide drafts, the sitemap contains published projects only, and admin routes carry noindex. Check admin sign-in, a staged content change, publish/unpublish, upload, signed file access, résumé replacement, contact submission, inbox read/archive, and logout. Use only approved fixture writes in staging. Configure and verify any optional notification destination before advertising email delivery.
8. For `tamangmanis.com.np`, add and verify the domain in Vercel and configure its requested DNS records. When the custom domain becomes canonical, update both site URL settings and add its exact HTTPS origin to Render CORS. Confirm HTTPS, canonical metadata, and redirect behavior.
9. If rollback is required, redeploy the previous **security-reviewed** frontend and backend together and restore their hosting settings using the saved deploy IDs. Retain additive columns and tables initially. If the older backend cannot respect drafts or private data, keep that backend offline until a forward fix is available. Restore a verified backup only with maintenance approval and a plan to retain writes made since backup.

### References

- Database TLS and certificates. [Supabase SSL enforcement](https://supabase.com/docs/guides/platform/ssl-enforcement) · [node-postgres TLS](https://node-postgres.com/features/ssl)
- Ingress configuration. [Express behind proxies](https://expressjs.com/guide/behind-proxies/) · [Render web services](https://render.com/docs/web-services)
- Frontend routing and the sitemap proxy. [Vercel rewrites](https://vercel.com/docs/routing/rewrites)
- File handling. [OWASP File Upload Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html)
