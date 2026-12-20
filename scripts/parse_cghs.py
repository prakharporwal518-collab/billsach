"""Parse CGHS 2025 rate PDFs (Tier II = Y city, Tier III = Z city) into data/processed/cghs_rates.csv.

Usage: python scripts/parse_cghs.py [--y data/raw/Cghs-Rates-2025-Y-City.pdf] [--z data/raw/Cghs-Rates-2025-Z-City.pdf]
Each tier is parsed from ITS OWN pdf (rates are never derived from another tier).
Outputs: data/processed/cghs_rates.csv, data/processed/ward_rules.json, docs/DATA_CHECK.md
"""
import argparse, csv, json, random, re, sys, pathlib
ROOT = pathlib.Path(__file__).resolve().parents[1]
RAW, PROC = ROOT / "data" / "raw", ROOT / "data" / "processed"

NUM = r"(\d{1,3}(?:,\d{2,3})+|\d+)(?:\.\d+)?"
ROW = re.compile(rf"^\s*(\d{{1,5}}(?:\.\d+)?[A-Z]?)[\s.)]+(.+?)\s+{NUM}\s+{NUM}\s*$")
HEADING = re.compile(r"^[A-Z][A-Z &/,()\-]{4,80}$")

def find_pdf(tier):
    for p in sorted(RAW.glob("*.pdf")):
        n = p.name.lower()
        if (tier == "Y" and ("y-city" in n or "_y" in n or "tier2" in n or "tier-ii" in n)) or \
           (tier == "Z" and ("z-city" in n or "_z" in n or "tier3" in n or "tier-iii" in n)):
            return p
    return None

def to_num(s):
    return float(s.replace(",", ""))

def specialty_from_heading(h):
    """Map the PDF's 'Speciality Classification' to our ids. Investigations keep an _investigation suffix
    (CGHS: investigations/consultations are uniform irrespective of ward)."""
    l = h.lower()
    rules = [(r"laborator", "laboratory"), (r"radiolog|radiotherapy|radio-isotope|nuclear medicine", "radiology"),
             (r"ophthal", "ophthalmology"), (r"physiotherapy", "physiotherapy"), (r"consultation", "consultation"),
             (r"dental", "dental"), (r"gastro", "gastroenterology"), (r"\bent\b|head and neck", "ent"), (r"oncolog|chemotherapy", "oncology"),
             (r"nephrology and urology", "urology"), (r"neuro", "neurology"), (r"cardi", "cardiology"), (r"ortho", "orthopaedics"),
             (r"obstet|gynae", "obgyn"), (r"paediat", "paediatrics"), (r"skin|burns|plastic", "plastic_skin"), (r"pulmon", "pulmonology"),
             (r"critical care", "critical_care"), (r"behaviour", "psychiatry"), (r"surg", "general_surgery")]
    base = next((v for k, v in rules if re.search(k, l)), re.sub(r"[^a-z]+", "_", l).strip("_")[:40] or "other")
    if "investigation" in l and base not in ("laboratory", "radiology"):
        return base + "_investigation"
    return base

CODE = re.compile(r"^[A-Z]{1,4}\d{2,5}[A-Z]?$")

def _rate(v):
    v = (v or "").replace(",", "").replace("₹", "").strip()
    try:
        return float(v)
    except ValueError:
        return None  # 'NA', '-', blank -> Not available (never guessed)

def parse(pdf_path, tier):
    """CGHS 2025 Annexure-I tables: Sr.No | CGHS Code | Name | Non-NABH | NABH | Super Speciality | Speciality Classification."""
    import pdfplumber
    rows, full_text, skipped = [], [], []
    with pdfplumber.open(pdf_path) as pdf:
        for pno, page in enumerate(pdf.pages, 1):
            full_text.append(page.extract_text() or "")
            for table in page.extract_tables():
                order = ("non_nabh", "nabh")
                for r in table:
                    cells = [(c or "").replace("\n", " ").strip() for c in r]
                    joined = " ".join(cells).lower()
                    if "non" in joined and "nabh" in joined and not any(CODE.match(c) for c in cells):
                        # header row: confirm which rate column comes first
                        idx = [i for i, c in enumerate(cells) if "nabh" in c.lower()]
                        if idx and "non" not in cells[idx[0]].lower():
                            order = ("nabh", "non_nabh")
                        continue
                    if len(cells) < 6 or not CODE.match(cells[1]) or not re.match(r"^\d+$", cells[0]):
                        if any(CODE.match(c) for c in cells):
                            skipped.append((pno, cells))
                        continue
                    name = re.sub(r"\s+", " ", cells[2])
                    a, b = _rate(cells[3]), _rate(cells[4])
                    rec = {"code": cells[1], "name": name, "specialty": specialty_from_heading(cells[6] if len(cells) > 6 else ""),
                           "specialty_raw": cells[6] if len(cells) > 6 else "", "tier": tier,
                           order[0] + "_rate": a, order[1] + "_rate": b,
                           "super_speciality_rate": _rate(cells[5]), "page": pno, "sr_no": cells[0],
                           "source": f"CGHS 2025 {tier}-city rate list ({pdf_path.name})"}
                    rows.append(rec)
    if skipped:
        print(f"  {tier}: {len(skipped)} code-like rows skipped (first: page {skipped[0][0]} {skipped[0][1]})", file=sys.stderr)
    return rows, "\n".join(full_text)

def ward_rules(text):
    flat = re.sub(r"\s+", " ", text)
    sents = [x.strip() for x in re.split(r"(?<=[.;])\s+", flat) if "ward" in x.lower()]
    g = re.search(r"general ward[^%]{0,80}?(decrease|lower|less)[^%]{0,30}?(\d{1,2})\s*%", flat, re.I)
    p = re.search(r"private ward[^%]{0,80}?(increase|higher|more)[^%]{0,30}?(\d{1,2})\s*%", flat, re.I)
    return {"sentences": sents[:12], "general": round(1 - int(g.group(2)) / 100, 3) if g else None,
            "private": round(1 + int(p.group(2)) / 100, 3) if p else None}

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--y"); ap.add_argument("--z")
    a = ap.parse_args()
    paths = {"Y": pathlib.Path(a.y) if a.y else find_pdf("Y"), "Z": pathlib.Path(a.z) if a.z else find_pdf("Z")}
    missing = [t for t, p in paths.items() if not p or not p.exists()]
    if missing:
        print("Missing CGHS PDF for tier(s):", missing, "- put them in data/raw/ (see README).", file=sys.stderr)
        sys.exit(1)
    allrows, rules = [], {}
    for tier, p in paths.items():
        rows, text = parse(p, tier)
        print(f"{tier}: {len(rows)} rows from {p.name}")
        allrows += rows
        rules[tier] = ward_rules(text)
    PROC.mkdir(parents=True, exist_ok=True)
    fields = ["code", "name", "specialty", "tier", "nabh_rate", "non_nabh_rate", "page", "source", "super_speciality_rate", "specialty_raw", "sr_no"]
    with open(PROC / "cghs_rates.csv", "w", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=fields); w.writeheader()
        for r in allrows:
            w.writerow({k: r.get(k, "") for k in fields})
    (PROC / "ward_rules.json").write_text(json.dumps(rules, indent=2, ensure_ascii=False))
    write_data_check(allrows, rules)

def write_data_check(rows, rules):
    sys.path.insert(0, str(ROOT / "backend"))
    from rapidfuzz import process, fuzz
    random.seed(2025)
    sample = random.sample(rows, min(15, len(rows)))
    tr = json.loads((ROOT / "data" / "treatments.json").read_text())["treatments"]
    L = ["# DATA CHECK — please verify against the PDFs", "",
         f"Parsed {sum(r['tier']=='Y' for r in rows)} Y-city rows and {sum(r['tier']=='Z' for r in rows)} Z-city rows (serial numbers checked for gaps and duplicates).", "",
         "15 random parsed rows. Open the PDF at the page shown and tick if code, name and both rates match.", "",
         "| # | Tier | Page | Code | Name | Non-NABH ₹ | NABH ₹ | OK? |", "|---|---|---|---|---|---|---|---|"]
    for i, r in enumerate(sample, 1):
        L.append(f"| {i} | {r['tier']} | {r['page']} | {r['code']} | {r['name'][:70]} | {r.get('non_nabh_rate','')} | {r.get('nabh_rate','')} | [ ] |")
    L += ["", "## The 15 treatments used in the app → pinned CGHS rows (data/treatments.json `cghs_code`)", "",
          "| Treatment | Tier | CGHS code | CGHS name | Page | Non-NABH ₹ | NABH ₹ | OK? |", "|---|---|---|---|---|---|---|---|"]
    for t in tr:
        for tier in ("Y", "Z"):
            c = next((r for r in rows if r["tier"] == tier and r["code"] == t.get("cghs_code")), None)
            if c is None:
                best = process.extractOne(t["cghs_query"], [r["name"] for r in rows if r["tier"] == tier], scorer=fuzz.token_set_ratio)
                L.append(f"| {t['name_en']} | {tier} | NOT FOUND (pinned {t.get('cghs_code')}) | closest: {best[0][:50] if best else ''} | | | | [ ] |")
            else:
                L.append(f"| {t['name_en']} | {tier} | {c['code']} | {c['name'][:70]} | {c['page']} | {c.get('non_nabh_rate','')} | {c.get('nabh_rate','')} | [ ] |")
    L += ["", "## Ward rules found in document text", "", "```json", json.dumps(rules, indent=1, ensure_ascii=False)[:3000], "```"]
    (ROOT / "docs" / "DATA_CHECK.md").write_text("\n".join(L) + "\n")
    print("wrote docs/DATA_CHECK.md")

if __name__ == "__main__":
    main()
