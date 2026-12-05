---
name: static-websites
description: Build, extend, migrate, or review small static websites using semantic HTML, Tailwind CSS 4, daisyUI 5, Alpine.js 3, and Lucide. Use for projects adopting this stack, including optional PostHog EU analytics with the shared CookieConsent flow.
---

# Static websites

## Stack and project ownership

Ship semantic HTML, compiled CSS, browser JavaScript, and public assets. Use Node at build time for the Tailwind CLI. Use native links, forms, disclosures, and dialogs wherever their behavior fits. Support multipage navigation, relative asset URLs, deep links, and browser history.

Style with Tailwind CSS 4 and daisyUI 5. Use Lucide SVGs locally or inline for interface icons, with accessible names on icon-only controls. Follow the individual site's design system for typography, colour, shapes, spacing, layout, and motion. Within a site, use the same icon for the same action. Preserve visible focus, keyboard access, touch usability, responsive images, and reduced-motion behavior.

Within a site, use the same component implementation wherever visitors perform the same interaction. A component may support multiple templates, and each template may expose a different subset of its controls. Give shared controls consistent behavior, keyboard handling, and accessible names. When interactions have different outcomes for the visitor, they may use separate components and reuse the logic they have in common.

Use Alpine.js 3 for new components that coordinate interactive state, and vanilla JavaScript for data loading and shared utilities. Register Alpine components before startup. Give each interaction one owner. During migration, preserve working vanilla JS and migrate whole components as needed. Carry forward public URLs, accessibility behavior, data contracts, and editorial conventions.

## Files, build, and release

For new sites, use this layout. Preserve compatible existing paths and packaging scripts during migration.

```text
AGENTS.md                  Project instructions and link to docs/design.md
docs/design.md             Project-owned visual and interaction decisions
src/input.css              Tailwind entry, daisyUI theme, and project CSS
package.json
package-lock.json
public/
  index.html
  assets/css/styles.css    Compiled CSS
  assets/js/               Components and utilities
  assets/vendor/           Pinned browser dependencies and their licences
  assets/icons/
  assets/images/
  files/                   Public downloads, when used
```

Pin exact package versions and commit the lockfile. Install Tailwind 4, its matching CLI, and daisyUI 5 as build dependencies. Use this entry for the default layout:

```css
@import "tailwindcss" source(none);
@source "../public";
@source not "../public/assets/vendor";
@plugin "daisyui";
```

Scan additional template or script directories when needed. Write complete class names in dynamic templates. Use `tailwindcss -i ./src/input.css -o ./public/assets/css/styles.css --minify` for the production build and the same paths with `--watch` for development. Serve the resulting files over HTTP. Keep the approved build reproducible from a clean checkout.

Hosting and release triggers are per-project choices. Use the existing verified packaging process when present. For a project choosing GitHub Pages, check the repository base path and upload only its prepared public files. Keep documentation, tooling, credentials, and source-only assets outside the published artifact. Configure deployment only when the project chooses it.

## Analytics

When enabled, use PostHog EU. Count one pageview per document by default. Configure a stable public site_id on all events when sharing a PostHog project across sites. Disable broad autocapture, session replay, surveys, and other unrequested collection. Check SDK-generated properties as well as custom payloads. Scope testing traffic separately, sanitize URLs and referrers, and keep private fields and credentials out of events.

Let the project choose every additional event. When site search is measured, include the search term by default. Projects can omit terms for sensitive searches. Reflect the actual measurements in Cookie settings. For download measurement, record a click without delaying the link or claiming the transfer completed. Blocked analytics must leave navigation, search, and downloads usable.

## Cookie management reference

Use the following Animart implementation as the default for analytics-enabled sites. Vendor CookieConsent 3.2.1 with its CSS and licence. Load its browser script before the configuration. Include the PostHog browser bootstrap before the configuration so the init method is available, and initialize through the cookie callbacks. Enable cookieless tracking in the PostHog project. Use the site's public ingestion token, name, actual measurement description, theme tokens, and illustration.

Include this footer control on each page. The configuration reveals it when CookieConsent is ready.

```html
<button type="button" id="cookie-settings" data-cc="show-preferencesModal" hidden>Cookie settings</button>
```

On the first visit show three actions: **Allow analytics cookies**, **Continue without analytics cookies**, and **Cookie settings**. After ten seconds of inaction, save the necessary-only choice and dismiss the banner. Returning visitors with a valid choice skip the timer. Remember the choice in cc_cookie for 182 days. Preferences cancel the timeout and pause the bar; Save settings explicitly closes the panel. Keep both cookie-choice actions keyboard accessible.

The numeric timer uses fixed-width digits and updates once per second with live announcements off. A 2px line along the top edge shrinks linearly from full width to zero, anchored on the left. It runs once over the same ten seconds, including in reduced-motion mode. Retain the library's reduced-motion handling for the modal transition. The reference uses a static lower-right illustration at 96px high, shrinking to 72px at viewport widths up to 480px.

Before a decision, leave analytics pending. After acceptance, allow analytics cookies to link visits. After decline, timeout, or withdrawal of cookie permission, continue measurement in PostHog's cookieless mode and explain this outcome in preferences. Use the shared onConsent and onChange handler, initialize once, and synchronize again once the SDK loads. A complete analytics opt-out, if provided by a project, must gate all capture. Check the project's privacy disclosures and deployment context.

The JavaScript below uses site-supplied values named siteName and publicIngestionToken. For project-specific events, update the description and register the site_id before sending the first pageview. Keep the SDK's single pageview mechanism; avoid a duplicate manual pageview.

```js
let declineTimer;
let preferencesOpen = false;
let posthogStarted = false;

// CookieConsent also dismisses preferences on Escape or a backdrop click.
document.addEventListener('keydown', event => {
  if (preferencesOpen && event.key === 'Escape') {
    event.preventDefault();
    event.stopImmediatePropagation();
  }
}, true);
document.addEventListener('click', event => {
  if (preferencesOpen && event.target.matches?.('#cc-main .pm-overlay')) {
    event.stopPropagation();
  }
}, true);

function startDeclineTimer() {
  clearTimeout(declineTimer);
  if (CookieConsent.validConsent()) return;
  const seconds = document.querySelector('#cookie-countdown');
  const banner = seconds.closest('.cm');
  const duration = 10000;
  const deadline = performance.now() + duration;
  banner.style.setProperty('--countdown-duration', duration + 'ms');
  function tick() {
    if (CookieConsent.validConsent()) return;
    const remaining = Math.max(0, deadline - performance.now());
    const label = String(Math.ceil(remaining / 1000));
    if (seconds.textContent !== label) seconds.textContent = label;
    if (remaining > 0) {
      declineTimer = setTimeout(tick, remaining % 1000 || 1000);
    } else {
      CookieConsent.acceptCategory([]);
      CookieConsent.hide();
    }
  }
  tick();
}

function syncAnalyticsConsent(client) {
  if (!client?.__loaded || typeof client.get_explicit_consent_status !== 'function') return;

  const status = client.get_explicit_consent_status();
  if (CookieConsent.acceptedCategory('analytics')) {
    if (status !== 'granted') client.opt_in_capturing();
  } else if (status !== 'denied') {
    client.opt_out_capturing();
  }
}

function applyCookieDecision() {
  clearTimeout(declineTimer);
  const client = window.posthog;
  if (posthogStarted || !client?.init) {
    syncAnalyticsConsent(client);
    return;
  }
  posthogStarted = true;
  client.init(publicIngestionToken, {
    api_host: 'https://eu.i.posthog.com',
    defaults: '2026-05-30',
    person_profiles: 'identified_only',
    autocapture: false,
    capture_pageview: true,
    capture_pageleave: false,
    disable_session_recording: true,
    disable_surveys: true,
    cookieless_mode: 'on_reject',
    loaded: syncAnalyticsConsent
  });
}

CookieConsent.run({
  revision: 2,
  cookie: { expiresAfterDays: 182 },
  categories: {
    necessary: { enabled: true, readOnly: true },
    analytics: {}
  },
  onModalShow: ({ modalName }) => {
    if (modalName === 'consentModal') startDeclineTimer();
    else {
      preferencesOpen = true;
      clearTimeout(declineTimer);
      document.querySelector('#cc-main .cm')?.style.setProperty('--countdown-play-state', 'paused');
    }
  },
  onModalHide: ({ modalName }) => {
    if (modalName === 'preferencesModal') preferencesOpen = false;
    clearTimeout(declineTimer);
  },
  onConsent: applyCookieDecision,
  onChange: applyCookieDecision,
  language: {
    default: 'en',
    translations: {
      en: {
        consentModal: {
          title: 'Cookies on ' + siteName,
          description: 'May I use analytics cookies to recognise return visits? Continuing without analytics cookies in <span id="cookie-countdown" role="timer" aria-live="off">10</span> s.',
          acceptAllBtn: 'Allow analytics cookies',
          acceptNecessaryBtn: 'Continue without analytics cookies',
          showPreferencesBtn: 'Cookie settings'
        },
        preferencesModal: {
          title: 'Cookie settings',
          closeIconLabel: 'Close cookie settings',
          savePreferencesBtn: 'Save settings',
          sections: [{
            title: 'Remembering your choice',
            description: siteName + ' saves your settings for 182 days in a cookie named cc_cookie.',
            linkedCategory: 'necessary'
          }, {
            title: 'Analytics cookies',
            description: 'PostHog measures pageviews. Allow analytics cookies to link activity across visits. With this setting off, measurement continues in cookieless mode. Analytics data goes to PostHog’s EU servers.',
            linkedCategory: 'analytics'
          }]
        }
      }
    }
  }
}).then(() => {
  document.getElementById('cookie-settings').hidden = false;
});
```

Map the reference theme variables and fonts to the target site. Supply its static illustration at the referenced URL.

```css
#cc-main {
  --cc-font-family: Source, sans-serif;
  --cc-bg: var(--paper);
  --cc-primary-color: var(--ink);
  --cc-secondary-color: var(--ink);
  --cc-btn-primary-bg: var(--ink);
  --cc-btn-primary-hover-bg: var(--brand-art);
  --cc-btn-secondary-bg: var(--archive-panel);
  --cc-modal-border-radius: 0;
  --cc-btn-border-radius: 0;
}
#cc-main .cm.cm--box {
  max-width: 32em;
  border: 1px solid var(--ink);
}
#cc-main .cm.cm--box::before {
  content: "";
  display: block;
  position: absolute;
  inset: 0 0 auto;
  height: 2px;
  background: var(--brand-art);
  animation: cookie-countdown-drain var(--countdown-duration) linear forwards;
  animation-play-state: var(--countdown-play-state, running);
  transform-origin: left;
  pointer-events: none;
}
@keyframes cookie-countdown-drain {
  from { transform: scaleX(1); }
  to { transform: scaleX(0); }
}
#cc-main #cookie-countdown {
  font-variant-numeric: tabular-nums;
}
#cc-main .pm .pm__close-btn {
  display: none;
}
#cc-main .cm .cm__texts {
  min-height: 108px;
  padding-right: 88px;
  background: url('../images/cookie-illustration.webp') right 12px bottom / auto 96px no-repeat;
}
#cc-main .cm .cm__title {
  font: 550 1.5rem/1.1 Fraunces, serif;
}
@media (max-width: 480px) {
  #cc-main .cm .cm__texts {
    min-height: 84px;
    padding-right: 64px;
    background-size: auto 72px;
    background-position: right 6px bottom;
  }
}
```

## Verification

Build and serve the release artifact at its intended base path. Check narrow and wide layouts, keyboard and touch, reduced motion, deep links, Back/Forward, and the interactions affected by the change. Verify consent in a clean browser across pending, allow, explicit decline, timeout, settings open past the deadline, returning visits, and changed preferences. Inspect storage and network traffic, count pageviews, and exercise the site with analytics blocked.
