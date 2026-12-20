"""Generate PLACEHOLDER data (fictional). Never used once real data is in data/processed/.
All numbers here are made up for UI testing and are clearly labelled PLACEHOLDER in the app."""
import csv, json, random, pathlib
ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "placeholder"
OUT.mkdir(parents=True, exist_ok=True)
# name, specialty, non_nabh(Y), nabh(Y)  -- FICTIONAL values
ITEMS = [
 ("Consultation OPD", "general_medicine", 350, 350),
 ("Complete blood count (CBC)", "laboratory", 150, 170),
 ("Blood sugar fasting", "laboratory", 40, 45),
 ("HbA1c", "laboratory", 280, 320),
 ("Lipid profile", "laboratory", 250, 290),
 ("Liver function test (LFT)", "laboratory", 300, 340),
 ("Kidney function test (KFT)", "laboratory", 280, 320),
 ("Serum creatinine", "laboratory", 90, 100),
 ("Urine routine examination", "laboratory", 60, 70),
 ("Prothrombin time (PT/INR)", "laboratory", 180, 200),
 ("ECG", "cardiology", 100, 115),
 ("2D Echocardiography", "cardiology", 1500, 1700),
 ("X-ray chest PA view", "radiology", 180, 200),
 ("X-ray knee AP and lateral", "radiology", 250, 290),
 ("Ultrasound abdomen", "radiology", 700, 800),
 ("CT scan head plain", "radiology", 1600, 1850),
 ("MRI knee", "radiology", 3500, 4000),
 ("Physiotherapy per session", "physiotherapy", 120, 140),
 ("Total knee replacement", "orthopaedics", 80000, 92000),
 ("Total hip replacement", "orthopaedics", 85000, 97000),
 ("Arthroscopic knee surgery", "orthopaedics", 30000, 34500),
 ("Cataract surgery phacoemulsification with foldable IOL", "ophthalmology", 18000, 20700),
 ("Laparoscopic cholecystectomy", "general_surgery", 28000, 32200),
 ("Laparoscopic appendicectomy", "general_surgery", 22000, 25300),
 ("Inguinal hernia repair with mesh", "general_surgery", 20000, 23000),
 ("Normal delivery", "obgyn", 12000, 13800),
 ("Caesarean section", "obgyn", 22000, 25300),
 ("Abdominal hysterectomy", "obgyn", 26000, 29900),
 ("Coronary angiography", "cardiology", 9000, 10350),
 ("PTCA single stent (excluding stent cost)", "cardiology", 60000, 69000),
 ("Haemodialysis per session", "nephrology", 1500, 1725),
 ("Transurethral resection of prostate TURP", "urology", 25000, 28750),
 ("Percutaneous nephrolithotomy PCNL", "urology", 30000, 34500),
 ("Tonsillectomy", "ent", 12000, 13800),
 ("Anaesthesia charges general", "anaesthesia", 3000, 3450),
 ("Dressing minor", "general_surgery", 150, 175),
 ("Injection intramuscular", "general_medicine", 50, 55),
 ("ICU per day", "critical_care", 5000, 5750),
]
rows = []
for i, (name, sp, nn, nb) in enumerate(ITEMS, 1):
    for tier, f in (("Y", 1.0), ("Z", 0.9)):
        rows.append({"code": f"PH-{i:03d}", "name": name, "specialty": sp, "tier": tier,
                     "nabh_rate": round(nb * f), "non_nabh_rate": round(nn * f), "page": "", "source": "PLACEHOLDER (fictional)"})
with open(OUT / "cghs_rates.csv", "w", newline="") as fh:
    w = csv.DictWriter(fh, fieldnames=list(rows[0].keys())); w.writeheader(); w.writerows(rows)

cities = json.loads((ROOT / "data" / "cities.json").read_text())["cities"]
random.seed(7)
SPEC = ["general_medicine", "orthopaedics", "cardiology", "ophthalmology", "ent", "obgyn", "paediatrics",
        "general_surgery", "urology", "nephrology", "neurology", "dermatology", "psychiatry"]
hosp = []
n = 0
for c in cities:
    k = 5 if c["id"] in ("bhopal", "indore") else 3
    for j in range(k):
        n += 1
        cat = ["government", "private_nabh", "private_non_nabh"][j % 3]
        specs = sorted(set(random.sample(SPEC, 6 if cat != "private_non_nabh" else 4) + ["general_medicine"] + (["orthopaedics"] if j < 3 else [])))
        hosp.append({"id": f"ph-{n:02d}", "name": f"Sample Hospital {chr(64 + j + 1)} – {c['name_en']} (placeholder)",
                     "city": c["id"], "district": c["name_en"],
                     "lat": round(c["lat"] + random.uniform(-0.04, 0.04), 5), "lon": round(c["lon"] + random.uniform(-0.04, 0.04), 5),
                     "category": cat, "specialties": ";".join(specs), "emergency_24x7": "yes" if j != 2 else "no",
                     "nabh": "Not available", "phone": "Not available", "address": "Not available",
                     "source": "PLACEHOLDER (fictional)"})
with open(OUT / "hospitals.csv", "w", newline="") as fh:
    w = csv.DictWriter(fh, fieldnames=list(hosp[0].keys())); w.writeheader(); w.writerows(hosp)
print(len(rows), "rate rows,", len(hosp), "hospitals")
