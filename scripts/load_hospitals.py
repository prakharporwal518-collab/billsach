"""Filter the National Hospital Directory CSV (data.gov.in / AIKosh) to our five districts.
Usage: python scripts/load_hospitals.py data/raw/<file>.csv  -> data/processed/hospitals.csv
Only fields present in the source are kept; anything missing is written as 'Not available'. Nothing is invented.
Rows are skipped (and counted) when they have no usable coordinates, coordinates far outside their district,
or are exact duplicates."""
import csv, json, math, re, sys, pathlib
from collections import Counter
ROOT = pathlib.Path(__file__).resolve().parents[1]
CITIES = {c["id"]: c for c in json.loads((ROOT / "data" / "cities.json").read_text())["cities"]}
MAX_KM = 80  # a hospital listed in a district but mapped further than this from its centre has bad coordinates
SPEC_KW = {"ortho": "orthopaedics", "cardio": "cardiology", "ophthal": "ophthalmology", "eye": "ophthalmology", "ent": "ent",
           "e.n.t": "ent", "gyn": "obgyn", "obst": "obgyn", "paed": "paediatrics", "pediat": "paediatrics", "surg": "general_surgery",
           "uro": "urology", "nephro": "nephrology", "dialysis": "nephrology", "neuro": "neurology", "derma": "dermatology",
           "skin": "dermatology", "psych": "psychiatry", "medicine": "general_medicine"}
BLANK = ("", "na", "n/a", "0", "nil", "-", "null", "none", "not available")

def norm(k):
    return re.sub(r"[^a-z]", "", (k or "").lower())

def col(row, *names):
    """First non-blank value, trying names in priority order: exact column name first, then prefix."""
    keys = {norm(k): k for k in row}
    for n in names:
        for match in ([k for nk, k in keys.items() if nk == n], [k for nk, k in keys.items() if nk.startswith(n)]):
            for k in match:
                v = (row[k] or "").strip()
                if v.lower() not in BLANK:
                    return v
    return ""

def km(a, b, c, d):
    p = math.pi / 180
    h = math.sin((c - a) * p / 2) ** 2 + math.cos(a * p) * math.cos(c * p) * math.sin((d - b) * p / 2) ** 2
    return 12742 * math.asin(math.sqrt(h))

def category(cat_raw, acc):
    c = cat_raw.lower()
    if any(x in c for x in ("gov", "public", "district", "chc", "phc", "municipal", "railway", "army", "esi", "cghs")):
        return "government"
    if "priv" in c or "trust" in c or "charit" in c or "ngo" in c:
        # Accreditation blank does NOT mean non-NABH: keep it unstated rather than guess.
        return "private_nabh" if "nabh" in acc.lower() else "private_unstated"
    return "Not available"  # unknown -> no estimate is shown for it, never guessed

def convert(rows, source_name):
    out, skipped, seen = [], Counter(), set()
    for i, r in enumerate(rows):
        st = col(r, "state").lower()
        d = col(r, "district").lower()
        city = next((cid for cid in CITIES if cid in d), None)
        if not city or (st and "madhya" not in st):
            continue
        m = re.findall(r"-?\d+(?:\.\d+)?", col(r, "locationcoordinates", "coordinates", "location"))
        if len(m) < 2:
            skipped["no coordinates"] += 1; continue
        lat, lon = float(m[0]), float(m[1])
        if not (20 < lat < 27) and (20 < lon < 27):
            lat, lon = lon, lat  # some rows store lon,lat
        cc = CITIES[city]
        if km(lat, lon, cc["lat"], cc["lon"]) > MAX_KM:
            skipped["coordinates outside district"] += 1; continue
        name = col(r, "hospitalname", "name")
        if not name:
            skipped["no name"] += 1; continue
        key = (name.lower(), round(lat, 3), round(lon, 3))
        if key in seen:
            skipped["duplicate"] += 1; continue
        seen.add(key)
        acc = col(r, "accreditation")
        spec_raw = (col(r, "specialties", "speciality") + " " + col(r, "facilities")).lower()
        specs = sorted({v for k, v in SPEC_KW.items() if k in spec_raw})
        em = col(r, "emergencyservices").lower()
        out.append({"id": f"nhd-{col(r, 'srno') or i}", "name": name, "city": city, "district": cc["name_en"],
                    "lat": round(lat, 6), "lon": round(lon, 6), "category": category(col(r, "hospitalcategory", "category"), acc),
                    "specialties": ";".join(specs),
                    "emergency_24x7": "Not available" if not em else ("yes" if ("24" in em or em in ("yes", "y", "available")) else "no"),
                    "nabh": acc or "Not available",
                    "phone": col(r, "telephone", "mobilenumber", "emergencynum") or "Not available",
                    "address": col(r, "addressoriginalfirstline", "address") or "Not available",
                    "source": f"National Hospital Directory ({source_name})"})
    return out, skipped

def main(path):
    path = pathlib.Path(path)
    with open(path, newline="", encoding="utf-8-sig", errors="ignore") as fh:
        out, skipped = convert(list(csv.DictReader(fh)), path.name)
    if not out:
        sys.exit("No hospitals found for Bhopal/Indore/Sehore/Vidisha/Raisen. Check the file has State, District and "
                 "Location_Coordinates columns. Nothing was written.")
    dest = ROOT / "data" / "processed" / "hospitals.csv"
    dest.parent.mkdir(parents=True, exist_ok=True)
    with open(dest, "w", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=list(out[0].keys())); w.writeheader(); w.writerows(out)
    print(f"{len(out)} hospitals written to {dest.relative_to(ROOT)}")
    print("  by city:", dict(Counter(h["city"] for h in out)))
    print("  by category:", dict(Counter(h["category"] for h in out)))
    print("  with orthopaedics listed:", sum("orthopaedics" in h["specialties"] for h in out))
    for why, n in skipped.items():
        print(f"  skipped ({why}): {n}")

if __name__ == "__main__":
    main(sys.argv[1])
