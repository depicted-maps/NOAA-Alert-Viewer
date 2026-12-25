# NOAA Alert Viewer — River Gauge Impact Timeline, v2.1.0

Revision prepared December 25, 2026 (America/New_York) for the existing
Depicted Maps Experience Builder Flood Aware page.

## Deploy

The following five files belong at the root of the existing repository,
`depicted-maps/NOAA-Alert-Viewer`, on its existing GitHub Pages publishing branch:

- `index.html` — full replacement for the previous timeline page
- `app.js` — browser data retrieval, visual state and warning details
- `matcher.js` — testable gauge association and alert lifecycle
- `gauge-registry.json` — verified station IDs, NOAA metadata and USGS crosswalks
- `README.md` — this document

Commit them together. Leave other repository files alone. The optional
`qa/` folder contains test runners, evidence and a manual registry refresh
utility. It is not required for the public page to work. No database field,
Experience Builder widget, gauge URL, GitHub Pages branch or repository name
needs to change. The package has not been deployed.

Existing URLs are preserved, including:
- [NOAA Westerly](https://depicted-maps.github.io/NOAA-Alert-Viewer/?gauge=NWSWSTR1)
- [NOAA Wood River Junction](https://depicted-maps.github.io/NOAA-Alert-Viewer/?gauge=WODR1)
- [USGS Westerly](https://depicted-maps.github.io/NOAA-Alert-Viewer/?gauge=US01118500)
- [USGS Wood River Junction](https://depicted-maps.github.io/NOAA-Alert-Viewer/?gauge=US01117500)

The NOAA-prefixed and five-character forms are both accepted. The USGS prefix
and the bare numeric USGS identifier also resolve to the same inventory row.
No gauge is guessed if the URL has an unknown or missing ID.

## Association and warning lifecycle

The source of active warning messages is the official NWS CAP API
(`https://api.weather.gov/alerts/active`), not a county-name text search or a
hydrograph threshold. This timeline intentionally confines itself to active
river forecast-point Flood Warnings. Other hazard types and area flood
warnings (FA.W) remain the responsibility of the separate weather alert/map
products. Each point's official NOAA metadata was checked; a USGS gauge is
linked only when NWPS explicitly returns its exact USGS site ID.

1. Normalize the existing feature-service station identifier and use the
   verified registry. The public inventory was 388 records: 145 NOAA, 243 USGS.
2. Prefer an explicitly supplied NWSLI or valid H-VTEC forecast-point code.
   Multiple or conflicting IDs are unresolved, not silently selected.
3. When CAP lacks a point code, use only the event's structured WHERE section.
   Match the full river/locality name against NWPS station names and the issuing
   forecast office/zone scope. The introductory narrative is never a match.
   The narrowly permitted at/near equivalence requires a unique complete name
   in the relevant office/zone. Above/below are not treated as interchangeable.
4. Three explicit spelling/location aliases were reviewed: Wood River Junction
   (WODR1; NWPS "Pawcatuck above Wood River Junction"), Stevenson Dam (STVC3),
   and Quinebaug near Jewett City (JCYC3). The current official bulletin and NWPS
   point name agree on the named river and location; other ambiguous records
   require review. No geographic proximity-only or county-only inference is used.
5. Deduplicate by operational VTEC office, phenomenon, significance, event
   tracking number and forecast point. Use the latest valid CAP revision;
   cancelled, upgraded or expired revisions cannot resurrect an older message.
   An unassociated newer revision of the same uniquely known VTEC event
   prevents the earlier warning from being presented as current.
6. Evaluate absolute timestamps, including the CAP message expiration and
   hazard end if stated. Future onset does not make a valid issued warning
   inactive. A null hazard end is not a fabricated end timestamp.
7. Do not filter by the current calendar day. The timeline spans a rolling
   24 hours and shows older, still-active messages at its left boundary. A
   warning remains visible across midnight until the active feed replaces,
   cancels, or expires it. CAP message expiration is not represented as the
   event's end; if a previously active message expires before refresh, the
   viewer says the updated status has not yet been verified.
8. Refresh active alerts every 60 seconds. Validate the response and follow
   pagination. HTTP/network failure, malformed data or partial pagination
   means **current warning status unknown**: remove stale live markers and
   show the last successful retrieval time if one is available. Restore the
   live display only after a successful retrieval.
9. An HTTP 404 for a USGS site ID in NWPS means no official forecast-point
   crosswalk was returned by that service at the verification time; it does
   not mean no warnings exist. The viewer includes a local official NWS
   forecast/alerts link for every inventory row.

The green warning outline is the official NWS Flood Warning color (#00FF00);
it is 3 px with no card fill. The existing compact dark-blue timeline
background is retained. The NWS warning's own WHAT, WHEN and IMPACTS sections
and instructions are accessible from the warning card and timeline marker.
The viewer displays the latest active message, **not a complete historical
archive**; it does not invent past alerts, crest times, or warning expiration
times. The old demo flag displays a demonstration-only notice, without
simulated emergency messages.

## Verification evidence — December 25, 2026, 2:58:56 PM ET

Official metadata retrieved for each NOAA ID and every USGS site ID; official
NWPS full catalog retrieved for unique-name matching. The 388 feature-layer
records were verified by their exact existing URL. The saved active NWS
CAP response contains 62 Flood Warning messages across CT, MA, RI, NH, ME,
VT, NY and NJ. These eight states include all four inventory states and
neighboring coverage; the inventory itself is in CT, MA, RI and NH.

| Classification | NOAA | USGS | Total |
|---|---:|---:|---:|
| Exact verified active river warning | 18 | 16 | 34 |
| Verified NOAA point, no matching active warning returned | 127 | 92 | 219 |
| No exact NOAA crosswalk returned (official HTTP 404) | 0 | 135 | 135 |
| Total | 145 | 243 | 388 |

The 34 active records represent 18 distinct NOAA forecast points, not 34
separate events. Seven geographically out-of-inventory regional records could
not be unambiguously matched and were not assigned to a local gauge. Area
flood warning records were intentionally excluded from the point timeline.
The observed CAP data is a test snapshot, not a current weather bulletin.

Westerly: WSTR1 / USGS 01118500 — KBOX FL.W ETN 0022.
Wood River Junction: WODR1 / USGS 01117500 — KBOX FL.W ETN 0023.
Both official messages' introductions name both forecast points; their WHERE
sections identify different forecast points. All 388 records passed simulated midnight eligibility checks against their actual
retrieved CAP timestamps; the supplied earlier Westerly message also passed
explicit midnight and wrong-point exclusion tests.

The automated Node test suite passed 3,251 assertions, and a separate harness
executed the full browser application for every one of the 388 existing URLs
using the captured CAP response and a controlled DOM/network environment.
It also tested midnight, HTTP 503, recovery, malformed and incomplete
responses, wrong gauge exclusion, and missing/unknown IDs. The NWS live API
returned HTTP 200 and `Access-Control-Allow-Origin: *` when requested with
the GitHub Pages origin.

**Limitations:** a real Chromium executable was not present in the validation
workspace. The app harness is not a true browser or a published Experience
Builder embedding test. The optional browser test runner is provided to
perform that separate validation. After publishing, verify the two NOAA and
two USGS URLs above directly, then switch between those gauges in the
published Flood Aware page. No warning must be treated as an all-clear;
the point timeline does not cover all weather hazards.

## Maintain and reproduce

- `node qa/validate.cjs` — point matching, timing, cancellation, deduplication,
  invalid data, exact USGS IDs and 388 existing URLs; produces CSV and summary.
- `node qa/app-validate.cjs` — controlled DOM/network runtime verification
  of all 388 URLs and representative failure/clock transitions.
- `node qa/browser-validate.cjs` — optional real Chromium integration test;
  needs Node Playwright and installed Chromium (or CHROMIUM_PATH).
- `python qa/refresh-registry.py` — manual registry refresh when the feature
  service changes or NOAA station metadata evolves. The script queries the
  complete inventory and official metadata, refuses inconsistent IDs and
  substantial coordinate discrepancies, and atomically replaces the local
  registry only after validation. It does not edit any service or GitHub.
  The offline reproduction of the original registry matched every data field
  except its generation timestamp. Do not run the old snapshot tests against
  a changed inventory without reviewing and updating the test baseline.

## Official sources

- National Water Prediction Service API: https://api.water.noaa.gov/nwps/v1/docs/
- NWS CAP alert API: https://www.weather.gov/documentation/services-web-alerts
- NWS API examples and geolocation: https://www.weather.gov/documentation/services-web-api
- NWS product/event expiration distinction (NWSI 10-1702): https://www.weather.gov/media/directives/010_pdfs/pd01017002curr.pdf
- NWS hydrologic product specifications: https://www.weather.gov/directives/
- NWS hazard map colors: https://www.weather.gov/help-map/
- Existing public inventory: https://services5.arcgis.com/NxeeqH1IK7OVfjPU/arcgis/rest/services/DEMO___StreamGaugesLive/FeatureServer/2
