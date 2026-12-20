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
    h = h.lower()
    table = [("ortho", "orthopaedics"), ("ophthal", "ophthalmology"), ("eye", "ophthalmology"), ("ent", "ent"),
             ("cardi", "cardiology"), ("gynae", "obgyn"), ("obstet", "obgyn"), ("urolog", "urology"),
             ("nephro", "nephrology"), ("neuro", "neurology"), ("paediat", "paediatrics"), ("pediat", "paediatrics"),
             ("dermat", "dermatology"), ("psychi", "psychiatry"), ("radio", "radiology"), ("laborator", "laboratory"),
             ("patholog", "laboratory"), ("surg", "general_surgery"), ("dental", "dental"), ("physio", "physiotherapy")]
    for k, v in table:
        if k in h:
            return v
    return re.sub(r"[^a-z]+", "_", h).strip("_")[:40] or "other"

def parse(pdf_path, tier):
    import pdfplumber
    rows, full_text = [], []
    order = ("non_nabh", "nabh")  # CGHS lists normally print Non-NABH then NABH; verified per header below
    specialty = "other"
    with pdfplumber.open(pdf_path) as pdf:
        for pno, page in enumerate(pdf.pages, 1):
            text = page.extract_text() or ""
            full_text.append(text)
            for line in text.splitlines():
                low = line.lower()
                if "nabh" in low and ("rate" in low or "non" in low):
                    i_non = low.find("non")
                    i_nabh = [m.start() for m in re.finditer("nabh", low)]
                    if i_non >= 0 and i_nabh:
                        order = ("non_nabh", "nabh") if i_non < max(i_nabh) and i_non <= i_nabh[0] else ("nabh", "non_nabh")
                    continue
                m = ROW.match(line)
                if m:
                    code, name, a, b = m.groups()
                    rec = {"code": code, "name": re.sub(r"\s+", " ", name).strip(" -:"), "specialty": specialty, "tier": tier,
                           order[0] + "_rate": to_num(a), order[1] + "_rate": to_num(b), "page": pno,
                           "source": f"CGHS 2025 {tier}-city rate list ({pdf_path.name})"}
                    rows.append(rec)
                elif HEADING.match(line.strip()) and not any(ch.isdigit() for ch in line):
                    specialty = specialty_from_heading(line.strip())
                elif rows and rows[-1]["page"] == pno and line.strip() and not re.search(r"\d{3,}", line) and len(line) < 90 \
                        and line.strip()[0].islower():
                    rows[-1]["name"] += " " + line.strip()  # wrapped procedure name
    return rows, "\n".join(full_text)

def ward_rules(text):
    sents = [s.strip() for s in re.split(r"(?<=[.;])\s+", text.replace("\n", " ")) if "ward" in s.lower()]
    out = {"sentences": sents[:20], "general": None, "private": None}
    for s in sents:
        l = s.lower()
        m = re.search(r"(\d{1,2})\s*%", l)
        if not m:
            continue
        pct = int(m.group(1)) / 100
        if "general ward" in l and out["general"] is None:
            out["general"] = round(1 - pct, 3)
        if "private ward" in l and "semi" not in l.split("private ward")[0][-6:] and out["private"] is None:
            out["private"] = round(1 + pct, 3)
    return out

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
    fields = ["code", "name", "specialty", "tier", "nabh_rate", "non_nabh_rate", "page", "source"]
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
         "15 random parsed rows. Open the PDF at the page shown and tick if code, name and both rates match.", "",
         "| # | Tier | Page | Code | Name | Non-NABH ₹ | NABH ₹ | OK? |", "|---|---|---|---|---|---|---|---|"]
    for i, r in enumerate(sample, 1):
        L.append(f"| {i} | {r['tier']} | {r['page']} | {r['code']} | {r['name'][:70]} | {r.get('non_nabh_rate','')} | {r.get('nabh_rate','')} | [ ] |")
    L += ["", "## Treatment → CGHS row matching (per tier)", "", "| Treatment | Tier | Matched CGHS row | Code | Page | Score |", "|---|---|---|---|---|---|"]
    for t in tr:
        for tier in ("Y", "Z"):
            cand = [r for r in rows if r["tier"] == tier]
            best = process.extractOne(t["cghs_query"], [c["name"] for c in cand], scorer=fuzz.token_set_ratio)
            if best:
                c = cand[best[2]]
                L.append(f"| {t['name_en']} | {tier} | {c['name'][:60]} | {c['code']} | {c['page']} | {best[1]:.0f} |")
    L += ["", "## Ward rules found in document text", "", "```json", json.dumps(rules, indent=1, ensure_ascii=False)[:3000], "```"]
    (ROOT / "docs" / "DATA_CHECK.md").write_text("\n".join(L) + "\n")
    print("wrote docs/DATA_CHECK.md")

if __name__ == "__main__":
    main()
