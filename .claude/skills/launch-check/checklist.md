# Website Launch Checklist

Run this on every website we build. Items marked **(+)** are suggested additions, not on the original list.
**When:** 🔨 during build · ✅ pre-launch QA · 🚀 launch day · 📈 after launch

---

## 1. Content & conversion 🔨
- [ ] A primary CTA above the fold on every key page (check at mobile width as well as desktop)
- [ ] Internal links throughout the site: no orphan pages, descriptive anchor text (not "click here")
- [ ] FAQ section or page, marked up with FAQPage structured data
- [ ] Thank-you / success page ready for form redirects and conversion tracking
- [ ] Styled 404 page that links back to home and to the main sections
- [ ] **(+)** No placeholder content left: no lorem ipsum, `href="#"` links, "TBC" or stock watermark images
- [ ] **(+)** Spelling and grammar proofread; brand names, phone numbers and addresses identical everywhere
- [ ] **(+)** `tel:` and `mailto:` links work on mobile
- [ ] All social links point to the right profiles and open correctly (hide any icon without a live profile)

## 2. Forms 🔨
- [ ] Inline validation with clear, specific error messages
- [ ] Error, loading and success states for every form, including server and network failure
- [ ] Fully keyboard-operable: logical tab order, visible focus, Enter submits, errors announced to screen readers
- [ ] Every field has a real `<label>` plus correct `type` and `autocomplete` attributes
- [ ] Cloudflare Turnstile on **every** form (contact, newsletter, quote, booking, any other), with the token verified server-side via Siteverify. A widget without server-side verification doesn't count. Production site key in use (not the test key), and the production domain added to the widget's hostnames in Cloudflare
- [ ] **(+)** Other spam protection: honeypot field, server-side validation, rate limiting
- [ ] **(+)** Double-submit prevented (button disabled while sending)
- [ ] ✅ Real test sent to the real inbox; check the spam folder
- [ ] **(+)** SPF, DKIM and DMARC set on the sending domain so form mail doesn't land in spam
- [ ] **(+)** Auto-reply / confirmation email to the user if appropriate

## 3. Accessibility 🔨 ✅
- [ ] Colour contrast meets WCAG AA (4.5:1 body text, 3:1 large text and UI elements)
- [ ] All meaningful images have alt text; decorative images use `alt=""`
- [ ] Lighthouse accessibility 100. Lighthouse only catches about a third of issues, so also:
- [ ] **(+)** Manual keyboard pass of the whole site: visible focus, no keyboard traps, working menus and modals
- [ ] **(+)** Skip-to-content link, one `<h1>` per page, logical heading order, `lang` attribute on `<html>`
- [ ] **(+)** Quick screen-reader pass (VoiceOver) on the homepage and the main form
- [ ] **(+)** `prefers-reduced-motion` respected for animations
- [ ] **(+)** Text still usable at 200% zoom; tap targets at least 44×44px
- [ ] Button text not selectable (`user-select: none` on buttons)

## 4. Images & media 🔨
- [ ] Compressed but still sharp: AVIF/WebP with fallback, served via `srcset` at 1x and 2x
- [ ] Explicit width and height (or `aspect-ratio`) on every image so there's no layout shift
- [ ] Lazy-load below the fold; never lazy-load the LCP / hero image (give it `fetchpriority="high"`)
- [ ] Copyright checked on every image: owned, licensed or royalty-free, with the licence recorded
- [ ] **(+)** Font licences checked for web use too
- [ ] Images: `pointer-events: none` and `draggable="false"` (exception: gallery, lightbox or zoomable images)

## 5. SEO & indexing 🔨 🚀
- [ ] Unique title (about 50–60 characters) and meta description (about 150–160) on every page
- [ ] Canonical tag on every page, self-referencing by default; correct on paginated or duplicate pages
- [ ] `sitemap.xml` generated (production URLs only) and referenced in robots.txt
- [ ] robots.txt checked: the staging `Disallow: /` didn't ship
- [ ] Noindex tags removed from production
- [ ] Rich results wherever the content qualifies, using structured data (JSON-LD): Organization or LocalBusiness, WebSite, BreadcrumbList, FAQPage, plus Product, Service, Article, Review or Event where relevant
- [ ] Every page passes Google's Rich Results Test and the Schema.org validator with no errors
- [ ] **(+)** For a rebuild: 301 redirect map from every old URL to its new equivalent (the biggest SEO risk on a rebuild)
- [ ] **(+)** Staging / preview URL password-protected or noindexed so it isn't indexed as duplicate content
- [ ] **(+)** `hreflang` set if the site is multilingual or multi-region
- [ ] 🚀 Search Console: **domain** property (not URL prefix) verified, sitemap submitted
- [ ] 🚀 Bing Webmaster Tools: import from Search Console and submit the sitemap
- [ ] **(+)** 🚀 IndexNow enabled (Bing, Yandex and others pick up changes instantly)
- [ ] **(+)** 🚀 Google Business Profile created or updated if the business is local

## 6. GEO / AI search visibility 🔨
- [ ] Decide on AI crawlers and set them deliberately in robots.txt (GPTBot, OAI-SearchBot, ClaudeBot, PerplexityBot, Google-Extended, Applebot-Extended)
- [ ] `llms.txt` at the root: a plain summary of the business, its services and key URLs
- [ ] Content written to be quotable: clear "what we do, for whom, where" statements, direct answers to the questions people ask, real facts and figures
- [ ] FAQ and structured data in place (section 5); AI answers draw heavily on them
- [ ] Key content in server-rendered HTML, not only injected by JavaScript (many AI crawlers don't run JS)
- [ ] Consistent name, address and phone (NAP) across the site and external profiles

## 7. Meta, social & icons 🔨
- [ ] At least one social share image (1200×630) as a default; ideally one per key page
- [ ] OG and Twitter/X card tags on every page; validate with the Facebook Sharing Debugger, LinkedIn Post Inspector and a test post
- [ ] Favicon for light and dark mode (SVG favicon with a `prefers-color-scheme` media query inside it, plus `.ico` fallback)
- [ ] apple-touch-icon (180×180)
- [ ] **(+)** `site.webmanifest` with 192 and 512 icons and `theme-color` meta

## 8. Analytics & tracking 🔨 🚀
- [ ] Analytics installed and firing on every page (check the real-time view from an incognito window)
- [ ] Key conversion events defined and tested: form submits, demo requests, outbound clicks, `tel:`/`mailto:` clicks
- [ ] Consent wired correctly: no non-essential tags fire before consent (check the Network tab)
- [ ] **(+)** Google Consent Mode v2 configured if using GA4 or Google Ads
- [ ] UTM convention agreed so campaign traffic doesn't land in Direct
- [ ] Ad pixels and call tracking verified with their own test tools, not just pasted in
- [ ] **(+)** Internal / own traffic filtered out

## 8a. PostHog marketing events 🔨 🚀
**Setup**
- [ ] PostHog installed on every page with the **production** project key (not the dev/test project) and the correct region host (EU or US)
- [ ] Reverse proxy set up (PostHog managed proxy or a subdomain like `e.domain.com`) so ad blockers don't drop events
- [ ] Pageviews and page-leaves captured; on single-page or client-routed sites, use `capture_pageview: 'history_change'` so route changes are counted
- [ ] Autocapture on, plus Web Vitals capture

**Consent & privacy**
- [ ] PostHog tied to the cookie banner: cookieless or memory-only until the visitor accepts, full tracking only after
- [ ] PostHog cookies (`ph_*_posthog`) listed in the cookie policy
- [ ] Session replay masks all form inputs; no personal data (emails, names) sent in event properties unless consented
- [ ] `identify()` only called after a form submit and with consent, never on anonymous visitors

**Marketing events** (snake_case, `object_action` naming, same property names everywhere)
- [ ] `cta_clicked`: with `cta_text`, `cta_location` (hero, nav, footer…) and `destination`
- [ ] `form_started`, `form_submitted`, `form_error`: with `form_name` and the error type
- [ ] `demo_requested` / `contact_requested` / `newsletter_signed_up`, as relevant
- [ ] `outbound_link_clicked`, `phone_clicked`, `email_clicked`, `social_link_clicked`
- [ ] `file_downloaded` for brochures and PDFs, if there are any
- [ ] `faq_opened` with the question, and `scroll_depth` at 25/50/75/100% on long pages
- [ ] UTM parameters and referrer coming through as event and person properties (check `$initial_utm_source`)

**In PostHog**
- [ ] Conversion actions defined (form submit, demo request, thank-you page view)
- [ ] Funnel built: landing page → CTA click → form start → form submit / thank-you page
- [ ] Web analytics dashboard checked; heatmaps on for key pages
- [ ] Internal traffic and test accounts filtered out; bot filtering on
- [ ] ✅ Every event tested from an incognito window and seen in **Activity → Live events** with the right properties

## 9. Privacy, cookies & legal 🔨
- [ ] New cookie consent system with:
  - [ ] Banner where "Reject" is as easy as "Accept" (UK/EU GDPR + PECR)
  - [ ] Auto-generated cookie policy page with the full list of cookies (name, provider, purpose, duration)
  - [ ] "Cookie settings" link (usually in the footer) so users can change their choice any time
- [ ] Privacy policy page
- [ ] Terms and conditions page
- [ ] Legal pages linked in the footer of every page
- [ ] **(+)** Accessibility statement page (expected under the European Accessibility Act for many businesses)
- [ ] **(+)** Company details shown where legally required (registered name, number, address)
- [ ] Copyright year in the footer is dynamic

## 10. Performance ✅
- [ ] Lighthouse on **mobile**: 90+ performance, 100 accessibility, best practices and SEO
- [ ] Core Web Vitals: LCP < 2.5s, CLS < 0.1, INP < 200ms
- [ ] Fonts self-hosted or preloaded, `font-display: swap` with metric-matched fallbacks so there's no layout shift
- [ ] **(+)** Brotli/gzip compression on, long cache headers on static assets, CDN in front
- [ ] **(+)** Unused JS and CSS removed; third-party scripts deferred
- [ ] **(+)** Tested on a real mid-range phone on 4G, not just a MacBook

## 11. Security & infrastructure 🚀
- [ ] HTTPS enforced, HSTS set
- [ ] www / non-www picked, and the other 301s to it (along with http → https) in a single hop
- [ ] DNS TTLs lowered before cutover, raised after (migrations only)
- [ ] **(+)** Security headers: Content-Security-Policy, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, frame-ancestors (check at securityheaders.com)
- [ ] **(+)** No API keys or secrets in client-side code; environment variables set in production
- [ ] **(+)** Uptime monitoring set up (UptimeRobot, Better Stack, or similar)
- [ ] **(+)** Backups / rollback plan; code in version control
- [ ] Error monitoring connected if the site has any interactive surface (Sentry, PostHog)

## 12. QA sweep ✅
- [ ] Browser console clean: no 404s, mixed-content warnings or uncaught errors
- [ ] Network tab: no requests to staging or localhost hosts
- [ ] **(+)** Broken-link crawl, internal and external (Screaming Frog or linkinator)
- [ ] **(+)** Cross-browser and device check: Safari iOS, Chrome Android, Chrome, Firefox and Safari on desktop
- [ ] **(+)** Responsive check at 320, 375, 768, 1024, 1440 and 1920 wide: no horizontal scroll

## 13. Day after 📈
- [ ] Search Console: crawl errors, indexing status, sitemap read successfully
- [ ] Analytics: sessions landing where expected, conversions recording
- [ ] PostHog: events arriving from real visitors, funnel filling in, UTM sources showing (not everything landing in Direct), no burst of `form_error`
- [ ] Re-run Lighthouse on the **live domain**, not the preview URL
- [ ] **(+)** Spot-check Google with `site:domain.com`
- [ ] **(+)** Check that the 301 redirects are being followed (Search Console → Pages)
- [ ] **(+)** Re-test a form submission on live

## 14. Handover **(+)**
- [ ] Client has owner access to their domain, hosting, analytics, Search Console, Tag Manager and Business Profile
- [ ] Logins and documentation stored safely, not in email

## 15. Apps & dashboards (anything with logins, data or payments) **(+)** 🔨 🚀
Mark the whole section N/A for a marketing site with no login, stored data or payments.

**Login & access**
- [ ] Sign-up, sign-in, sign-out and password reset / magic link all work on the target, and login emails arrive from the production sender
- [ ] Every protected page, API route and server action checks the session and role itself (a layout guard alone doesn't protect route handlers or actions)
- [ ] No open redirects: post-login redirects only go to same-site paths
- [ ] Rate limiting on sign-in, sign-up and any public endpoint that writes data
- [ ] Session expiry tested; signed-out users land on the sign-in page, not an error
- [ ] First admin account created on production; demo or seed accounts removed

**Data**
- [ ] Production database separate from staging, not publicly reachable
- [ ] Migrations applied on production; nothing applied by hand
- [ ] Daily backups switched on, and one restore tested
- [ ] Personal data: retention decided, and the privacy policy says what's stored and why

**Payments** (if any)
- [ ] Stripe account activated, live mode
- [ ] Payment methods limited to what the app can fulfil safely (cards and wallets, unless delayed methods like bank debits are handled)
- [ ] Live webhook endpoint added for exactly the events the app handles, its signing secret in production, and deliveries returning 200
- [ ] Payments only fulfil once, even when Stripe retries a webhook
- [ ] One real purchase end to end on production, then refunded
- [ ] Receipts and checkout branding on in Stripe

**App QA**
- [ ] Empty, loading and error states on every dashboard view
- [ ] Tables and charts usable at mobile width
- [ ] Error tracking receives a test exception from production
