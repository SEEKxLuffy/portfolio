# Manish Tamang Portfolio CMS

A Vue 3 and TypeScript portfolio backed by an Express API, PostgreSQL, and Supabase Storage. The public site reads published content from the CMS. The admin manages projects and case studies, profile, career records, media, résumé, inbox, site settings, and SEO.

## Run locally

Use Node 24 and install the existing frontend and backend dependencies.

```powershell
npm ci
npm --prefix backend ci
npm run dev
```

Start the API in a second terminal after configuring an **isolated** PostgreSQL database and applying the versioned migrations. The standard ports are 5173 for the frontend and 3000 for the API.

```powershell
cd backend
npm start
```

See [SETUP.md](SETUP.md) for environment variables, database migrations, browser tests, and the manual deployment checklist. See [the implementation report](PORTFOLIO_V2_REPORT.md) for verification results and remaining release work.

## Verify

```powershell
npm run build
npm --prefix backend run typecheck
npm --prefix backend test
```

The required backend tests include in-memory PostgreSQL migrations. Browser regression and staging-isolation checks use pinned tools from the backend lockfile and a local Chrome installation. These tests use synthetic data and never read `backend/.env`. See the [V2.1 readiness report](RELEASE_READINESS.md).
