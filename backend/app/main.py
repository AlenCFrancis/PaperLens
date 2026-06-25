from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.routers import dashboard, history, papers, profile, rag, settings, summaries, system

app = FastAPI(title="PaperLens Backend")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/health")
def health_check():
    return {"status": "success"}

app.include_router(papers.router)
app.include_router(rag.router)
app.include_router(history.router)
app.include_router(summaries.router)
app.include_router(dashboard.router)
app.include_router(system.router)
app.include_router(profile.router)
app.include_router(settings.router)
