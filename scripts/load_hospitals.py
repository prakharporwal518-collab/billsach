"""Filter the National Hospital Directory CSV (data.gov.in / AIKosh) to our five districts.
Usage: python scripts/load_hospitals.py data/raw/<file>.csv  -> data/processed/hospitals.csv
Only fields present in the source are kept; anything missing is written as 'Not available'. Nothing is invented."""
import csv, re, sys, pathlib
ROOT = pathlib.Path(__file__).resolve().parents[1]
DISTRICTS = {"bhopal": "bhopal", "indore": "indore", "sehore": "sehore", "vidisha": "vidisha", "raisen": "raisen"}
SPEC_KW = {"ortho": "orthopaedics", "cardio": "cardiology", "ophthal": "ophthalmology", "eye": "ophthalmology", "ent": "ent",
           "gyn": "obgyn", "obst": "obgyn", "paed": "paediatrics", "pediat": "paediatrics", "surg": "general_surgery",
           "uro": "urology", "nephro": "nephrology", "neuro": "neurology", "derma": "dermatology", "skin": "dermatology",
           "psych": "psychiatry", "medicine": "general_medicine"}

def col(row, *names):
    for k in row:
        kk = re.sub(r"[^a-z]", "", k.lower())
        for n in names:
            if n in kk:
                v = (row[k] or "").strip()
                if v and v.lower() not in ("na", "n/a", "0", "nil", "-"):
                    return v
    return ""

def main(path):
    out = []
    with open(path, newline="", encoding="utf-8", errors="ignore") as fh:
        for i, r in enumerate(csv.DictReader(fh)):
            d = col(r, "district").lower()
            city = next((v for k, v in DISTRICTS.items() if k in d), None)
            st = col(r, "state").lower()
            if not city or (st and "madhya" not in st):
                continue
            coords = col(r, "locationcoordinates", "coordinates")
            m = re.findall(r"-?\d+\.\d+", coords)
            if len(m) < 2:
                continue  # no location -> cannot map; skipped (not invented)
            lat, lon = float(m[0]), float(m[1])
            cat_raw = col(r, "hospitalcategory", "category").lower()
            cat = "government" if any(x in cat_raw for x in ("gov", "public", "district", "chc", "phc")) else ("private_non_nabh" if cat_raw else "Not available")
            acc = col(r, "accreditation")
            if cat == "private_non_nabh" and "nabh" in acc.lower():
                cat = "private_nabh"
            spec_raw = (col(r, "specialties", "speciality") + " " + col(r, "discipline")).lower()
            specs = sorted({v for k, v in SPEC_KW.items() if k in spec_raw})
            em = col(r, "emergencyservices", "emergency").lower()
            out.append({"id": f"nhd-{i}", "name": col(r, "hospitalname", "name"), "city": city, "district": city.title(),
                        "lat": lat, "lon": lon, "category": cat, "specialties": ";".join(specs),
                        "emergency_24x7": "yes" if "24" in em or em == "yes" else ("Not available" if not em else "no"),
                        "nabh": acc or "Not available", "phone": col(r, "telephone", "mobile") or "Not available",
                        "address": col(r, "addressoriginal", "address") or "Not available",
                        "source": f"National Hospital Directory ({pathlib.Path(path).name})"})
    (ROOT / "data" / "processed").mkdir(parents=True, exist_ok=True)
    with open(ROOT / "data" / "processed" / "hospitals.csv", "w", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=list(out[0].keys()) if out else ["id"]); w.writeheader(); w.writerows(out)
    print(len(out), "hospitals in our 5 districts")

if __name__ == "__main__":
    main(sys.argv[1])
