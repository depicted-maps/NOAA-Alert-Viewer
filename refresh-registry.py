"""Manual identity refresh. Never run inside the public web page.
Uses the public feature layer and official NWPS IDs; aborts on HTTP failures
other than a confirmed USGS 404. Does not edit the feature service or GitHub.
"""
import argparse, concurrent.futures, datetime, json, math, os, pathlib, re, tempfile, urllib.error, urllib.parse, urllib.request
SERVICE = "https://services5.arcgis.com/NxeeqH1IK7OVfjPU/arcgis/rest/services/DEMO___StreamGaugesLive/FeatureServer/2"
NWPS = "https://api.water.noaa.gov/nwps/v1/gauges"
STATES = {"CT", "MA", "RI", "NH", "ME", "VT", "NY", "NJ"}
CURATED_ALIASES = {
    "WODR1": ["Pawcatuck River at Wood River Junction"],
    "STVC3": ["Housatonic River at Stevenson Dam"],
    "JCYC3": ["Quinebaug River near Jewett City"],
}
def get_json(url):
    request = urllib.request.Request(url, headers={"User-Agent": "depicted-maps NOAA Alert Viewer registry verification", "Accept": "application/json"})
    with urllib.request.urlopen(request, timeout=90) as response:
        value = json.load(response)
    if not isinstance(value, dict) or "error" in value:
        raise ValueError(f"Invalid service response: {url}")
    return value
def query(**parameters):
    return get_json(SERVICE + "/query?" + urllib.parse.urlencode({"f": "json", **parameters}))
def inventory():
    count = query(where="1=1", returnCountOnly="true")["count"]
    features = []
    while len(features) < count:
        data = query(where="1=1", outFields="stationid,org,name,governing_location,Alert_Timeline_URL,Public_Name", returnGeometry="true", outSR=4326,
                     orderByFields="OBJECTID ASC", resultOffset=len(features), resultRecordCount=1000)
        batch = data["features"]
        if not batch:
            raise RuntimeError("Incomplete feature-service pagination")
        features.extend(batch)
    if len(features) != count:
        raise RuntimeError("Inventory count changed while reading")
    return features
def point(p):
    return {"lid": p["lid"], "name": p["name"], "state": p.get("state", {}).get("abbreviation"),
            "wfo": p.get("wfo", {}).get("abbreviation"), "lat": p.get("latitude"), "lon": p.get("longitude"), "aliases": []}
def distance_km(y, x, Y, X):
    if None in [y, x, Y, X]:
        return None
    a = math.sin(math.radians(Y-y)/2)**2 + math.cos(math.radians(y))*math.cos(math.radians(Y))*math.sin(math.radians(X-x)/2)**2
    return round(6371*2*math.asin(min(1, math.sqrt(a))), 4)
def fetch_metadata(f, fixtures=None):
    a = f["attributes"]
    sid, org = a["stationid"], a["org"]
    if org == "NOAA" and re.fullmatch(r"NWS[A-Z0-9]{5}", sid):
        identifier, folder = sid[3:], "metadata"
    elif org == "USGS" and re.fullmatch(r"US\d+", sid):
        identifier, folder = sid[2:], "usgs"
    else:
        raise ValueError(f"Unexpected station ID or organization: {sid}, {org}")
    if fixtures:
        p = json.loads((fixtures/folder/(identifier+".json")).read_text())
    else:
        try:
            p = get_json(NWPS+"/"+urllib.parse.quote(identifier, safe=""))
        except urllib.error.HTTPError as exc:
            if org == "USGS" and exc.code == 404:
                p = {"result": "not_found", "http": 404}
            else:
                raise
    if p.get("result") != "not_found":
        if not p.get("lid") or (org == "NOAA" and p["lid"] != identifier) or (org == "USGS" and p.get("usgsId") != identifier):
            raise ValueError(f"NOAA identity mismatch: {sid}")
    elif org != "USGS" or p.get("http") != 404:
        raise ValueError(f"Unverified station: {sid}")
    return f, p
def build(features, catalog, fixtures=None):
    if not features or not catalog:
        raise ValueError("Empty inventory or catalog")
    if len({f["attributes"]["stationid"] for f in features}) != len(features):
        raise ValueError("Duplicate inventory station IDs")
    points = {p["lid"]: point(p) for p in catalog if p.get("state", {}).get("abbreviation") in STATES}
    stations = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as executor:
        for f, p in executor.map(lambda x: fetch_metadata(x, fixtures), features):
            a = f["attributes"]; sid, org, state = a["stationid"], a["org"], a["governing_location"].split(",")[0]
            if state not in STATES:
                raise ValueError(f"Station outside the configured alert region: {sid} {state}")
            lon, lat = f["geometry"]["x"], f["geometry"]["y"]
            if not (-180 <= lon <= 180 and -90 <= lat <= 90):
                raise ValueError(f"Invalid coordinates: {sid}")
            lid = p.get("lid"); offset = distance_km(lat, lon, p.get("latitude"), p.get("longitude"))
            if lid:
                if offset is None or offset >= 1:
                    raise ValueError(f"Review coordinate discrepancy before publishing: {sid}, {offset} km")
                points[lid] = points.get(lid, point(p))
                points[lid].update({k: v for k,v in point(p).items() if k != "aliases" and v is not None})
            url = a["Alert_Timeline_URL"]
            parsed = urllib.parse.urlparse(url)
            val = urllib.parse.parse_qs(parsed.query).get("gauge", [""])[0]
            if parsed.netloc != "depicted-maps.github.io" or parsed.path != "/NOAA-Alert-Viewer/" or val not in {sid, lid}:
                raise ValueError(f"Unexpected existing timeline URL: {sid}, {url}")
            stations.append({"publicName": a.get("Public_Name"), "id": sid, "org": org, "name": a["name"], "state":state, "lid":lid,
                             "mapping":"verified" if lid else "not_found", "lat":lat, "lon":lon,
                             "offsetKm":offset, "inventoryUrl":url, "nwpsUSGS":p.get("usgsId")})
    for lid, aliases in CURATED_ALIASES.items():
        if lid not in points:
            raise ValueError(f"Curated alias requires review: {lid}")
        points[lid]["aliases"].extend(aliases)
    return {"schema":1,"generatedUtc":datetime.datetime.now(datetime.timezone.utc).isoformat(),
            "source":SERVICE,"metadataSource":NWPS,"stations":stations,"points":list(points.values()),
            "displayNamesSource":"ArcGIS DEMO___StreamGaugesLive/FeatureServer/2: Public_Name",
            "displayNamesDate":datetime.datetime.now(datetime.timezone.utc).date().isoformat()}
def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--output",type=pathlib.Path,default=pathlib.Path(__file__).resolve().parent/"gauge-registry.json")
    ap.add_argument("--fixtures",type=pathlib.Path,help="Optional independently collected verification input folder for offline reproduction")
    args=ap.parse_args()
    if args.fixtures:
        features=json.loads((args.fixtures/"inventory.json").read_text())["features"]
        catalog=json.loads((args.fixtures/"nwpsCatalog.json").read_text())["gauges"]
    else:
        features=inventory();catalog=get_json(NWPS)["gauges"]
    registry=build(features,catalog,args.fixtures)
    args.output.parent.mkdir(parents=True,exist_ok=True)
    fd,temp=tempfile.mkstemp(dir=args.output.parent,prefix=".registry-",suffix=".json")
    try:
        with os.fdopen(fd,"w",encoding="utf-8") as stream:json.dump(registry,stream,separators=(",",":"),ensure_ascii=False);stream.write("\n")
        os.replace(temp,args.output)
    finally:
        if os.path.exists(temp):os.unlink(temp)
    print(f"Validated {len(registry['stations'])} inventory records; wrote {args.output}. Review new IDs and rerun tests before deployment.")
if __name__=="__main__":main()
