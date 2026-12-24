"""OCR / PDF text extraction, entirely in memory. Uploaded files are never written to disk or stored."""
import io, os, re
os.environ.setdefault("OMP_THREAD_LIMIT", "1")  # Tesseract threads thrash on a small shared CPU
import numpy as np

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
        with pdfplumber.open(io.BytesIO(data)) as pdf:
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

def parse_rows(text: str) -> list[dict]:
    """Heuristic: a bill line = description followed by 1-3 numbers (qty, rate, amount).
    Rows whose quantity we corrected carry check=True so the person looks at them before checking."""
    rows = []
    for line in text.splitlines():
        line = _clean_line(line).strip(" |:-")
        if len(line) < 4 or SKIP.search(line) or TOTAL_LINE.search(line) or NET_LINE.search(line):
            continue
        m = re.match(rf"^(.*?[A-Za-z\u0900-\u097F].*?)\s+{NUM}(?:\s+{NUM})?(?:\s+{NUM})?\s*$", line)
        if not m:
            continue
        desc = re.sub(r"\s{2,}", " ", m.group(1)).strip(" .:-|")
        desc = re.sub(r"^\d{1,3}\s*[.)]?\s+(?=\D)", "", desc)  # serial number column ('1', '2.', '3)')
        nums = [float(x.replace(",", "")) for x in m.groups()[1:] if x]
        # A garbled name ('७80' for 'CBC') on a line that still has qty, rate and amount: keep it, so no money is
        # silently dropped, and ask the person to fix the name.
        garbled = not re.search(r"[A-Za-z\u0900-\u097F]{2}", desc)
        if garbled and len(nums) < 2:
            continue
        check = garbled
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
        row = {"description": desc, "qty": qty, "unit_price": round(rate, 2), "amount": amt}
        if check:
            row["check"] = True
        rows.append(row)
    return rows
