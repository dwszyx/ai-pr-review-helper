from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from app.auth.routes import get_current_user
from app.auth.mysql_db import get_mysql

router = APIRouter(prefix="/api/data", tags=["data"])


class KeySaveRequest(BaseModel):
    key_value: str
    provider: str


class HistoryEntry(BaseModel):
    pr_url: str
    pr_title: str
    repo: str
    model: str
    summary: str
    additions: int
    deletions: int
    changed_files: int
    result_json: str


# ─── API Keys ───

@router.get("/keys")
def list_keys(user: dict = Depends(get_current_user)):
    conn = get_mysql()
    c = conn.cursor()
    c.execute("SELECT id, key_value, provider, created_at FROM api_keys WHERE user_id = %s ORDER BY created_at DESC", (user["sub"],))
    rows = c.fetchall()
    conn.close()
    return rows


@router.post("/keys")
def save_key(req: KeySaveRequest, user: dict = Depends(get_current_user)):
    conn = get_mysql()
    c = conn.cursor()
    c.execute("SELECT id FROM api_keys WHERE user_id = %s AND key_value = %s", (user["sub"], req.key_value))
    if c.fetchone():
        conn.close()
        return {"status": "exists"}
    c.execute("INSERT INTO api_keys (user_id, key_value, provider) VALUES (%s, %s, %s)",
              (user["sub"], req.key_value, req.provider))
    conn.commit()
    conn.close()
    return {"status": "ok"}


@router.delete("/keys/{key_id}")
def delete_key(key_id: int, user: dict = Depends(get_current_user)):
    conn = get_mysql()
    c = conn.cursor()
    c.execute("DELETE FROM api_keys WHERE id = %s AND user_id = %s", (key_id, user["sub"]))
    conn.commit()
    conn.close()
    return {"status": "ok"}


# ─── Review History ───

@router.get("/history")
def list_history(user: dict = Depends(get_current_user)):
    conn = get_mysql()
    c = conn.cursor()
    c.execute("SELECT * FROM review_history WHERE user_id = %s ORDER BY created_at DESC LIMIT 20", (user["sub"],))
    rows = c.fetchall()
    conn.close()
    return rows


@router.post("/history")
def save_history(req: HistoryEntry, user: dict = Depends(get_current_user)):
    conn = get_mysql()
    c = conn.cursor()
    c.execute("""INSERT INTO review_history (user_id, pr_url, pr_title, repo, model, summary, additions, deletions, changed_files, result_json)
                 VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)""",
              (user["sub"], req.pr_url, req.pr_title, req.repo, req.model, req.summary, req.additions, req.deletions, req.changed_files, req.result_json))
    conn.commit()
    conn.close()
    return {"status": "ok"}


@router.delete("/history/{entry_id}")
def delete_history(entry_id: int, user: dict = Depends(get_current_user)):
    conn = get_mysql()
    c = conn.cursor()
    c.execute("DELETE FROM review_history WHERE id = %s AND user_id = %s", (entry_id, user["sub"]))
    conn.commit()
    conn.close()
    return {"status": "ok"}


@router.delete("/history")
def clear_history(user: dict = Depends(get_current_user)):
    conn = get_mysql()
    c = conn.cursor()
    c.execute("DELETE FROM review_history WHERE user_id = %s", (user["sub"],))
    conn.commit()
    conn.close()
    return {"status": "ok"}


# ─── URL History ───

@router.get("/urls")
def list_urls(user: dict = Depends(get_current_user)):
    conn = get_mysql()
    c = conn.cursor()
    c.execute("SELECT id, url FROM url_history WHERE user_id = %s ORDER BY created_at DESC LIMIT 20", (user["sub"],))
    rows = c.fetchall()
    conn.close()
    return rows


@router.post("/urls")
def save_url(req: dict, user: dict = Depends(get_current_user)):
    conn = get_mysql()
    c = conn.cursor()
    c.execute("SELECT id FROM url_history WHERE user_id = %s AND url = %s", (user["sub"], req["url"]))
    if not c.fetchone():
        c.execute("INSERT INTO url_history (user_id, url) VALUES (%s, %s)", (user["sub"], req["url"]))
        conn.commit()
    conn.close()
    return {"status": "ok"}


@router.delete("/urls/{url_id}")
def delete_url(url_id: int, user: dict = Depends(get_current_user)):
    conn = get_mysql()
    c = conn.cursor()
    c.execute("DELETE FROM url_history WHERE id = %s AND user_id = %s", (url_id, user["sub"]))
    conn.commit()
    conn.close()
    return {"status": "ok"}
