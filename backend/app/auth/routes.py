from fastapi import APIRouter, HTTPException, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel, Field
from app.auth.database import get_db
from app.auth.security import hash_password, verify_password
from app.auth.token import create_token, verify_token

router = APIRouter(prefix="/api/auth", tags=["auth"])
security = HTTPBearer()


class RegisterRequest(BaseModel):
    username: str = Field(..., min_length=2, max_length=32)
    password: str = Field(..., min_length=4, max_length=64)


class LoginRequest(BaseModel):
    username: str
    password: str


class AuthResponse(BaseModel):
    token: str
    username: str


def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> dict:
    payload = verify_token(credentials.credentials)
    if not payload:
        raise HTTPException(status_code=401, detail="登录已过期，请重新登录")
    return payload


@router.post("/register", response_model=AuthResponse)
def register(req: RegisterRequest):
    db = get_db()
    existing = db.execute("SELECT id FROM users WHERE username = ?", (req.username,)).fetchone()
    if existing:
        db.close()
        raise HTTPException(status_code=400, detail="用户名已存在")

    hashed = hash_password(req.password)
    db.execute("INSERT INTO users (username, password_hash) VALUES (?, ?)", (req.username, hashed))
    db.commit()
    user = db.execute("SELECT id FROM users WHERE username = ?", (req.username,)).fetchone()
    db.close()

    token = create_token(user["id"], req.username)
    return AuthResponse(token=token, username=req.username)


@router.post("/login", response_model=AuthResponse)
def login(req: LoginRequest):
    db = get_db()
    user = db.execute("SELECT id, password_hash FROM users WHERE username = ?", (req.username,)).fetchone()
    db.close()

    if not user or not verify_password(req.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="用户名或密码错误")

    token = create_token(user["id"], req.username)
    return AuthResponse(token=token, username=req.username)
