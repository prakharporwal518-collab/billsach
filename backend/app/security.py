import time
from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone
import bcrypt, jwt
from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from .config import settings
from .db import get_db

def hash_password(p: str) -> str:
    return bcrypt.hashpw(p.encode()[:72], bcrypt.gensalt()).decode()

def verify_password(p: str, h: str) -> bool:
    try:
        return bcrypt.checkpw(p.encode()[:72], h.encode())
    except ValueError:
        return False

def make_token(user_id: int, role: str) -> str:
    exp = datetime.now(timezone.utc) + timedelta(hours=settings.jwt_hours)
    return jwt.encode({"sub": str(user_id), "role": role, "exp": exp}, settings.jwt_secret, algorithm="HS256")

bearer = HTTPBearer(auto_error=False)

def current_user(cred: HTTPAuthorizationCredentials | None = Depends(bearer), db: Session = Depends(get_db)):
    from .models import User
    if not cred:
        raise HTTPException(401, "Login required")
    try:
        data = jwt.decode(cred.credentials, settings.jwt_secret, algorithms=["HS256"])
    except jwt.PyJWTError:
        raise HTTPException(401, "Invalid or expired token")
    user = db.get(User, int(data["sub"]))
    if not user:
        raise HTTPException(401, "User not found")
    return user  # role is read from DB (server-side), not trusted from token

def require_admin(user=Depends(current_user)):
    if user.role != "admin":
        raise HTTPException(403, "Admin only")
    return user

_hits: dict[str, deque] = defaultdict(deque)

def rate_limit(request: Request):
    """The normal limit, used as a FastAPI dependency. It takes only the request: any other argument here would become
    a query parameter, and a caller could then raise their own limit with ?limit=."""
    check_rate(request, settings.rate_limit_per_min)

def check_rate(request: Request, limit: int):
    """Simple in-memory sliding window per IP+path prefix. For multi-instance use Redis."""
    parts = request.url.path.split("/")
    key = (request.client.host if request.client else "x") + ":" + (parts[2] if len(parts) > 2 else "")
    q, t = _hits[key], time.time()
    while q and t - q[0] > 60:
        q.popleft()
    if len(q) >= limit:
        raise HTTPException(429, "Too many requests, please wait a minute")
    q.append(t)
