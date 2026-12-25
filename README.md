# NWS Weather Intelligence Viewer v1.2
For the Wood–Pawcatuck Flood Aware page in ArcGIS Experience Builder.

## Deploy to GitHub Pages
Extract this archive. Upload all four application files (index.html, spatial.js,
pawcatuck-huc8.geojson, nws-alert-types.json) to the root of the existing
NWS-Alert-Viewer repository; overwrite index.html and the taxonomy file if prompted.
The README is optional. GitHub Pages must be configured for the selected branch/root.
The existing embed URL remains https://depicted-maps.github.io/NWS-Alert-Viewer/
if that repository and Pages configuration are in use. No keys, server-side processing,
or npm installation required. The existing ?alert=<encoded NWS individual alert URL
or URN> mode is preserved and displays that alert independently of location.

## Data and scope
- **Active alerts:** NWS /alerts/active?area=RI,CT and /alerts/active?zone=ANZ235,ANZ236,
  ANZ237,ANZ256,ANZ332. All events are accepted, including Special Weather Statements,
  watches, warnings, advisories and other API alert categories. No event allowlist.
  Deduplicated by official ID, sorted by urgency, severity and issue time. The national
  alert API does not necessarily contain every forecast, outlook, or separate NWS text
  product. No all-clear inference.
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
  The regional toggle displays the full RI/CT and nearby marine alert collections;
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
Tested using actual captured NWS alert collections (37 unique regional alerts, 14
matched the watershed, including six polygon-based and eight zone-based matches).
Tested duplicate handling, partial alert source failure, empty feed, tabs, individual
alert link, official LSR fixture, station METAR gust fallback, and PNS listings with
a JavaScript DOM simulation. Verified live public data-service responses, including
Westerly airport latest observation and local storm report. Browser rendering and
GitHub Pages/Experience Builder embedding still require a real deployed smoke test.
