import json
from pathlib import Path

from app.db.mongo import (
    get_knowledge_graph_collection,
    get_questions_collection,
    get_quiz_catalog_collection,
    get_quizzes_collection,
    get_roadmaps_collection,
    get_students_collection,
)

DATA_DIR = Path(__file__).parent.parent / "data"


def seed_all_from_json(force: bool = False) -> dict[str, int]:
    """Inject all app/data JSON files into MongoDB."""
    from app.db.user_repository import upsert_demo_stu001_user
    from app.db.seed_progress import seed_learning_events

    upsert_demo_stu001_user()
    return {
        "students": seed_students(force=force),
        "quizzes": seed_quizzes(force=force),
        "knowledge_graph": seed_knowledge_graph(force=force),
        "roadmaps": seed_roadmaps(force=force),
        "questions": seed_questions(force=force),
        "quiz_catalog": seed_quiz_catalog(force=force),
        "learning_events": seed_learning_events(student_id="STU001", force=force),
        "users": 1,
    }


def seed_students(force: bool = False) -> int:
    collection = get_students_collection()
    if not force and collection.count_documents({}) > 0:
        return 0

    with open(DATA_DIR / "students.json", "r", encoding="utf-8") as file:
        students = json.load(file)

    for student in students:
        payload = dict(student)
        payload.pop("_id", None)
        collection.update_one(
            {"studentId": payload["studentId"]},
            {"$set": payload},
            upsert=True,
        )

    return len(students)


def seed_quizzes(force: bool = False) -> int:
    collection = get_quizzes_collection()
    if not force and collection.count_documents({}) > 0:
        return 0

    with open(DATA_DIR / "quizzes.json", "r", encoding="utf-8") as file:
        quizzes = json.load(file)

    for quiz in quizzes:
        payload = dict(quiz)
        payload.pop("_id", None)
        collection.update_one(
            {"quizId": payload["quizId"]},
            {"$set": payload},
            upsert=True,
        )

    return len(quizzes)


def seed_knowledge_graph(force: bool = False) -> int:
    """Always upsert KG so quiz prerequisite chains stay current."""
    _ = force
    collection = get_knowledge_graph_collection()

    with open(DATA_DIR / "knowledge_graph.json", "r", encoding="utf-8") as file:
        graph = json.load(file)

    count = 0
    for concept_name, concept_data in graph.items():
        payload = dict(concept_data)
        payload.pop("_id", None)
        payload["concept"] = concept_name
        collection.update_one(
            {"concept": concept_name},
            {"$set": payload},
            upsert=True,
        )
        count += 1

    return count


def seed_questions(force: bool = False) -> int:
    """Always upsert question bank so diagnostic quizzes stay current."""
    _ = force
    collection = get_questions_collection()

    with open(DATA_DIR / "questions.json", "r", encoding="utf-8") as file:
        questions = json.load(file)

    for question in questions:
        payload = dict(question)
        payload.pop("_id", None)
        collection.update_one(
            {"questionId": payload["questionId"]},
            {"$set": payload},
            upsert=True,
        )

    return len(questions)


def seed_quiz_catalog(force: bool = False) -> int:
    """Always upsert quiz module catalog (weekly / monthly / ILTS / chapter)."""
    _ = force
    collection = get_quiz_catalog_collection()

    with open(DATA_DIR / "quiz_catalog.json", "r", encoding="utf-8") as file:
        packs = json.load(file)

    for pack in packs:
        payload = dict(pack)
        payload.pop("_id", None)
        collection.update_one(
            {"quizId": payload["quizId"]},
            {"$set": payload},
            upsert=True,
        )

    return len(packs)


def seed_roadmaps(force: bool = False) -> int:
    """Always upsert roadmaps from JSON so subject-tagged topics stay current."""
    _ = force  # kept for seed_all_from_json signature compatibility
    collection = get_roadmaps_collection()

    with open(DATA_DIR / "roadmap.json", "r", encoding="utf-8") as file:
        roadmaps = json.load(file)

    for roadmap in roadmaps:
        payload = dict(roadmap)
        payload.pop("_id", None)
        collection.update_one(
            {"studentId": payload["studentId"]},
            {"$set": payload},
            upsert=True,
        )

    return len(roadmaps)
