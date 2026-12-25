# NOAA Alert Viewer v1.4.1
For the Wood–Pawcatuck Flood Aware page in ArcGIS Experience Builder.

## Deploy to GitHub Pages
Extract the archive. Upload the five files (including this updated README) to the
root of the existing public GitHub repository NOAA-Alert-Viewer, replacing the
previous files. Commit the changes to the Pages publishing branch (usually main).
The existing embed address stays the same:
https://depicted-maps.github.io/NOAA-Alert-Viewer/
Verify the Pages build in Actions, then reload the published viewer. No new
Experience Builder embed URL, keys, server-side processing, or npm installation
is required. This archive does not change the ArcGIS Web Scene, its symbology,
or its gauge layers.

## Version 1.4.1 — visual refinement
- The page canvas, alert cards, titles, Reports and Observations cards have
  transparent backgrounds. No navy page or card fill remains.
- Every flood alert has a continuous, fully opaque, exactly 3 CSS-pixel
  outline on all four sides in its published NWS RGB color. No black halo,
  shadow, colored fill, or title band. The alert name uses readable neutral
  lettering; the official color is reserved for the outline.
- Dark text is the default for the approved light dashboard surface.
  For a dark dashboard surface, optionally append ?theme=dark to the embed URL
  (or &theme=dark when a query string already exists). This switches the text
  and control palette only, and does not alter alert colors or fill.
  The actual background is determined by Experience Builder and the browser's
  iframe rendering. Configure the surrounding embed surface to match the chosen
  text palette; a cross-origin iframe cannot detect the parent's background.
- Existing geographic filtering, official alert colors, message replacement,
  five-minute refresh, Reports, Observations and seasonal precipitation behavior
  are unchanged.

## Version 1.4 (prior release)
- Restores the agreed watershed heading, compact tabs, simplified alert cards,
  and seasonal precipitation links. The uploaded GitHub repository archive
  contained the older version 1.2 source, so the version 1.3 changes have been
  reapplied.
- Active Alerts now shows only explicitly named flood products. Reports and
  Observations retain their broader weather context.
- Verified the 15 supported NWS colors against the official WatchesWarnings
  renderer and hazards-map table. Version 1.4.1 uses these colors exclusively
  as three-pixel outlines.
- Replaces older messages with their newest active versions; distinct events
  and separately issued active geographic segments are retained. Newest first.

## Data and scope
- **Active alerts:** NWS /alerts/active?area=RI,CT and
  /alerts/active?zone=ANZ235,ANZ236,ANZ237,ANZ256,ANZ332.
  The explicit allowlist consists of Flood Warning, Flood Watch, Flood Advisory,
  Flood Statement, Flash Flood Warning, Flash Flood Watch, Flash Flood Statement,
  and Coastal Flood and Lakeshore Flood Warning, Watch, Advisory and Statement.
  General weather alerts, including wind alerts, general Special Weather Statements,
  Hydrologic Outlooks, and separate storm-surge products, are not displayed in Alerts.
  This is a deliberately scoped flood viewer, not a comprehensive NWS alert service.
  No all-clear inference.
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
  identifiers are retained rather than guessed. Active cards are sorted newest first.
  An explicitly selected ?alert=<encoded official NWS alert URL or URN> opens the
  specified flood message, possibly historical, independently of location; a
  non-flood selection provides an official link rather than an active card.
  Sources: https://www.weather.gov/media/alert/CAP_v12_guide_05-16-2017.pdf
  and https://www.weather.gov/media/alert/CAP_v12_guide_03-07-2017.pdf
- **Color standard:** https://www.weather.gov/help-map/ matching the renderer at
  https://mapservices.weather.noaa.gov/eventdriven/rest/services/WWA/watch_warn_adv/FeatureServer/1?f=pjson
  (verified December 24, 2026). In particular Flash Flood Warning/Statement is
  #8B0000, Flood Warning/Statement is #00FF00, Flood Watch/Flash Flood Watch is
  #2E8B57, and Flood Advisory is #00FF7F. Alert borders use these exact official
  values with neutral lettering and no fill. The actual ArcGIS scene is separate;
  this viewer does not edit, draw, or synchronize the scene's warning polygons.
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
  Zone-wide warnings can relate to areas outside the basin; they are explicitly labeled
  as zone overlap. Unknown/malformed geography is retained rather than hidden and flagged.
  The regional toggle displays flood-only records from the RI/CT and nearby marine collections;
  marine offshore zones do not intersect the watershed. This toggle affects alerts only.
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
in America/New_York. Keep the source disclaimers visible. Selected alert and regional
mode are independent. Geography can change; revalidate the UGC overlay and station
inventory periodically. Public APIs may return incomplete data, timeout, or change
schemas. Stale alert-source data is retained and labeled after a feed failure; other
tabs show explicit failure messages. The viewer supplements rather than replaces
official emergency warnings, instructions and emergency management channels.

## Validation
Version 1.4.1 preserves the original lifecycle logic and spatial files. Checked
JavaScript syntax, exact official-color assignments, CSS rules for transparent
canvas/cards and four-sided 3-pixel outlines, responsive rules, and repeated
the lifecycle and seasonal regression tests. Browser rendering inside the
actual Experience Builder iframe still requires a deployed smoke test.

Tested version 1.4 with actual captured NOAA/NWS data on December 24, 2026 and
synthetic lifecycle regression cases, using a JavaScript DOM simulation. All 15
allowed colors matched the official WWA renderer exactly. The captured response
produced 10 watershed flood cards, including two distinct Flash Flood Warnings,
and 25 regional flood cards after filtering. Tested exact-ID deduplication, CAP
reference replacement, VTEC fallback, distinct event/zone/river segments,
equal-time messages, cancel/upgrade, expiry, non-flood and non-actual exclusion,
stale-source suppression of replaced messages, selected-message mode, and both
seasonal boundaries in Eastern time. The real GitHub Pages deployment and
Experience Builder rendering still require a smoke test.
