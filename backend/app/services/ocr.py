"""OCR / PDF text extraction, entirely in memory. Uploaded files are never written to disk or stored."""
import io, os, re
os.environ.setdefault("OMP_THREAD_LIMIT", "1")  # Tesseract threads thrash on a small shared CPU
import numpy as np

MAX_PIXELS = 60_000_000  # a small file can unpack to gigabytes; our server has 512 MB

def _prep(img_bgr):
    import cv2
    g = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)
    h, w = g.shape
    if w < 1500:  # upscale small phone photos for Tesseract
        g = cv2.resize(g, None, fx=1500 / w, fy=1500 / w, interpolation=cv2.INTER_CUBIC)
    g = cv2.medianBlur(g, 3)  # light denoise; fastNlMeansDenoising was over half the time on a small server CPU
    b = cv2.adaptiveThreshold(g, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY, 31, 15)
    # Bordered tables: Tesseract reads ruled lines as text and loses the rows. Find long horizontal and vertical
    # strokes and paint them white, leaving only the writing.
    inv = 255 - b
    W = b.shape[1]
    lines = cv2.morphologyEx(inv, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_RECT, (max(40, W // 25), 1)))
    lines |= cv2.morphologyEx(inv, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_RECT, (1, max(40, W // 40))))
    lines = cv2.dilate(lines, cv2.getStructuringElement(cv2.MORPH_RECT, (3, 3)))
    b[lines > 0] = 255
    return b

def _ocr_image(img_bgr) -> str:
    import pytesseract
    return pytesseract.image_to_string(_prep(img_bgr), lang="eng+hin", config="--psm 6")

def extract_text(data: bytes, content_type: str) -> tuple[str, str]:
    if content_type == "application/pdf" or data[:4] == b"%PDF":
        import pdfplumber
        try:
            pdf = pdfplumber.open(io.BytesIO(data))
            pdf.pages  # damaged and password-protected files fail here
        except Exception:
            raise ValueError("Could not open this PDF. It may be damaged or password-protected. Please upload a photo instead.")
        with pdf:
            if len(pdf.pages) > 10:
                raise ValueError("PDF has more than 10 pages")
            text = "\n".join(p.extract_text() or "" for p in pdf.pages)
            if len(text.strip()) > 30:
                return text, "pdf-text"
            import cv2
            out = []
            for p in pdf.pages:  # scanned PDF -> render -> OCR
                pil = p.to_image(resolution=200).original.convert("RGB")
                out.append(_ocr_image(cv2.cvtColor(np.array(pil), cv2.COLOR_RGB2BGR)))
            return "\n".join(out), "pdf-ocr"
    import cv2
    from PIL import Image
    try:
        w, h = Image.open(io.BytesIO(data)).size  # reads the header only
    except Exception:
        raise ValueError("Could not read the image. Please upload a JPG, PNG or PDF.")
    if w * h > MAX_PIXELS:
        raise ValueError("This photo is too large to read. Please take it at a lower resolution.")
    img = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError("Could not read the image. Please upload a JPG, PNG or PDF.")
    return _ocr_image(img), "ocr"

NUM = r"([0-9][0-9,]*(?:\.[0-9]{1,2})?)"  # ASCII digits only: Devanagari digits here are misread symbols
SKIP = re.compile(r"(?i)\b(grand|patient|bill no|date|uhid|gst|description|amount|कुल)\b")
# A bill's total line ("Total", "Sub total: 3,21,000", "Total amount payable Rs 5,000"), but NOT an item that starts with
# the word, such as "Total Knee Replacement (TKR) package" or "Total thyroidectomy".
NET_LINE = re.compile(r"(?i)^\s*(net\s+payable|amount\s+payable|balance\s+due|grand\s+total|advance|paid|discount)\b")
TOTAL_LINE = re.compile(r"(?i)^\s*(sub\s*-?\s*total|net\s+total|total)\b\s*(amount|bill|payable|charges|due|rs\.?|inr|₹|[:\-=\s])*\s*(\d|$)")

# OCR often reads the rupee sign as one of these when it sits right before a number.
RUPEE_LOOKALIKE = re.compile(r"(?<=\s)[=%&@®z?¥€£]\s*(?=\d)")

def _clean_line(line: str) -> str:
    """Make Indian money formats plain: 'Rs. 1,200', '₹ 6,000/-', 'INR 450.00' -> '1,200', '6,000', '450.00'."""
    line = re.sub(r"(\d)\s*/-?(?=\s|$)", r"\1", line)                # 6,000/- (or 6,000/ when the dash is lost)
    line = re.sub(r"(?i)(?<![A-Za-z])(rs|inr)\s*\.?\s*(?=\d)", " ", line)  # Rs. 1,200 / INR 450
    # 'Rs.' misread as a short run of digits with at least one Devanagari digit and a dot ('२७५.', '7२5.')
    line = re.sub(r"\s(?=[\d\u0966-\u096F]*[\u0966-\u096F])[\d\u0966-\u096F]{2,4}\.(?=\s)", " ", line)
    line = line.replace("₹", " ")
    line = RUPEE_LOOKALIKE.sub(" ", line)
    # The rupee sign misread as a short non-Latin token between two numbers ('3,200 है 3,000', '65,000 ३ 65,000').
    line = re.sub(r"(?<=[0-9])\s+[^\sA-Za-z0-9]{1,2}\s+(?=[0-9])", " ", line)
    line = re.sub(r"(?<=\s)(\d+)\.{1,3}(?=\s)", r"\1", line)          # '3.' or '1...' read for a quantity
    return re.sub(r"\s{2,}", " ", line).strip()

def _close(q: float, r: float, a: float) -> bool:
    return 0 < q <= 1000 and r > 0 and abs(q * r - a) <= max(1.0, 0.005 * a)

def _pick_numbers(nums: list[float]) -> tuple[list[float], list[float] | None]:
    """A line can end with more than 3 numbers when the rupee sign is read as a digit ('1 20,000 2 20,000').
    Pick qty, rate, amount (amount = last) so that qty x rate = amount, nearest the end. Numbers before the
    chosen qty are returned to go back into the name; numbers between the chosen ones are dropped as misreads."""
    if len(nums) <= 3:
        return nums, None
    k = len(nums) - 1
    for j in range(k - 1, 0, -1):
        for i in range(j - 1, -1, -1):
            if _close(nums[i], nums[j], nums[k]):
                return [nums[i], nums[j], nums[k]], nums[:i]
    # Nothing adds up (the bill itself may be wrong): drop a lone small number sitting between two money
    # amounts, which is the usual rupee-sign misread, and keep the rest as qty, rate, amount.
    kept = [x for n, x in enumerate(nums) if not (0 < n < k and x < 10 and nums[n - 1] >= 100 and nums[n + 1] >= 100)]
    return kept[-3:], kept[:-3]

def parse_rows(text: str) -> list[dict]:
    """Heuristic: a bill line = description followed by 1-3 numbers (qty, rate, amount).
    Rows whose quantity we corrected carry check=True so the person looks at them before checking."""
    rows = []
    for line in text.splitlines():
        line = _clean_line(line).strip(" |:-")
        if len(line) < 4 or SKIP.search(line) or TOTAL_LINE.search(line) or NET_LINE.search(line):
            continue
        m = re.match(rf"^(.*?[A-Za-z\u0900-\u0965\u0970-\u097F].*?)((?:\s+{NUM}){{1,5}})\s*$", line)
        if not m:
            # A short name read with no letters at all ('080' for 'CBC'): accept only a strict
            # 'name qty rate amount' line whose numbers agree, so dates and phone numbers never become rows.
            g = re.match(rf"^(\S{{2,8}})\s+{NUM}\s+{NUM}\s+{NUM}\s*$", line)
            if g and not re.search(r"\d{1,2}[/.-]\d{1,2}", g.group(1)):  # not a date
                q, r_, a = (float(x.replace(",", "")) for x in g.groups()[1:])
                if 0 < q <= 100 and r_ > 0 and abs(q * r_ - a) <= max(1.0, 0.005 * a):
                    rows.append({"description": g.group(1), "qty": q, "unit_price": r_, "amount": a, "check": True, "_garbled": True})
            continue
        desc = m.group(1)
        nums, dropped = _pick_numbers([float(x.replace(",", "")) for x in m.group(2).split()])
        if dropped is not None:  # numbers before qty that were not junk stay in the name ('Dialysis session 2')
            desc = (desc + " " + " ".join(f"{x:g}" for x in dropped)).strip()
        desc = re.sub(r"\s{2,}", " ", desc).strip(" .:-|")
        desc = re.sub(r"^\d{1,3}\s*[.)]?\s+(?=\D)", "", desc)  # serial number column ('1', '2.', '3)')
        # A garbled name ('७80' for 'CBC') on a line that still has qty, rate and amount: keep it, so no money is
        # silently dropped, and ask the person to fix the name.
        garbled = not re.search(r"[A-Za-z\u0900-\u0965\u0970-\u097F]{2}", desc)
        if garbled and len(nums) < 2:
            continue
        check = garbled or len(m.group(2).split()) > 3  # a stray number was dropped from the line
        if len(nums) == 3:
            qty, rate, amt = nums
            # A misread quantity ('14' for '1'): if amount / rate is a whole number, trust the two money columns.
            if rate > 0 and abs(qty * rate - amt) > max(1.0, 0.005 * amt):
                k = amt / rate
                if abs(k - round(k)) < 0.01 and 1 <= round(k) <= 1000 and round(k) != qty:
                    qty, check = float(round(k)), True
                else:
                    check = True  # qty x rate still differs from the amount: could be a misread or a real bill error
        elif len(nums) == 2:
            qty, rate, amt = (nums[0], nums[1] / nums[0] if nums[0] else nums[1], nums[1]) if nums[0] < 50 else (1, nums[0], nums[1])
        else:
            qty, rate, amt = 1, nums[0], nums[0]
        if qty > 1000 or qty <= 0:  # impossible quantity: keep the money, ask the person
            qty, rate, check = 1.0, amt, True
        row = {"description": desc, "qty": qty, "unit_price": round(rate, 2), "amount": amt}
        if check:
            row["check"] = True
        if garbled:
            row["_garbled"] = True
        rows.append(row)
    return _borrow_names(rows)

# Characters OCR commonly swaps for one another.
CONFUSABLE = [set("c(0oe"), set("b8e36"), set("o0q"), set("il1|!"), set("s5$"), set("g69"), set("z2"), set("a4")]

def _ocr_twin(a: str, b: str) -> bool:
    """True if 'a' could be 'b' misread: same length, and every differing character is a typical OCR swap
    ('cec'/'080' vs 'CBC'). 'LFT' vs 'KFT' is False, so two real tests at the same price are never merged."""
    a, b = a.lower().strip(), b.lower().strip()
    if len(a) != len(b) or a == b or not 2 <= len(b) <= 12:
        return False
    return all(x == y or any(x in g and y in g for g in CONFUSABLE) for x, y in zip(a, b))

def _borrow_names(rows: list[dict]) -> list[dict]:
    """The same item printed twice where one copy is misread (e.g. 'CBC' then '080' or 'cec'): if a row has
    the same qty, rate and amount as its neighbour and its name is that name misread, borrow the name so the
    duplicate check can see it. The row is marked check=True so the person confirms it."""
    for i, r in enumerate(rows):
        garbled = r.pop("_garbled", False)
        for j in (i - 1, i + 1):
            if not (0 <= j < len(rows)) or rows[j].get("_garbled"):
                continue
            o = rows[j]
            if not all(abs(o[k] - r[k]) < 0.01 for k in ("qty", "unit_price", "amount")):
                continue
            # Which copy to trust: the earlier one, or a clean ALL-CAPS name (how tests are printed) over a mixed one.
            trust_o = j < i or (o["description"].isupper() and not r["description"].isupper())
            if (trust_o and _ocr_twin(r["description"], o["description"])) or (garbled and abs(len(o["description"]) - len(r["description"])) <= 1):
                r["description"], r["check"] = o["description"], True
                break
    return rows
