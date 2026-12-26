# NOAA Alert Viewer — River Gauge Impact Timeline

Revision: December 26, 2026. Designed for the Depicted Maps Experience Builder Flood Aware page.

## Deployment

Overlay the changed files from the update ZIP onto the root of the existing
`depicted-maps/NOAA-Alert-Viewer` GitHub repository. Preserve the folder
structure and existing `assets/warning-triangle.png`. Commit the updated
files together. The ZIP is a patch, not a replacement repository. No existing
Experience Builder widget, gauge URL, repository name or publishing branch
needs to change.

Existing URL formats remain supported:

- https://depicted-maps.github.io/NOAA-Alert-Viewer/?gauge=NWSWSTR1
- https://depicted-maps.github.io/NOAA-Alert-Viewer/?gauge=WODR1
- https://depicted-maps.github.io/NOAA-Alert-Viewer/?gauge=US01118500
- https://depicted-maps.github.io/NOAA-Alert-Viewer/?gauge=US01117500

NOAA-prefixed and five-character IDs, and USGS-prefixed and bare numeric IDs,
resolve through the verified inventory. Unknown IDs are never guessed.

## Public-facing gauge heading

The authoritative display field is `Public_Name` (alias: Public-Facing Gauge
Name), a 500-character text field on the existing **Demo Stream Gauges Live**
ArcGIS feature layer:

https://services5.arcgis.com/NxeeqH1IK7OVfjPU/arcgis/rest/services/DEMO___StreamGaugesLive/FeatureServer/2

The viewer queries one exact canonical `stationid` at page opening; verified
gauges refresh the heading along with the alert refresh every 60 seconds. The
lookup is independent of the NWS alert requests. The December 26 display-name
snapshot in `gauge-registry.json` contains all 388 exact station matches
(387 populated values). If the display-name service is unavailable, the
snapshot or verified canonical gauge name provides the fallback. A successful
query with a blank field uses the canonical name. Duplicate/mismatched station
responses cannot rename the gauge. Display names are rendered as plain text.

Edit the public-facing name in the ArcGIS field, not the gauge ID, official
NWPS names, identity crosswalk, or embed URL. The field text is displayed
verbatim apart from trimming surrounding whitespace. Changing it does not
change the alert association. For example, the live field retrieved for
NWSWSTR1 is currently “Pawcatuck at Westerly, Rhode Island”; to display
“Pawcatuck River at Westerly, Rhode Island”, edit that field in ArcGIS.

## Presentation

- Retains the dark navy background, original rolling 24-hour timeline,
  half-hour-aligned interior ticks and centered gauge title.
- Full-width Flood Warning (`#00FF00`), Flood Watch (`#2E8B57`) and
  independently classified Flood Statement (`#00FF00`) banners align with
  the timeline edges. All banners use the same 20 × 20 px triangle asset.
- Each alert has a centered group of three left-aligned columns: alert
  title, timestamp grid, and View Details. Weekday, Eastern time (including
  EST/EDT) and full calendar date occupy their own aligned cells.
  If the hazard begins after issuance, Begins precedes Issued; the onset
  remains visible after it passes. Otherwise only Issued is shown.
  Narrow screens wrap the group into title/action and timestamp rows.
- A banner's View Details opens its exact NWS CAP record in a new tab.
  A timeline dot opens the compact inline NWS summary for that same alert.
  The older standalone bulletin page remains available for existing links.
- There is no redundant Watch/Warning heading or visible retrieval clock.
  The small footer says “For Guidance Only. See Below for Official Weather
  Updates.” and provides full-line official NWS office and NWPS gauge links.

## Alert association and lifecycle

The official NWS CAP API supplies active messages, not a county-name substring
search or an inferred streamflow threshold. The viewer is a guide to selected
gauge-related flood hazards and not a complete warning system or historical
archive.

1. Resolve the existing station ID through the verified registry (145 NOAA,
   243 USGS at the original verification). A USGS gauge receives a crosswalk
   only when NWPS explicitly returns its exact USGS site ID.
2. Match river Flood Warnings (FL.W) and station-specific Flood Watches using
   explicit NWSLI/H-VTEC forecast-point IDs where available. Conflicting or
   multiple IDs are unresolved, not silently selected.
3. If CAP lacks an identifier, compare the structured WHERE section with
   complete official stream/locality names under the issuing office/zone
   scope. Narrow at/near equivalence is permitted only for a unique full name.
   Introductory narrative, proximity alone, and county-name text are not
   gauge identity. Three previously reviewed aliases remain in the registry.
4. Request Flood Watches from the official NWS geographic point API for the
   verified forecast-point coordinates. A geographic watch may cover the
   point without being a river-specific forecast. Explicit conflicting
   hydrologic identifiers are excluded.
5. Separately request Flood Statements and require the exact hydrologic ID
   or a unique scoped WHERE name. Do not promote routine warning/watch
   continuations into a separate statement banner. Unavailable statement
   retrieval is reported independently of retrieved warnings/watches.
6. Deduplicate operational VTEC events and apply the latest message,
   cancellation, upgrade, or expiration. Absolute timestamps determine
   whether issued alerts remain active, including across midnight.
   CAP message expiry is not the same as the hazard end; a null end is not
   a fabricated end timestamp. A future onset does not invalidate an alert.
7. The rolling timeline clamps still-active messages issued more than 24
   hours ago to the left edge. It does not fabricate past events.
8. Refresh every 60 seconds. Validate responses and follow pagination.
   Failure, malformed or incomplete data clears old alert banners and shows
   that current status is unknown. No matching alert is not an all-clear.
9. Unmapped USGS gauges are explicitly marked as having unknown warning
   status; no official forecast point was returned for these station IDs.
10. Each View Details link opens the actual matched NWS alert ID, rather
    than an office-wide “latest” FLW/FLS/FFA product that could refer to a
    different gauge, or an old copied message.

## Verification and maintenance

The historic December 25, 2026 CAP snapshot, validation CSV and JSON reports
from the earlier identity verification are retained, not represented as
live weather. The original verified inventory comprised 388 stations:
253 with verified NWPS associations (145 NOAA, 108 USGS) and 135 USGS
stations with no returned NWPS crosswalk.

Run these from the repository root:

- `node validate.cjs` — 3,251 historical snapshot identity/lifecycle
  assertions, including all 388 existing URLs.
- `node app-validate.cjs` — controlled DOM/network runtime tests over all
  388 URLs and the new title, banner, statement, source, and failure cases.
  The new `alert-layout-fixtures.json` holds historical December 26 warning
  and watch records. Additional statement cases are synthetic tests.
- `node browser-validate.cjs` — optional visual/runtime browser validation;
  requires Playwright and installed Chromium (or `CHROMIUM_PATH`). Checks
  matching desktop column positions, small-screen overflow and lifecycle
  transitions. This run could not execute Chromium locally.
- Add `--write-report` to a test command only when intentionally regenerating
  its report. By default historical evidence files are not overwritten.
- `python refresh-registry.py` — manual, atomic registry refresh from the
  public inventory and NWPS metadata, now including `Public_Name`.
  This does not edit ArcGIS or GitHub; review changes before publication.
  If inventory IDs change, review test baselines before running historical
  assertions against the new inventory.

After publishing, open the example NOAA and USGS URLs above, then select a
few gauges in the published Experience Builder page. Check heading, alert
links, timestamp columns at the actual iframe size, and both source links.

## Official sources

- National Water Prediction Service: https://api.water.noaa.gov/nwps/v1/docs/
- NWS CAP alert API: https://www.weather.gov/documentation/services-web-alerts
- NWS API: https://www.weather.gov/documentation/services-web-api
- NWS hazard map colors: https://www.weather.gov/help-map/
- NWS hydrologic product definitions: https://www.weather.gov/directives/
