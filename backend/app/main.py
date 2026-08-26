from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.auth import router as auth_router
from app.api.student import router as student_router
from app.api.recommendation import router as recommendation_router
from app.api.roadmap import router as roadmap_router
from app.api.health import router as health_router
from app.api.topics import router as topics_router
from app.api.live_classes import router as live_classes_router
from app.api.selflearn import router as selflearn_router
from app.api.quiz import router as quiz_router
from app.db.mongo import close_mongo, init_mongo
from app.db.seed import seed_all_from_json
from app.api.journey_progress import router as journey_progress_router



@asynccontextmanager
async def lifespan(app: FastAPI):
    init_mongo()
    seeded = seed_all_from_json()
    for collection, count in seeded.items():
        if count:
            print(f"Seeded {count} document(s) into '{collection}'")
    yield
    close_mongo()


app = FastAPI(
    title="Infinity Learn Cortex API",
    description="AI Decision Engine",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health_router)
app.include_router(auth_router)
app.include_router(student_router)
app.include_router(recommendation_router)
app.include_router(roadmap_router)
app.include_router(topics_router)
app.include_router(live_classes_router)
app.include_router(selflearn_router)
app.include_router(quiz_router)
app.include_router(journey_progress_router)

