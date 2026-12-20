"""Mask personal identifiers before any text leaves our server (LLM calls)."""
import re
RULES = [
    (re.compile(r"\b[\w.+-]+@[\w-]+\.[\w.]+\b"), "[EMAIL]"),
    (re.compile(r"\b\d{4}\s?\d{4}\s?\d{4}\b"), "[ID]"),                    # Aadhaar-like
    (re.compile(r"\b[A-Z]{5}\d{4}[A-Z]\b"), "[ID]"),                        # PAN
    (re.compile(r"(?:\+?91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b"), "[PHONE]"),  # Indian mobile
    (re.compile(r"(?i)\b(uhid|ip\s*no|mrn|reg(?:istration)?\s*no|bill\s*no|patient\s*id|abha)\b\s*[:#.-]?\s*[\w/-]+"), r"\1: [ID]"),
    (re.compile(r"(?i)\b(patient(?:'s)?\s*name|name|mr\.?|mrs\.?|ms\.?|shri|smt\.?)\s*[:.-]?\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,3})"), r"\1 [NAME]"),
    (re.compile(r"(नाम|मरीज़ का नाम|मरीज का नाम|श्री|श्रीमती)\s*[:\-]?\s*[\u0900-\u097F]+(?:\s+[\u0900-\u097F]+)?"), r"\1 [NAME]"),
]
def mask(text: str) -> str:
    for rx, rep in RULES:
        text = rx.sub(rep, text)
    return text
