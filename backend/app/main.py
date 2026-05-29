from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.routes import router
from app.api.data_routes import router as data_router
from app.auth.routes import router as auth_router
from app.auth.database import init_db
from app.config import config

app = FastAPI(title="AI PR Reviewer", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=config.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

init_db()

app.include_router(auth_router)
app.include_router(data_router)
app.include_router(router)


@app.get("/health")
async def health():
    return {"status": "ok"}
