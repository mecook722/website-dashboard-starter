# Launch plan: <domain>

What has to happen to put this project live, in order. `/project-kickoff` copies this file to `docs/LAUNCH-PLAN.md` and fills in the placeholders; mark anything that doesn't apply as N/A rather than deleting it. **Don't touch DNS or the old site's domain settings until the owner says go, and don't cancel the old host until the new site is live and checked.** When something new comes up for launch, add it here.

## 1. Set up (no DNS changes)

- [ ] GitHub: private repo created and `main` pushed.
- [ ] Railway: project `<name>` with staging and production environments; a service per app, `Postgres`, and a bucket if there are uploads.
- [ ] Variables go into the **Doppler `stg` configs** (`<name>-common` for shared values, `<name>-<app>` for each app's own), never straight into Railway. New random secrets per environment (`BETTER_AUTH_SECRET`, `PAYLOAD_SECRET`), never dev's. `NEXT_PUBLIC_NOINDEX=1` and the staging site URL on staging. Values Railway creates (database URLs, bucket keys) are copied into Doppler once.
- [ ] Doppler → Integrations → Railway: wire each project to its Railway service as `bun run secrets:railway-plan` prints it (`stg` → staging, `prd` → production). Check the names arrive in Railway.
- [ ] Migrations run on each deploy (web's `preDeployCommand`). Seed staging once with the `stg` values, then change any seeded passwords after first login.
- [ ] Postgres backups: Railway → Postgres → Backups → daily schedule.

## 2. Before launch

- [ ] Owner reviews staging on desktop and phone.
- [ ] Resend: verify the sending domain (SPF, DKIM and DMARC records; new records, but still only with the owner's go-ahead). Send a test from staging's forms.
- [ ] PostHog: staging and production hosts in Authorized URLs; staging filtered as test traffic.
- [ ] Cloudflare Turnstile: production site key and secret in the Doppler `prd` configs; production domain in the widget's hostnames.
- [ ] Rebuild only: 301 redirect map from every old URL to its new one.
- [ ] Payments only: Stripe account activated; payment methods limited to what the app can fulfil safely (cards and wallets unless delayed methods are handled); live webhook endpoint added for the events the app handles; live secret key and webhook secret in the Doppler `prd` configs; receipts and checkout branding on.
- [ ] Login only: first admin account created on production; the login email arrives from the production sender.
- [ ] Run `/pre-launch-check` against staging and fix the blockers.

## 3. Launch day: production settings

In the Doppler `prd` configs (synced to Railway production):

1. Site URL set to `https://<domain>`.
2. `NEXT_PUBLIC_NOINDEX` absent.
3. Production PostHog key (and GA4 ID, if used).
4. Redeploy and check `/robots.txt` allows crawling and lists `https://<domain>/sitemap.xml`.

## 4. DNS cutover (only when the owner says go)

1. Railway → service → Settings → Networking → Custom domain: add the domain (and the apex or www, redirecting to the primary). Railway shows a CNAME target and a TXT verification record; both are needed.
2. In the domain's DNS: add the TXT record, then point the domain at Railway. In Cloudflare, use DNS only (grey cloud) until the certificate is issued.
3. Wait for the certificate, then check every page, the sitemap, social share images, the cookie banner, every form, login (if any) and one real payment with a refund (if any).
4. Remove the domain from the old host so it stops claiming it.
5. Rollback, if needed: point DNS back at the old host (keep it running until §5).

## 5. After launch

- [ ] Run `/launch-check` on the live domain.
- [ ] Google Search Console (domain property) and Bing Webmaster Tools: submit the sitemap.
- [ ] Watch PostHog for a week: events from real visitors, conversions recording, no burst of errors.
- [ ] Then cancel the old host.
