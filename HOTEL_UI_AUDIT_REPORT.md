# SOTC Hotels UI audit

## Scope and source status

- Figma MCP is configured at `https://mcp.figma.com/mcp`, and the endpoint is reachable, but authenticated Figma MCP tools were not registered in this session. Exact inspect metadata (tokens, bounding boxes, hierarchy and exports) was therefore unavailable.
- The public Figma canvas and prototype were inspected in a browser. The visible file pages are **Thumbnail**, **Research Links**, **Design System**, **Mobile Designs**, and **Desktop Designs**. Mobile Designs exposes Home, SRP and PDP groups, plus LRS Mobile, Guest Details (logged-in/international and domestic), Credit, Toll Free Numbers, Fare Breakup, Failed and Success flows. The desktop prototype's Home frame was also visually compared.
- Exact Figma measurements are deliberately not claimed below. The existing implementation already closely follows the visible navigation, search, card, filter-sheet, room-selection and responsive patterns.
- The official `sotc.in` header was inspected at desktop and mobile sizes. Existing shared markup and approved local SOTC assets were retained.

## Project structure

- Static HTML entry points: ten pages in the project root.
- Shared styles: `assets/css/variables.css`, `base.css`, `components.css` and page styles in `assets/css/pages/`.
- Shared UI behaviour: `assets/js/main.js`, `assets/js/search-widget.js`, plus page scripts in `assets/js/pages/`.
- Dependencies: local Bootstrap, jQuery and Owl Carousel. No build manifest or package-based build step is present.

## Implemented correction

### Official shared shell alignment

The live SOTC header and footer were re-inspected with Playwright before this correction pass.

- Shared hotel headers now use the live labels **Customer Support**, **Customize**, **Darshans** and **Plan My Tour**.
- The mobile header now includes the official-style outline wishlist control beside the compact SOTC logo and red Login button.
- The mobile category strip uses Customize and Darshans in place of unrelated Rewards and Offers labels.
- Shared footer columns now use the live labels **About SOTC**, **International Holidays**, **India Holidays**, **Top Attractions** and **Blogs**, including the mobile accordion labels.
- The desktop shell now mirrors the live two-stage header: the utility row is visible initially and the navigation condenses into a sticky 56 px strip after scrolling.
- Footer desktop content width was aligned to the live 1300 px span at a 1440 px viewport.
- The shared shell was rendered at 390 px and 1440 px on every page that uses it: home, loading, listing, detail and 404.

### Static payment result access

`assets/js/pages/payment-result.js` and `assets/js/pages/payment-processing.js` were corrected.

- `booking-confirmation.html` and `payment-failed.html` no longer redirect to `payment.html` when opened directly. They show their built-in static confirmation/failure UI and retain a matching simulated-payment reference when it exists.
- `payment-processing.html` now completes in place when accessed directly. It keeps its original redirect only when a simulated success/failure result is available.
- This preserves the original demo flow while making every result page independently viewable and testable as static HTML.
- A matching simulated success reference was verified to render on the confirmation page; the direct static fallback was then restored.

## Verification

### Page smoke tests

Each page was loaded with Playwright at **390 × 844** and **1440 × 900**. All checks reported no document-level horizontal overflow, no broken loaded images and no console errors.

| Page | Status | Notes |
| --- | --- | --- |
| `index.html` | Verified and completed | Home, mobile menu and city-search sheet checked. |
| `hotel-search-loading.html` | Verified and completed | Loading state renders; its existing timed route to SRP remains intentional. |
| `hotel-listing.html` | Verified and completed | Mobile filter sheet opens and applies cleanly. |
| `hotel-detail.html` | Verified and completed | Room selection updates its selected state. |
| `booking-review.html` | Verified and completed | Responsive visual smoke test passed. |
| `payment.html` | Verified and completed | Responsive visual smoke test passed. |
| `payment-processing.html` | Verified and completed | Direct static access verified after the correction. |
| `booking-confirmation.html` | Verified and completed | Direct static access verified after the correction. |
| `payment-failed.html` | Verified and completed | Direct static access verified after the correction. |
| `404.html` | Verified and completed | Responsive visual smoke test passed. |

### Interaction checks

- Desktop Holidays navigation menu opens with the correct `aria-expanded` and visible menu state.
- Mobile menu opens, closes with Escape and restores focus to its trigger.
- Mobile city search opens as a full-screen sheet.
- Mobile SRP filter panel opens and closes through Apply.
- PDP room selection changes the selected/pressed state.

### Responsive sweep

The home page was checked without document-level horizontal overflow at:

`320, 360, 375, 390, 393, 414, 430, 480, 576, 768, 820, 834, 991, 1024, 1180, 1280, 1366, 1440, 1536, 1920 px`.

The existing mobile header is active through 1180 px and the desktop header starts at 1280 px, matching the implemented responsive architecture.

### Screenshots

Playwright captures are kept outside production source files in the workspace-level `.playwright-mcp/` directory. Representative files include:

- `page-2026-12-12T10-02-05-647Z.png` — initial mobile home.
- `page-2026-12-12T10-02-52-496Z.png` — desktop home.
- `page-2026-12-12T10-05-16-423Z.png` — mobile navigation drawer.
- `page-2026-12-12T10-12-23-071Z.png` — mobile SRP filter sheet.
- `page-2026-12-12T10-08-21-205Z.png` — direct mobile booking confirmation after correction.
- `page-2026-12-12T10-27-57-862Z.png` / `page-2026-12-12T10-35-38-614Z.png` — official and corrected local desktop headers at 1440 px.
- `page-2026-12-12T10-37-06-391Z.png` / `page-2026-12-12T10-37-26-754Z.png` — official and corrected local mobile header captures at 390 px.
- `page-2026-12-12T10-50-56-352Z.png` — local desktop condensed header and corrected footer at 1440 px after a real scroll-state check.

## Static-content and integration notes

- No authored JavaScript contains `fetch`, `XMLHttpRequest`, Axios or jQuery AJAX usage. No backend API or data integration was added.
- All modified behaviour is frontend-only. Existing session-storage state is used solely by the pre-existing demo flow; result pages now have static fallbacks rather than depending on it.
- Existing calendar and room/guest controls include pre-existing DOM-building interaction code. It was not expanded or rewritten because it is outside the narrow, verified defect correction and changing it without authenticated Figma inspect data risks regressing working controls.

## Quality checks

- All authored JavaScript passed `node --check`.
- No console errors were observed in the visual smoke tests.
- No performance score was claimed or measured.
- Only Chromium was exercised through the available Playwright MCP. Firefox and WebKit were not tested.

## Limitations and follow-up

- Figma MCP authentication/tool registration is still required for exact style-token, hierarchy, asset and pixel-diff validation.
- The repository's Git executable is unavailable in this environment, so a branch/status comparison could not be run here. No commits, pushes or deployments were performed.
- Use an ordinary static server to run the site locally; no build command is required for the current project structure.
