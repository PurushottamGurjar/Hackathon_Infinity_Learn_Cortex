import os

import certifi
from dotenv import load_dotenv
from pymongo import ASCENDING, MongoClient
from pymongo.collection import Collection
from pymongo.database import Database

load_dotenv()

MONGO_URL = os.getenv("Mongo_URL") or os.getenv("MONGO_URL")
DB_NAME = os.getenv("MONGO_DB_NAME", "InfinityLearnCortex")

STUDENTS_COLLECTION = "students"
QUIZZES_COLLECTION = "quizzes"
KNOWLEDGE_GRAPH_COLLECTION = "knowledge_graph"
ROADMAPS_COLLECTION = "roadmaps"
USERS_COLLECTION = "users"
LIVE_CLASSES_COLLECTION = "live_classes"
LEARNING_EVENTS_COLLECTION = "learning_events"
CONCEPT_MASTERY_COLLECTION = "concept_mastery"
QUESTIONS_COLLECTION = "questions"
QUIZ_ATTEMPTS_COLLECTION = "quiz_attempts"
QUIZ_CATALOG_COLLECTION = "quiz_catalog"
CYOT_TESTS_COLLECTION = "cyot_tests"
JOURNEY_PROGRESS_COLLECTION = "journey_progress"

_client: MongoClient | None = None


def init_mongo() -> Database:
    """Connect to MongoDB Atlas and verify the connection."""
    global _client

    if not MONGO_URL:
        raise RuntimeError("Mongo_URL (or MONGO_URL) is not set in the environment")

    if _client is None:
        _client = MongoClient(
            MONGO_URL,
            tlsCAFile=certifi.where(),
            serverSelectionTimeoutMS=15000,
        )
        _client.admin.command("ping")

        db = _client[DB_NAME]
        db[STUDENTS_COLLECTION].create_index([("studentId", ASCENDING)], unique=True)
        db[QUIZZES_COLLECTION].create_index([("quizId", ASCENDING)], unique=True)
        db[QUIZZES_COLLECTION].create_index([("studentId", ASCENDING)])
        db[KNOWLEDGE_GRAPH_COLLECTION].create_index(
            [("concept", ASCENDING)], unique=True
        )
        db[ROADMAPS_COLLECTION].create_index([("studentId", ASCENDING)], unique=True)
        db[USERS_COLLECTION].create_index([("email", ASCENDING)], unique=True)
        db[USERS_COLLECTION].create_index([("phone", ASCENDING)])
        db[LIVE_CLASSES_COLLECTION].create_index(
            [("classId", ASCENDING)], unique=True
        )
        db[LIVE_CLASSES_COLLECTION].create_index([("scheduledAt", ASCENDING)])
        db[LIVE_CLASSES_COLLECTION].create_index([("subject", ASCENDING)])
        db[LIVE_CLASSES_COLLECTION].create_index([("teacherId", ASCENDING)])
        db[LEARNING_EVENTS_COLLECTION].create_index([("studentId", ASCENDING)])
        db[LEARNING_EVENTS_COLLECTION].create_index([("attemptedAt", ASCENDING)])
        db[CONCEPT_MASTERY_COLLECTION].create_index(
            [("studentId", ASCENDING), ("concept", ASCENDING)],
            unique=True,
        )
        db[QUESTIONS_COLLECTION].create_index(
            [("questionId", ASCENDING)], unique=True
        )
        db[QUESTIONS_COLLECTION].create_index([("chapter", ASCENDING)])
        db[QUESTIONS_COLLECTION].create_index([("concept", ASCENDING)])
        db[QUIZ_ATTEMPTS_COLLECTION].create_index([("studentId", ASCENDING)])
        db[QUIZ_ATTEMPTS_COLLECTION].create_index([("attemptedAt", ASCENDING)])
        db[QUIZ_CATALOG_COLLECTION].create_index(
            [("quizId", ASCENDING)], unique=True
        )
        db[QUIZ_CATALOG_COLLECTION].create_index([("type", ASCENDING)])
        db[QUIZ_CATALOG_COLLECTION].create_index([("status", ASCENDING)])
        db[CYOT_TESTS_COLLECTION].create_index(
            [("quizId", ASCENDING)], unique=True
        )
        db[CYOT_TESTS_COLLECTION].create_index([("studentId", ASCENDING)])
        db[JOURNEY_PROGRESS_COLLECTION].create_index(
            [("studentId", ASCENDING), ("subject", ASCENDING)],
            unique=True,
        )

    return _client[DB_NAME]


def get_db() -> Database:
    if _client is None:
        return init_mongo()
    return _client[DB_NAME]


def get_journey_progress_collection() -> Collection:
    return get_db()[JOURNEY_PROGRESS_COLLECTION]


def get_students_collection() -> Collection:
    return get_db()[STUDENTS_COLLECTION]


def get_quizzes_collection() -> Collection:
    return get_db()[QUIZZES_COLLECTION]


def get_knowledge_graph_collection() -> Collection:
    return get_db()[KNOWLEDGE_GRAPH_COLLECTION]


def get_roadmaps_collection() -> Collection:
    return get_db()[ROADMAPS_COLLECTION]


def get_users_collection() -> Collection:
    return get_db()[USERS_COLLECTION]


def get_live_classes_collection() -> Collection:
    return get_db()[LIVE_CLASSES_COLLECTION]


def get_learning_events_collection() -> Collection:
    return get_db()[LEARNING_EVENTS_COLLECTION]


def get_concept_mastery_collection() -> Collection:
    return get_db()[CONCEPT_MASTERY_COLLECTION]


def get_questions_collection() -> Collection:
    return get_db()[QUESTIONS_COLLECTION]


def get_quiz_attempts_collection() -> Collection:
    return get_db()[QUIZ_ATTEMPTS_COLLECTION]


def get_quiz_catalog_collection() -> Collection:
    return get_db()[QUIZ_CATALOG_COLLECTION]


def get_cyot_tests_collection() -> Collection:
    return get_db()[CYOT_TESTS_COLLECTION]


def close_mongo() -> None:
    global _client
    if _client is not None:
        _client.close()
        _client = None
