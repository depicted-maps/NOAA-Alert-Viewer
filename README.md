# NOAA Alert Viewer v1.6.0
For the Wood-Pawcatuck Watershed FloodAware page in ArcGIS Experience Builder.

## Deploy to GitHub Pages
Extract the archive. Upload all five files to the root of the existing
NOAA-Alert-Viewer repository, replacing the prior versions, and commit to the
Pages publishing branch (usually main). Confirm the Pages build and reload
the viewer. The existing dark-mode address is unchanged:
https://depicted-maps.github.io/NOAA-Alert-Viewer/?theme=dark

This archive changes the embedded viewer, not the ArcGIS gauge selector,
Web Scene, grid layout, or map controls. No new server or npm installation.

## Version 1.6.0

Hazard-colored title bands use black or white lettering selected for contrast. Official issuance time follows the issuing office. WHERE and WHEN bulletin fields are displayed when available; structured timestamps and affected areas provide fallback. Alerts and storm reports are newest first, with rolling three-hour separators. Station observations are sorted by measurement time; public information statements are sorted within each issuing office. All Alerts and report details start collapsed; RI flood warnings start expanded. Existing geographic filters and lifecycle logic are retained. Mobile tabs use a two-column layout. Live browser and Experience Builder validation remain outstanding.

## Version 1.5.1
- Compact header: two 1 CSS-pixel yellow rules separated by 2 pixels above and below.
- Centered 20-pixel heading with solid warning triangles on alert tabs.
- Watershed and italic parenthesized dynamic timestamp share a line where space permits. Refresh remains available.
- Presentation-only revision; data-processing JavaScript and supporting files are unchanged.
- Validation: source comparison and JavaScript syntax check; live browser and Experience Builder rendering not verified.

## Version 1.5.0 (historical)
- Explicit dark canvas #002033 (RGB 0, 32, 51), matching the dashboard.
  Light mode remains transparent. Text and controls adapt for contrast.
- Two full-width yellow (#FFFF00) 2-pixel horizontal rules, 3 pixels apart;
  15 pixels of top padding inside the viewer. The exact distance below the
  external gauge selector also depends on the Experience Builder layout.
- Centered Alerts heading (24 pixels), flanked by two yellow warning triangles
  (one on each side). Below it, the real retrieval time is centered in
  italic 14-pixel lettering and parentheses, e.g. (Updated: 9:52 PM EST).
  This example is not a hardcoded time. Eastern Standard/Daylight Time follows
  America/New_York. Failed source notices remain visible separately.
- Four tabs: Flood Warning (RI ONLY) [default], Reports (E. CT, RI),
  Observations (E. CT, RI), and All Alerts. The warning tabs have matching
  left/right warning icons. Reports/Observations have plain labels; their
  main data remain limited to selected watershed locations, with separately
  identified office-wide public information statements.
- Removed the geographic scope selector and main HUC/polygon jargon.
  All Alerts includes the broader regional and marine feeds. Its type filter
  is retained. State-labeled affected areas appear Rhode Island first,
  Connecticut next, then other areas when identifiable from the official text.
  NWS message description and Protective Actions are visible, unabridged
  apart from surrounding whitespace; View Details retains the original area
  description, technical match information and official source link.
- Warning titles have a yellow exclamation triangle on both sides.
  Watches, advisories and statements do not. The warning title text is neutral;
  the 3-pixel outline uses published NWS colors, when available.
- Source attribution uses the full NOAA and NWS names.

## Independent embed URLs
Keep internal tabs by using the existing URL, or use one of these addresses
for a separate native Experience Builder tab's Embed widget:
- Flood Warning: https://depicted-maps.github.io/NOAA-Alert-Viewer/?theme=dark&tab=flood&nav=off
- Reports: https://depicted-maps.github.io/NOAA-Alert-Viewer/?theme=dark&tab=reports&nav=off
- Observations: https://depicted-maps.github.io/NOAA-Alert-Viewer/?theme=dark&tab=observations&nav=off
- All Alerts: https://depicted-maps.github.io/NOAA-Alert-Viewer/?theme=dark&tab=alerts&nav=off

Remove nav=off to keep the internal navigation visible. The tab parameter
selects the initial display only. Independent embeds are not cross-iframe
navigation controls. Build any external navigation in Experience Builder
using the appropriate host layout or separate views.

## Data and scope
- **Active alerts:** NWS /alerts/active?area=RI,CT and
  /alerts/active?zone=ANZ235,ANZ236,ANZ237,ANZ256,ANZ332.
  The default Flood Warning (RI ONLY) tab includes inland Flood Warning and
  Flash Flood Warning products that match both the watershed and a configured
  Rhode Island UGC county/forecast-zone code. Coastal and lakeshore products,
  watches, advisories, statements, other hazards, Connecticut warnings and
  uncertain-location records remain accessible via All Alerts. The latter
  includes all active actual event types returned by the configured feeds,
  not a national collection. No result is an all-clear.
- **Alert lifecycle:** First deduplicate exact CAP message identifiers across both
  feeds. A newer actual Alert/Update/Cancel with official CAP references supersedes
  the earlier referenced messages. Apply this before filtering by type and geography.
  As a conservative fallback, compare a single operational VTEC event (office,
  phenomenon, significance, tracking number and UTC issuance year) only within
  identical complete UGC area sets and H-VTEC river identifiers, where supplied.
  Never merge on event name alone, and retain tied or distinct geographic segments.
  CAP references handle changes to alert coverage and can span calendar years;
  the fallback deliberately does not infer event identity across a year boundary.
  Cancelled, wholly cancelled/upgraded VTEC records and messages past expiry or
  event end are not shown as active. The fallback does not infer supersession
  for unlinked messages with changed geographic segments or multiple VTEC codes.
  Known superseded message IDs are remembered for the browser session for 14 days
  to guard against stale-source resurrection. Unresolved links or missing event
  identifiers are retained rather than guessed. Active cards are sorted Rhode Island first, Connecticut next, and others last,
  then newest first within each group.
  An explicitly selected ?alert=<encoded official NWS alert URL or URN> opens the
  specified message, possibly historical, independently of location or event type.
  Historical and non-actual selected messages remain explicitly identified.
  Sources: https://www.weather.gov/media/alert/CAP_v12_guide_05-16-2017.pdf
  and https://www.weather.gov/media/alert/CAP_v12_guide_03-07-2017.pdf
- **Color standard:** https://www.weather.gov/help-map/ (published hazard
  color table). Known opaque official RGB values are used exclusively for
  three-pixel card outlines. Products without an opaque published color
  receive the neutral border. All cards remain transparent; warnings have
  matching yellow exclamation-triangle symbols, not severity-based fills.
  ArcGIS scene symbology is separate and is not edited or synchronized here.
- **Watershed:** default is USGS WBD HUC8 01100007 (Pawcatuck River).
  Geometry downloaded as WGS84 GeoJSON from USGS National Map WBD MapServer/4,
  exact geographic polygon (not the 1-ft DEM). Query:
  https://hydro-wfs.nationalmap.gov/arcgis/rest/services/wbd/MapServer/4/query?where=huc8%3D%2701100007%27&outFields=huc8%2Cname&returnGeometry=true&outSR=4326&f=geojson
  WBD and NWS geometries are geographic, local, non-antimeridian. Spatial polygon
  intersection includes boundary contact and holes. For an alert with usable geometry,
  that geometry controls inclusion. For alerts without usable geometry, official UGC
  codes are matched against counties and forecast/fire zones intersecting the boundary:
  CTC011, CTC015, RIC003, RIC009, CTZ004, CTZ008, CTZ012, RIZ003, RIZ004, RIZ006.
  These were verified against NWS reference-map geometries, not inferred from names.
  Zone-wide warnings can relate to areas outside the basin; they are labeled
  as zone overlap in View Details. The default RI tab additionally requires
  RIC003, RIC009, RIZ003, RIZ004 or RIZ006. The geographic test is the existing
  full watershed intersection (or verified overlapping zone), plus official
  Rhode Island UGC membership. This is a screening method, not a geometric
  intersection with an independently clipped Rhode Island portion of the basin.
  For cross-state polygons the exact RI-side intersection is not certified.
  An alert with no required Rhode Island geocode is not promoted into the
  RI-only tab; see All Alerts for all regional records. Geographic uncertainty
  and the HUC number are documented under View Details.
  The All Alerts tab covers RI/CT land and the five selected marine zones;
  marine alerts are intentionally not restricted to the watershed.
  Reference service:
  https://mapservices.weather.noaa.gov/static/rest/services/nws_reference_maps/nws_reference_map/MapServer
- **Storm reports:** official NWS Local Storm Reports MapServer/2 (last 72h) queried by
  basin envelope and then exact point-in-polygon. Select rolling 24, 48 or 72h by event
  time. Numeric/magnitude units shown verbatim when provided; reports include flooding,
  wind damage, snow, rainfall, hail, etc., as actually submitted. Report remarks can
  contain road closures or impacts but are preliminary and do not establish current
  conditions. No results does not mean no damage. Source:
  https://mapservices.weather.noaa.gov/vector/rest/services/obs/nws_local_storm_reports/MapServer
- **Observations:** nine selected station IDs from the NWS station catalog whose
  published coordinates intersect the basin. Latest wind/gust, precipitation (1h/3h/6h)
  shown only if supplied in supported units, converted to mph/inches. Some stations
  report no values and others may be stale/offline. For ASOS only, if structured gust
  is missing, measured gust in a matching official raw METAR group is used and labeled.
  No rolling-24-hour rainfall inferred from overlapping accumulations. No claim to
  cover every station or observed peak. Age >3h flagged stale. Public Information
  Statements from BOX and OKX, available list entries in last 72h, are selectable
  and loaded on demand. Their full office-wide text can contain observed precipitation,
  wind and snowfall reports, but is not parsed as watershed-specific data. 
  The Precipitation section shows Rainfall — View details year-round; Snowfall —
  View details is shown November 1 through April 30, hidden beginning May 1 in
  America/New_York. This does not suppress genuine weather reports.
  Gridded rainfall/snowfall are linked to official MRMS/NOHRSC analyses, not sampled
  or averaged here; no numeric basin rainfall/snowfall estimate yet. Source:
  https://www.weather.gov/documentation/services-web-api
  https://mapservices.weather.noaa.gov/raster/rest/services/obs/mrms_qpe/ImageServer
  https://www.nohrsc.noaa.gov/snowfall/

## Operation
Active alerts refresh every 5 minutes; storm reports refresh when visible and at the
same interval. Observations refresh when entering the tab or pressing Refresh, so
reading an expanded statement is not interrupted automatically. Local time displayed
in America/New_York. Keep the source disclaimers visible. Selected-message mode and regional coverage are independent. Geography can change; revalidate the UGC overlay and station
inventory periodically. Public APIs may return incomplete data, timeout, or change
schemas. Stale alert-source data is retained and labeled after a feed failure; other
tabs show explicit failure messages. The viewer supplements rather than replaces
official emergency warnings, instructions and emergency management channels.

## Validation
Version 1.5.0 retains message replacement, cancellation, expiration,
station, storm report, and seasonal precipitation logic from v1.4.1.
The JavaScript syntax and synthetic DOM/feed regression tests passed: default
RI warning tab; RI/CT ranking; broad regional event types; CAP update replacement;
expired and non-actual message exclusion; source failure with stale timestamp
and preserved records; direct tab URLs and hidden navigation; selected-message
mode; warning-only icon use; transparent cards; official known color mapping;
CSS rules for the new heading and separator.

The local browser executable was unavailable, so a rendered browser check,
live NWS response check and actual Experience Builder iframe layout test remain
to be performed after deployment. No live alert data is embedded in this package.


## Version 1.5.2

Dark mode defaults to navy with white text; use `?theme=light` for light mode. Decorative warning triangles removed; alert outlines and compact double rules retained. Live embed rendering remains to be verified.
