"""OCR / PDF text extraction, entirely in memory. Uploaded files are never written to disk or stored."""
import io, re
import numpy as np

def _ocr_image(img_bgr) -> str:
    import cv2, pytesseract
    g = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)
    h, w = g.shape
    if w < 1500:  # upscale small phone photos for Tesseract
        g = cv2.resize(g, None, fx=1500 / w, fy=1500 / w, interpolation=cv2.INTER_CUBIC)
    g = cv2.fastNlMeansDenoising(g, h=12)
    g = cv2.adaptiveThreshold(g, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY, 31, 15)
    return pytesseract.image_to_string(g, lang="eng+hin", config="--psm 6")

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

NUM = r"(\d[\d,]*(?:\.\d{1,2})?)"
SKIP = re.compile(r"(?i)\b(grand|patient|bill no|date|uhid|gst|description|amount|कुल)\b")
# A bill's total line ("Total", "Sub total: 3,21,000", "Total amount payable Rs 5,000"), but NOT an item that starts with
# the word, such as "Total Knee Replacement (TKR) package" or "Total thyroidectomy".
TOTAL_LINE = re.compile(r"(?i)^\s*(sub\s*-?\s*total|net\s+total|total)\b\s*(amount|bill|payable|charges|due|rs\.?|inr|₹|[:\-=\s])*\s*(\d|$)")

def parse_rows(text: str) -> list[dict]:
    """Heuristic: a bill line = description followed by 1-3 numbers (qty, rate, amount)."""
    rows = []
    for line in text.splitlines():
        line = line.strip(" |:-")
        if len(line) < 4 or SKIP.search(line) or TOTAL_LINE.search(line):
            continue
        m = re.match(rf"^(.*?[A-Za-z\u0900-\u097F].*?)\s+{NUM}(?:\s+{NUM})?(?:\s+{NUM})?\s*$", line)
        if not m:
            continue
        desc = re.sub(r"\s{2,}", " ", m.group(1)).strip(" .:-")
        nums = [float(x.replace(",", "")) for x in m.groups()[1:] if x]
        if len(nums) == 3:
            qty, rate, amt = nums
        elif len(nums) == 2:
            qty, rate, amt = (nums[0], nums[1] / nums[0] if nums[0] else nums[1], nums[1]) if nums[0] < 50 else (1, nums[0], nums[1])
        else:
            qty, rate, amt = 1, nums[0], nums[0]
        rows.append({"description": desc, "qty": qty, "unit_price": round(rate, 2), "amount": amt})
    return rows
