# Fabio — Frontend Developer Portfolio

A dark, Linear-inspired single-page portfolio built with Angular 22. The page presents selected
work, capabilities, examples of my approach, a live analytics dashboard, a design-system specimen,
experience, and hiring details for frontend roles.

## Stack

- Angular 22 (standalone component, signals, built-in control flow)
- TypeScript
- Hand-written CSS with a token-based design system
- Inter and JetBrains Mono via Google Fonts
- No UI kit, component library, or CSS framework

## Run locally

```bash
npm install
npm run start
```

Open `http://localhost:4200/`.

```bash
npm run build   # production build in dist/home-page
npm test        # unit tests
```

## Deploy

The project is configured for Cloudflare Workers in `wrangler.toml`. The Worker serves `/api/analytics` alongside the static site. A static-only GitHub Pages deployment does not provide this API.

```bash
npm run build     # produces dist/home-page/browser
npm run preview   # build and preview with Wrangler locally
npm run deploy    # build and deploy manually with Wrangler
```

For Cloudflare Workers Builds, use `npm run build` as the build command and
`npx wrangler deploy` as the deploy command.

## Profile photo and site icon

- **Photo** — replace `public/profile.jpg` with your own image (square works best; it is cropped to
  a circle at 76px). If the file is missing, the hero falls back to the `FF` initials.
- **Icon** — the browser icon is `public/favicon.svg`, an `F` monogram with the lavender accent.
  `public/favicon.ico` remains as a fallback for older browsers.

## Analytics: Google Tag Manager and GA4

`@hakimio/ngx-google-analytics` loads `GTM-PP3MCJ3X` once. The published Google tag sends `page_view`
to `G-RKK1HFRQ9P`; the app does not send a second page view. The **Metrics** panel fetches site-wide
aggregates for the last 30 days (including today) from `/api/analytics`. The Worker reads those
aggregates from the Google Analytics Data API and caches the report for 15 minutes. GA4 reporting
may lag collection, so recent actions may not appear right away. The dashboard shows an unavailable
message, not local counts, if reporting fails.

Append `?demo=1` to any site URL to preview the dashboard with clearly labelled sample data. This is
useful for screenshots and local development before real traffic accumulates; the badge and notice
mark the figures as illustrative, so the preview never presents invented numbers as real traffic.

| GA4 event | What it counts |
| --- | --- |
| `page_view` | One visit per page load, including reloads. Section links do not add a visit. |
| `portfolio_section_access` | A section link activation or two continuous seconds in view in a foreground tab. Both count as one access for the same visit to that section. Leaving and returning can count again. `section_id` identifies the section. |
| `portfolio_click_summary` | The number of link and button activations since the last summary, in `click_count`. A nonzero batch is sent every 15 seconds and when the tab is hidden or the page is left. |
| `portfolio_resume_download` | One event per click on a résumé download link, not a confirmation that the download completed. |
| `portfolio_email_compose` | One event per click on a Gmail compose or `mailto:` link, not a confirmation that a message was sent or read. The event does not include the recipient, subject, or link URL. |

The app sends the `portfolio_*` events through the existing Google tag. Do not add duplicate GTM
triggers for them. In GA4, register `section_id` as an event-scoped custom dimension and `click_count`
as an event-scoped custom metric. Sum `click_count` to report total clicks rather than counting
summary events: résumé and email clicks are already included in that total. The two new counters use
GA4's standard event count and start collecting when the update is deployed. Tab-close delivery is
best effort.

In the GA4 web stream settings, keep the initial page view enabled, turn off page views based on
browser history changes, and disable unrelated Enhanced Measurement events if you only want these
metrics. Review user-provided data collection and consent settings in the Google tag as well. GA4
can still generate its own session and engagement events.

### Enable reporting on Cloudflare

1. Enable the [Google Analytics Data API](https://console.cloud.google.com/apis/library/analyticsdata.googleapis.com) in a Google Cloud project and create a service account there. In GA4 **Admin → Property access management**, grant its email the **Viewer** role on the property that owns `G-RKK1HFRQ9P`.
2. Set `GA4_PROPERTY_ID` to the numeric GA4 **Property ID** (not the `G-…` Measurement ID). Set `GA4_REPORT_HOSTNAMES` to the public site hostname, or a comma-separated list of production hostnames. Do not include `https://`, paths, or local test hosts. Add these as Cloudflare Worker variables, or declare them under `[vars]` in `wrangler.toml`.
3. Store the service account JSON key as the Worker secret `GA4_SERVICE_ACCOUNT_JSON`. Use the Cloudflare dashboard or run `npx wrangler secret put GA4_SERVICE_ACCOUNT_JSON` and paste the JSON at the prompt. Do not put the key in Angular, `wrangler.toml`, or Git. For `npm run preview`, use a gitignored `.dev.vars` with the same values.
4. In GA4 **Admin → Custom definitions**, verify the event-scoped `section_id` dimension and `click_count` metric (unit: Standard). Deploy the Worker and check `/api/analytics` on your production domain. New custom definitions can take time to appear in reports and are not retroactive.

## Where to edit content

Personal details live in `src/app/portfolio.data.ts`:

- `profile` — name, email, GitHub, LinkedIn
- `resume` — downloadable résumé: drop your PDF at `public/resume/fabio-fidencio-resume.pdf`
  (or paste any hosted URL into `href`); `fileName` controls the saved file name
- Email buttons open a Gmail draft in a new tab with the address from `profile.email` and a
  localized subject about the portfolio. Project dialogs include the project name in the subject.
  The contact section also offers a link to the visitor's email app and a copy-address button.
- `chartBars` — dashboard chart data

All site copy and localized content live in `src/app/translations.ts`:

- `en` and `ptBR` — full copy dictionaries for English and Brazilian Portuguese
- `meta`, `ui`, `profile` — titles, interface labels, role, availability, location
- `projects` — the two real GitHub projects, case studies, results, stacks, and modal content
- `skills` — capability grid, filters (including AI and data), categories, and descriptions
- `engineering` — “How I work” examples and links to the relevant portfolio sections
- `analytics` — dashboard labels, status copy, setup notes
- `design` — token list, specimen labels, component and motion previews
- `experience` — career timeline from CISS (2017) through Eletrisul and Ítalo, plus hiring card copy
- `mockups` — dashboard, Stock Manager, and Cooking Up product UI labels
- `siteContent` — maps each language to its dictionary

## Projects

The work section only lists repositories that exist on
[github.com/FabioFidencio](https://github.com/FabioFidencio):

- **Stock Manager** — a React Native / Expo inventory app with Firebase Auth, Realtime Database,
  product images, stock movements, and low/zero/negative stock summaries.
- **Cooking Up** — a Vue 3 / Vite recipe finder driven by the ingredients you select.

Both are presented honestly as independent projects. No employers, metrics, or outcomes are
invented.

## Languages

The header language switch toggles between **EN** and **PT-BR**. The choice is saved to
`localStorage` under `portfolio-language` and is restored on the next visit. If no preference is
stored, the site follows the browser language and starts in Portuguese for `pt-*` locales.

Changing the language updates the whole page, the document `<html lang>` attribute, the page title,
and the description/Open Graph meta tags.

## Structure

- `src/app/app.ts` / `app.html` — application shell: scroll progress and section composition
- `src/app/components/site-header/` — sticky navigation, scroll spy, language switch, mobile menu
- `src/app/components/hero-section/` — headline, profile photo slot, dashboard mockup
- `src/app/components/stack-strip/` — core stack marquee
- `src/app/components/work-section/` — selected work and project case-study modal host
- `src/app/components/project-modal/` — accessible case-study dialog and focus management
- `src/app/components/skills-section/` — capability list and category filters
- `src/app/components/engineering-section/` — “How I work” cards
- `src/app/components/analytics-section/` — live GA4-style dashboard and implementation sample
- `src/app/components/design-section/` — design-system specimen
- `src/app/components/experience-section/` — timeline and hiring card
- `src/app/components/contact-section/` — contact CTA, clipboard, social links
- `src/app/components/site-footer/` — footer navigation and metadata
- `src/app/core/analytics.service.ts` — GA4 loading, event buffer, component-view counters
- `src/app/core/analytics.config.ts` — Measurement ID and debug switch
- `src/app/core/language.service.ts` — EN/PT-BR signal, persistence, title and meta updates
- `src/app/core/links.ts` — shared email helpers (Gmail compose + `mailto`)
- `src/app/portfolio.data.ts` — shared types, personal details, code samples, chart data
- `src/app/translations.ts` — EN and PT-BR content dictionaries
- `src/app/app.css` — global visual system, layout, responsive rules, reduced-motion handling
- `src/styles.css` — body reset, selection color, modal scroll lock
- `src/index.html` — metadata, theme color, fonts, favicon links
- `DESIGN.md` — the Linear-inspired design specification this build follows

`src/app/app.css` is registered as a global stylesheet in `angular.json`, not as a component
`styleUrl`, so it is not subject to the per-component style budget. Components are standalone and
own their templates and interaction state.

## Design notes

- Canvas: `#010102`, surface ladder from `#0f1011` upward, hairline borders at `#23252a`
- Accent: lavender `#5e6ad2`, used only for primary actions and focus states
- Type: Inter for UI, JetBrains Mono for code and metadata
- Motion is short and functional; `prefers-reduced-motion` disables transforms and loops
- All product screenshots are CSS/HTML mockups, so there are no image assets to maintain
- The language switch uses the same compact surface treatment as the header actions
