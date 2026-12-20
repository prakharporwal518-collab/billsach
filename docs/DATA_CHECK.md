# DATA CHECK — pending

The official CGHS PDFs could not be downloaded from the build environment, because `www.staffnews.in` and `data.gov.in` are blocked there.

To generate this file:
1. Put `Cghs-Rates-2025-Y-City.pdf` and `Cghs-Rates-2025-Z-City.pdf` in `data/raw/`.
2. Run `python scripts/parse_cghs.py`.

The script replaces this file with 15 random parsed rows (tier, page, code, name, NABH and non-NABH rates), a table showing which CGHS row each of the 15 treatments matched in each tier, and the ward-rule sentences found in the PDF. Please tick each row after checking it against the PDF page.
