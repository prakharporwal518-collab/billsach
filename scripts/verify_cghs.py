"""Independent check of data/processed/cghs_rates.csv: for every row, the PDF page's plain-text layout (pdftotext, a different
engine from the pdfplumber table parser) must contain the CGHS code and both rates on one line. Appends the result to docs/DATA_CHECK.md."""
import csv, re, subprocess, pathlib
ROOT = pathlib.Path(__file__).resolve().parents[1]
R = list(csv.DictReader(open(ROOT / "data/processed/cghs_rates.csv")))
pages, bad = {}, []
for r in R:
    f = str(next((ROOT / "data/raw").glob(f"*{r['tier']}-City*.pdf")))
    k = (f, r["page"])
    if k not in pages:
        pages[k] = subprocess.run(["pdftotext", "-layout", "-f", r["page"], "-l", r["page"], f, "-"], capture_output=True, text=True).stdout.splitlines()
    nn, nb = str(int(float(r["non_nabh_rate"]))), str(int(float(r["nabh_rate"])))
    if not any(r["code"] in ln and re.search(rf"\b{nn}\b.*\b{nb}\b", ln) for ln in pages[k]):
        bad.append(f"{r['tier']} {r['code']} p{r['page']}")
msg = f"\n## Automated cross-check (scripts/verify_cghs.py)\n\n{len(R) - len(bad)} of {len(R)} rows confirmed by an independent text extraction (pdftotext). Unconfirmed: {', '.join(bad[:30]) or 'none'}\n"
dc = ROOT / "docs/DATA_CHECK.md"
dc.write_text(dc.read_text().split("\n## Automated cross-check")[0].rstrip() + "\n" + msg)
print(msg)
