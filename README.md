# GetMates

GetMates is a Next.js application using TypeScript, Supabase Auth, Supabase PostgreSQL, and Supabase Storage.

## Local development

Prerequisites: Node.js/npm, the Supabase CLI, and Docker.

1. Install the project dependencies with `npm install`.
2. Copy `.env.example` to `.env.local` and set the Supabase project URL and publishable key.
3. Start the local Supabase services with `npm run db:start`.
4. Apply migrations and reset the local database with `npm run db:reset`.
5. Start Next.js with `npm run dev`.

Use the local email inbox URL shown by `supabase status` to open email verification and password-reset links during development.

## Supabase Auth and email

Enable email/password sign-in and email confirmations for the hosted Supabase project. Add the deployed `/auth/callback` URL to the project's Auth redirect allowlist.

For production email delivery, configure custom SMTP in the Supabase dashboard using a verified Resend sender:

- Host: `smtp.resend.com`
- Port: `465`
- Username: `resend`
- Password: the Resend API key
- Sender: a verified address on your Resend domain

Keep the Resend API key in Supabase's SMTP configuration, not in browser-exposed environment variables. Supabase Auth sends verification and password-reset emails through this SMTP configuration.

## Database and storage

Supabase migrations live in `supabase/migrations`. The migrations create the application schema, enable RLS, and configure the public profile-photo bucket with per-user upload policies.

The Supabase publishable key is intended for browser use and is protected by RLS. Do not expose a Supabase secret/service-role key to client code.

## Product experience

The authenticated workspace includes activity and group discovery and creation, participant
join/leave, host invitations, notifications, member profiles, and profile settings. Group creation
uses an authenticated database function to atomically create the group and its creator membership.
Groups become active when they have four active members. Activity and profile forms use React Hook
Form with Zod validation; row-level security remains the final authorization layer.

English is the default interface language, with an initial Hindi translation for the shared
navigation and activity actions. Members can change the language in the workspace header or
settings. A web app manifest and browser-supported install prompt are available from Settings.
Charts are intentionally omitted until the product has meaningful analytics to visualize.

## Useful commands

- `npm run db:start` — start local Supabase services.
- `npm run db:reset` — reset the local database and apply migrations.
- `npm run db:test` — run database pgTAP tests.
- `npm run typecheck` — run TypeScript checks.
- `npm run lint` — run ESLint.
- `npm run build` — create a production build.

## Cloudflare Workers preview

The project uses the OpenNext Cloudflare adapter. Run `npm run preview` to build the Worker
bundle and test it locally in the Workers runtime. The Cloudflare build disables Next.js Cache
Components/Partial Prerendering because the current adapter reports incomplete runtime support for
those features; the standard Next.js development and production builds keep them enabled.

## Cloudflare environments

- Production: `https://getmates.xyz` is routed to the Worker through the existing proxied apex
  DNS record (also available at the Worker `workers.dev` URL).
- Development: `https://dev.getmates.xyz`, using the development Supabase project in `.env.local`.
- Run `npm run deploy` for production and `npm run deploy:dev` for development. The development
  Worker build selects `NEXTJS_ENV=development` and explicitly loads `.env.local`; keep that file
  pointed at the GoMates project and `.env.production.local` pointed at the getMates project.
- Local Next.js development remains available at `http://localhost:3000`.

## Automated production deployment

Every push to the `production` branch runs `.github/workflows/deploy-production.yml`. It installs
dependencies, runs lint/type checks and unit tests, starts local Supabase and runs the database
tests, applies pending migrations to the linked production Supabase project, then runs the existing
OpenNext/Cloudflare `npm run deploy` command.

Before enabling the workflow:

1. Create a GitHub Environment named `production` in **Settings → Environments**.
2. Add these Environment variables:
   - `SUPABASE_PROJECT_REF` — the production Supabase project's reference ID.
   - `CLOUDFLARE_ACCOUNT_ID` — the Cloudflare account ID for the production Worker.
   - `NEXT_PUBLIC_SUPABASE_URL` — copy from `.env.production.local`.
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` — copy from `.env.production.local`.
3. Add these Environment secrets:
   - `SUPABASE_ACCESS_TOKEN` — a Supabase personal access token.
   - `SUPABASE_DB_PASSWORD` — the production database password.
   - `CLOUDFLARE_API_TOKEN` — a Cloudflare token scoped to deploy this account's Worker.
4. Confirm the production database's migration history matches the migrations already applied
   there. The first `supabase db push` can otherwise attempt to apply older migrations too.
5. Commit the workflow to GitHub and push to `production`. Follow the run in the repository's
   **Actions** tab; a failed test or migration prevents the Worker deploy.

The ignored root `steps.sh` is for manual local runs only; it is intentionally not committed and
is not called by GitHub Actions. The tracked workflow contains the equivalent deployment commands.
The Bash script expects the variables/secrets above in the shell environment and a running Docker
daemon for local Supabase tests. On Windows, run it from Git Bash or WSL.

