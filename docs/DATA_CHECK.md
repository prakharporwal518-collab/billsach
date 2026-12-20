# DATA CHECK — please verify against the PDFs

Parsed 1998 Y-city rows and 1998 Z-city rows (serial numbers checked for gaps and duplicates).

15 random parsed rows. Open the PDF at the page shown and tick if code, name and both rates match.

| # | Tier | Page | Code | Name | Non-NABH ₹ | NABH ₹ | OK? |
|---|---|---|---|---|---|---|---|
| 1 | Z | 17 | LB284 | Anti GBM (Glomerular Basement Membrane) Antibody | 1020.0 | 1200.0 | [ ] |
| 2 | Y | 19 | RI001 | 2D echocardiography | 1128.0 | 1328.0 | [ ] |
| 3 | Z | 32 | CA118 | MYD88 L265 Mutation Detection Test | 4597.0 | 5408.0 | [ ] |
| 4 | Z | 73 | AG085 | Laparoscopic Fundoplication | 42840.0 | 50400.0 | [ ] |
| 5 | Y | 103 | BP001 | Injection of Keloids - Ganglion | 3060.0 | 3600.0 | [ ] |
| 6 | Z | 100 | OR052 | Open Reduction of Dislocations | 23800.0 | 28000.0 | [ ] |
| 7 | Y | 35 | RT006 | Level 1- Radiation Therapy (1-10 fractions on Cobalt) | 11475.0 | 13500.0 | [ ] |
| 8 | Z | 13 | LB167 | C-Peptide ( Connecting Peptide) | 510.0 | 600.0 | [ ] |
| 9 | Y | 7 | CN002 | Consultation for Inpatients | 350.0 | 350.0 | [ ] |
| 10 | Y | 79 | OG040 | Excision of Vaginal Cyst/Bartholin Cyst/Gartner Cyst | 7038.0 | 8280.0 | [ ] |
| 11 | Z | 105 | BP033 | Flap Reconstructive Surgery - Head and Neck | 42840.0 | 50400.0 | [ ] |
| 12 | Y | 81 | OG058 | Thermal balloon ablation. | 26775.0 | 31500.0 | [ ] |
| 13 | Z | 19 | LB333 | Chikungunya Ig M | 680.0 | 800.0 | [ ] |
| 14 | Y | 47 | OP062 | Retinal laser procedures -green laser for PRP,retinal tears, ROP,endol | 2678.0 | 3150.0 | [ ] |
| 15 | Y | 17 | LB267 | Free Thyroxine (FT4) | 96.0 | 113.0 | [ ] |

## The 15 treatments used in the app → pinned CGHS rows (data/treatments.json `cghs_code`)

| Treatment | Tier | CGHS code | CGHS name | Page | Non-NABH ₹ | NABH ₹ | OK? |
|---|---|---|---|---|---|---|---|
| Total knee replacement (one knee) | Y | OR089 | Total Knee Joint Replacement (TKR) - Unilateral | 102 | 116280.0 | 136800.0 | [ ] |
| Total knee replacement (one knee) | Z | OR089 | Total Knee Joint Replacement (TKR) - Unilateral | 102 | 103360.0 | 121600.0 | [ ] |
| Total hip replacement | Y | OR087 | Total Hip Replacement (THR) | 102 | 98685.0 | 116100.0 | [ ] |
| Total hip replacement | Z | OR087 | Total Hip Replacement (THR) | 101 | 87720.0 | 103200.0 | [ ] |
| Cataract surgery (phaco with foldable lens) | Y | OP100 | Phaco with foldable IOL (silicone and acrylic)/PMMA IOL / MICS surgery | 48 | 13005.0 | 15300.0 | [ ] |
| Cataract surgery (phaco with foldable lens) | Z | OP100 | Phaco with foldable IOL (silicone and acrylic)/PMMA IOL / MICS surgery | 48 | 11560.0 | 13600.0 | [ ] |
| Gall bladder removal (laparoscopic) | Y | AG094 | Laparoscopic Cholecystectomy | 74 | 27770.0 | 32670.0 | [ ] |
| Gall bladder removal (laparoscopic) | Z | AG094 | Laparoscopic Cholecystectomy | 73 | 24684.0 | 29040.0 | [ ] |
| Appendix removal (laparoscopic) | Y | AG095 | Laparoscopic Appendectomy | 74 | 25245.0 | 29700.0 | [ ] |
| Appendix removal (laparoscopic) | Z | AG095 | Laparoscopic Appendectomy | 73 | 22440.0 | 26400.0 | [ ] |
| Inguinal hernia repair (hernioplasty) | Y | AG025 | Inguinal Hernia - Hernioplasty excluding the cost of mesh and tacker | 69 | 26775.0 | 31500.0 | [ ] |
| Inguinal hernia repair (hernioplasty) | Z | AG025 | Inguinal Hernia - Hernioplasty excluding the cost of mesh and tacker | 68 | 23800.0 | 28000.0 | [ ] |
| Normal delivery | Y | OG002 | Normal delivery with or without Episiotomy & P. repair/ forceps delive | 77 | 26775.0 | 31500.0 | [ ] |
| Normal delivery | Z | OG002 | Normal delivery with or without Episiotomy & P. repair/ forceps delive | 76 | 23800.0 | 28000.0 | [ ] |
| Caesarean section (C-section) | Y | OG004 | Caesarean Section(CS) with or without Sterilization including Routine  | 77 | 40545.0 | 47700.0 | [ ] |
| Caesarean section (C-section) | Z | OG004 | Caesarean Section(CS) with or without Sterilization including Routine  | 77 | 36040.0 | 42400.0 | [ ] |
| Hysterectomy (abdominal) | Y | OG026 | Abdominal Hysterectomy with or without salpingo- oophorectomy | 78 | 32895.0 | 38700.0 | [ ] |
| Hysterectomy (abdominal) | Z | OG026 | Abdominal Hysterectomy with or without salpingo- oophorectomy | 78 | 29240.0 | 34400.0 | [ ] |
| Coronary angiography | Y | CI016 | Coronary Angiography | 57 | 10251.0 | 12060.0 | [ ] |
| Coronary angiography | Z | CI016 | Coronary Angiography | 57 | 9112.0 | 10720.0 | [ ] |
| Angioplasty with one stent (PTCA) | Y | CP002 | Balloon Coronary Angioplasty / Percutaneous transluminal coronary angi | 57 | 64050.0 | 75353.0 | [ ] |
| Angioplasty with one stent (PTCA) | Z | CP002 | Balloon Coronary Angioplasty / Percutaneous transluminal coronary angi | 57 | 56933.0 | 66980.0 | [ ] |
| Haemodialysis (per session) | Y | NU122 | Haemodialysis / Haemodialysis for Sero negative cases including Dialys | 91 | 1913.0 | 2250.0 | [ ] |
| Haemodialysis (per session) | Z | NU122 | Haemodialysis / Haemodialysis for Sero negative cases including Dialys | 91 | 1700.0 | 2000.0 | [ ] |
| Prostate surgery (TURP) | Y | NU059 | Transurethral Resection of Prostate (TURP) | 87 | 48195.0 | 56700.0 | [ ] |
| Prostate surgery (TURP) | Z | NU059 | Transurethral Resection of Prostate (TURP) | 86 | 42840.0 | 50400.0 | [ ] |
| Kidney stone removal (PCNL) | Y | NU128 | Percutaneous Nephrolithotomy (PCNL) - Unilateral | 92 | 40545.0 | 47700.0 | [ ] |
| Kidney stone removal (PCNL) | Z | NU128 | Percutaneous Nephrolithotomy (PCNL) - Unilateral | 91 | 36040.0 | 42400.0 | [ ] |
| Tonsillectomy | Y | EP033 | Tonsillectomy | 52 | 21038.0 | 24750.0 | [ ] |
| Tonsillectomy | Z | EP033 | Tonsillectomy | 52 | 18700.0 | 22000.0 | [ ] |

## Ward rules found in document text

```json
{
 "Y": {
  "sentences": [
   "The revised rates as per Annexure-I are for the semiprivate ward entitlement.",
   "Structure of Differential Rates Revised rates have been rationalised based on accreditation status, hospital type, city classification and ward entitlement: a) Non-NABH and Non-NABL HCOs: 15% lower than NABH/NABL accredited HCOs.",
   "1 :_: www.staffnews.in :_: 5-16/CGHS(HQ)/HEC/2024(PartI) I/3807087/2025 d) The new package rates mentioned in are for semi-private ward.",
   "For general ward there will be a decrease of 5% in the rates, and for the private ward entitlement, there will be an increase of 5% on the applicable admissible claim amount.",
   "e) Rates for consultations, radiotherapy, investigations, day care procedures, and minor procedures not requiring admission shall remain uniform, irrespective of the ward entitlement.",
   "b) Description of Ward Categories.",
   "011-26872280 ***** 3 :_: www.staffnews.in :_: 5-16/CGHS(HQ)/HEC/2024(PartI) I/3807087/2025 B) Rate list for Semiprivate ward for HCOs in Y (Tier II) cities *Indicative List of Y(Tier II) Cities Vijayawad Warangal Visakhapa Guntur Nellore Guwahati Patna a tnam Chandigar Durg- Raipur Rajkot Jamnagar Bhavnaga Vadodara h Bhilai r Surat Faridabad Gurgaon Srinagar Jammu Jamshedp Dhanbad ur Ranchi Bokaro Belgaum Hubli- Mangalore Mysore Gulbarga Dharwad Kozhikode Kochi Thiruvana Thrissur Malappur Kannur Kollam nthapura am m Gwalior Indore Bhopal Jabalpur Ujjain Amravati Nagpur Aurangab Nashik Bhiwandi Solapur Kolhapur Vasai- Malegaon ad Virar Nanded- Sangli Cuttack Bhubanes Raurkela Puducherr Amritsar Waghala war y Jalandhar Ludhiana Bikaner Jaipur Jodhpur Kota Ajmer Salem Tiruppur Coimbator Tiruchirap Madurai Erode Moradaba e palli d Meerut Ghaziaba Aligarh Agra Bareilly Lucknow Kanpur d Allahabad Gorakhpu Varanasi Saharanp Noida Firozabad Jhansi r ur Dehradun Asansol Siliguri Durgapur — *as per O.M.",
   "a) The package rates are for semi-private ward.",
   "If the beneficiary is entitled for general ward there will be a decrease of 5% in the rates;",
   "for private ward entitlement there will be an increase of 5%.",
   "b) Rates for radiotherapy, investigations, day care procedures, and minor procedures not requiring admission shall remain uniform, irrespective of ward entitlement.",
   "Method for Calculation and Application of CGHS Rates CGHS Rates applicable to respective Ward entitlement: The rates defined below are for a HCO located in Tier II city for Semiprivate Ward;"
  ],
  "general": 0.95,
  "private": 1.05
 },
 "Z": {
  "sentences": [
   "The revised rates as per Annexure-I are for the semiprivate ward entitlement.",
   "Structure of Differential Rates Revised rates have been rationalised based on accreditation status, hospital type, city classification and ward entitlement: a) Non-NABH and Non-NABL HCOs: 15% lower than NABH/NABL accredited HCOs.",
   "1 :_: www.staffnews.in :_: 5-16/CGHS(HQ)/HEC/2024(PartI) I/3807087/2025 d) The new package rates men
```

## Automated cross-check (scripts/verify_cghs.py)

3996 of 3996 rows confirmed by an independent text extraction (pdftotext). Unconfirmed: none
