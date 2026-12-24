"""One safe path for every uploaded bill or report: type and size checks, OCR in a worker thread, nothing stored."""
from fastapi import HTTPException, UploadFile
from starlette.concurrency import run_in_threadpool
from .config import settings
from .services.ocr import extract_text

def sniff(data: bytes) -> str | None:
    """Real type from the first bytes. Phones and browsers often send 'image/jpg' or no type at all."""
    if data[:4] == b"%PDF": return "application/pdf"
    if data[:3] == b"\xff\xd8\xff": return "image/jpeg"
    if data[:8] == b"\x89PNG\r\n\x1a\n": return "image/png"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP": return "image/webp"
    return None

DECLARED = {"image/jpeg", "image/jpg", "image/png", "image/webp", "application/pdf"}

async def read_upload(file: UploadFile) -> tuple[str, str]:
    """Returns (text, method). Raises a clear 4xx, never a 500, for files we cannot read."""
    data = await file.read(settings.max_upload_mb * 1024 * 1024 + 1)
    if len(data) > settings.max_upload_mb * 1024 * 1024:
        raise HTTPException(413, f"File too large (max {settings.max_upload_mb} MB)")
    if not data:
        raise HTTPException(422, "The file is empty. Please choose it again.")
    kind = sniff(data)
    if kind is None:
        if file.content_type in DECLARED:
            raise HTTPException(422, "Could not read the image. Please upload a JPG, PNG or PDF.")
        raise HTTPException(415, "Please upload a JPG, PNG, WEBP or PDF")
    try:
        # OCR is CPU-heavy: run it in a worker thread so the server keeps answering health checks meanwhile
        return await run_in_threadpool(extract_text, data, kind)
    except ValueError as e:
        raise HTTPException(422, str(e))
    finally:
        del data  # never stored
