# Access Receipt

Dated accessibility evidence for public websites. Inspect axe-core findings, import your own reports, compare compatible captures and export JSON or CSV. [Open the tool](https://coolcode.ca/accessreceipt/).

<!-- coolcode:guide -->
Try the Stream Atlas examples from November 23, 2026. The earlier check flagged text contrast at 34 locations and button names at 34 more. Compare the next check to see which findings disappeared. Needs review means a person still has to decide. Import an axe-core JSON report to inspect your own site privately in this tab.
<!-- /coolcode:guide -->

## Start with a real report

The viewer reads saved checks. It does not run a new scan when you enter a web address. The default report shows the latest published check. Choose **Compare previous** to pair it with the most recent earlier report in the menu, or select a specific earlier date. The viewer still checks compatibility. Use **See findings** or **See review list** to inspect the selected report, or try a dated example. Under Locations by rule, the bars compare counts after page, impact and text filtering. Select a bar to limit the cards and CSV to that exact rule. Select it again to restore other matches, or choose Clear filters to see the full category. JSON always includes the entire selected receipt.

- [Text contrast](https://coolcode.ca/accessreceipt/?example=contrast) shows the repeated station numbers flagged by the automated check.
- [Button names](https://coolcode.ca/accessreceipt/?example=buttons) shows why a visible label matters to someone using voice commands.
- [Compare the two checks](https://coolcode.ca/accessreceipt/?example=changes) shows the 68 earlier rule and element pairs that were no longer observed.
- [A human check](https://coolcode.ca/accessreceipt/?example=review) opens a Civic Lookup element that the checker could not judge.

These examples use retained reports from November 23, 2026, at 08:34 and 09:07 UTC. They describe those page versions. A changed selector can also make a finding disappear. The reports omit screenshots and original HTML, so the cards give a location and a suggested check without claiming a measured colour ratio or an exact cause. Only public example names appear in share links. Filters and imported report contents stay in the tab.

## What it does

- A weekly GitHub Actions check (Tuesdays, 07:39 UTC), every `main` push, and manual runs capture a configurable set of public rendered pages.
- The collector uses pinned axe-core and Chromium through Playwright. It checks WCAG A/AA tags through WCAG 2.2 plus separately tagged best practices.
- Each successful run adds a timestamped JSON file under `web/data/captures/` and updates the capture index. Git retains earlier versions; the index shows the most recent 104 captures by default. Older files are retained, not deleted.
- A completely failed collection leaves the prior data and deployment unchanged. Partial captures explicitly record unsuccessful pages. Comparisons only cover pages successfully assessed at the same requested/final URL with confirmed read-resource coverage in both runs.
- Public visitors can inspect published reports and import their own standard axe-core JSON or Access Receipt JSON, without accounts or a backend.
- CSV exports the currently filtered view. JSON exports the entire selected receipt after normalization.

## Add or change pages

Edit [`web/config.json`](web/config.json):

```json
{
  "pages": [
    {"url": "https://coolcode.ca/", "label": "CoolCode catalogue"},
    {"url": "https://coolcode.ca/civiclookup/", "label": "Civic Lookup"},
    {"url": "https://coolcode.ca/streamatlas/", "label": "Stream Atlas"}
  ],
  "viewport": {"width": 1280, "height": 900},
  "tags": ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"],
  "settleMilliseconds": 1500,
  "navigationTimeoutMilliseconds": 25000,
  "maxPagesPerRun": 20,
  "maxNetworkRequestsPerPage": 600,
  "historyLimit": 104
}
```

The starting list is three CoolCode pages, not an allowlist. Add your own sites and any public page you are authorized to check. Up to 20 pages per run, HTTP(S) on standard ports. To run a one-off collection, open **Actions → Access Receipt · Check, capture and publish → Run workflow**, and enter comma-separated URLs in `urls`. Leave it empty to use the saved config. A one-off capture does not change the weekly page list.

No API key is required. Enable GitHub Pages with **GitHub Actions** as the source and permit the workflow to write repository contents so it can retain captures. The first main push performs a genuine collection before publishing. No example findings are presented as collected results.

Changing the viewport, rule tags, browser/axe version, request budget or settle time starts a new comparison profile. Prior receipts remain readable. Choose a matching earlier capture to establish changes. A changed CSS selector can look like one resolved and one introduced finding even when the underlying problem is similar; inspect the evidence.

## Reading the evidence

A *finding location* is a unique `(requested URL, rule ID, element target)` tuple. One rule can affect many elements. Impact levels come from axe-core and are not a legal assessment. Best-practice findings are not necessarily WCAG failures. Rule guidance links explain each test.

*Needs review* is axe's `incomplete` category, where a human must decide. If a previously failing target becomes incomplete, the comparison says **Now needs review**, not resolved. An earlier finding absent from a comparable scan is **No longer observed**; this could reflect changed content or selectors, not necessarily a fix. Failed checks, removed pages, changed redirects and degraded resource coverage never imply resolution. A failed or still-pending document/script/stylesheet/fetch/XHR read request, or an exhausted request budget, excludes that page from changes. Intentional non-read telemetry blocks and context-shutdown aborts do not degrade read-request coverage. Older captures without this metadata remain viewable but are excluded from changes.

The run captures the document after DOM content loads and a short configurable settle time. It does not sign in, submit forms, expand every menu, test every route, or replace keyboard/screen-reader testing. Dynamic API data, fonts, asynchronous content, or animations can affect results. Read-only request restrictions can prevent pages relying on POST APIs from fully rendering. Test those applications in your own appropriate environment and import their axe report. The inspection browser bypasses page CSP only to inject the local axe engine; this tool does not assess a site's content-security policy. A published capture is limited to 8 MB, matching the import limit; use smaller page groups if needed.

Raw axe JSON has useful findings but does not reliably record the viewport, exact page state or full capture profile. It is displayed without making introduced/resolved claims. To compare reports produced by another collector, provide the documented Access Receipt format and matching profile rather than inventing missing metadata.

## Privacy and network policy

Published captures retain rule ID, help/description, impact, tags, element selectors, page URLs, dates, aggregate passed/inapplicable rule counts and request/error counts. The page list flags blocked requests or failed/HTTP-error responses, which may mean some content did not load. These counters can overlap. Captures deliberately omit raw DOM HTML, axe check data, browser traces and screenshots. CSS selectors may contain attribute values (including a public value attribute), so this is not a general private-data sanitizer. Public selectors and URLs can identify elements: only configure public pages whose recorded evidence you intend to publish. Do not include private query strings, credentials or tokens. The collector rejects common authentication and signed-link parameters, including AWS/Google signatures, Azure sig, accessToken and session tokens, at requested and final URLs.

The collector uses a local egress proxy that resolves each destination and connects to the checked public IP, including HTTPS CONNECT tunnels. Private, loopback, link-local, multicast and reserved addresses are rejected. It does not perform a second DNS resolution when opening the socket. Plain HTTP requests, response streams and sockets are destroyed when the browser disconnects or the proxy closes. Browser requests are limited to HTTP(S) GET/HEAD, service workers and WebSockets are disabled, redirects and request counts are bounded, and each page uses a fresh browser context. There are no custom auth headers or stored cookies. HTTP errors and challenges remain errors; the collector does not bypass them.

Imports are processed locally, without uploading their contents or persisting them in browser storage. Closing/reloading the page clears imported reports. Importing a report does not fetch its page URL. Explicit source/guidance links and the owner workflow open external pages. The standard CoolCode visit counter records aggregate tool visits; it receives no report contents.

## Development and checks

```sh
npm ci --ignore-scripts
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 scripts/build.py
```

The default build is offline. Source is in `web/`; generated `dist/` is not committed. The CI workflow installs Chromium, runs collection on main/schedule/manual events, builds, then runs `node tests/browser_smoke.mjs` for desktop/mobile UI and import/comparison checks. Browser test fixtures are synthetic and intercepted only in tests, never published as evidence. PR checks do not collect public pages or commit data.

To run the collector in your own authorized CI environment: install Chromium with `npx playwright install --with-deps chromium`, then `node scripts/collect.mjs`. Optional `ACCESSRECEIPT_URLS` overrides the configured URLs for that run. A failed refresh cannot erase last-good captures. Existing deployment remains unchanged if validation/browser checks fail.

## Sources and licensing

- [axe-core API documentation](https://github.com/dequelabs/axe-core/blob/develop/doc/API.md) — automated test results and rule tags.
- [axe-core MPL 2.0 license](https://github.com/dequelabs/axe-core/blob/develop/LICENSE). The unmodified engine is installed from npm and injected into the CI browser; it is not bundled into the public site. Keep its license with any redistributed engine copy.
- [Playwright documentation](https://playwright.dev/docs/intro) — browser automation.
- [W3C evaluation guidance](https://www.w3.org/WAI/test-evaluate/) — automated tools are one part of accessibility evaluation.

Provider versions are pinned in `package-lock.json`. No paid service, external scanning account or secret is required.

<!-- schedule-reliability -->
## Schedule reliability

GitHub Actions schedules refreshes through [pages.yml](.github/workflows/pages.yml). GitHub can disable public schedules after 60 days of inactivity. The weekly [schedule guard](.github/workflows/schedule-guard.yml) asks GitHub to keep the listed workflows and the guard itself enabled. It can restore workflows disabled for inactivity, respects manual disables and never collects data.

The [CoolCode VPS watchdog](https://github.com/jsdyer/jsdyer.github.io/tree/main/services/refresh-watchdog) checks the central registry every five minutes. With GitHub App access, it can request an overdue run through GitHub Actions after a grace period. A dispatch alone does not confirm publication. Compare the [run history](https://github.com/jsdyer/accessreceipt/actions) with the [published freshness data](https://coolcode.ca/accessreceipt/data/index.json).
<!-- /schedule-reliability -->
