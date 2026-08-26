from app.db.student_repository import get_roadmap_by_student
from app.services.student_intelligence import generate_student_profile
from app.services.knowledge_graph_service import (
    get_prerequisites,
    get_learning_time,
    get_next_concepts,
)


def prioritize_weak_concepts(profile):
    weak_concepts = profile.get("weakConcepts", [])
    return sorted(
        weak_concepts,
        key=lambda concept: concept.get("mastery", concept.get("accuracy", 100)),
    )


def find_prerequisite_concepts(profile):
    prerequisites = []
    for concept in prioritize_weak_concepts(profile):
        for item in get_prerequisites(concept["concept"]):
            if item not in prerequisites:
                prerequisites.append(item)
    return prerequisites


def _first_roadmap_pending(student_id: str) -> dict | None:
    roadmap = get_roadmap_by_student(student_id) or {}
    for step in roadmap.get("roadmap") or []:
        status = str(step.get("status") or "").lower()
        if status in {"pending", "active", "in_progress"}:
            return step
    steps = roadmap.get("roadmap") or []
    return steps[0] if steps else None


def select_next_learning_action(student_id):
    profile = generate_student_profile(student_id)
    weak_concepts = prioritize_weak_concepts(profile)

    if not weak_concepts:
        pending = _first_roadmap_pending(student_id)
        if pending:
            concept = pending.get("chapter") or "your first chapter"
            return {
                "action": f"Start {concept}",
                "priority": "Medium",
                "reason": f"No weak concepts yet — begin with {concept} from your roadmap.",
                "estimatedTime": int(
                    pending.get("estimatedTime")
                    or get_learning_time(str(concept))
                    or 45
                ),
                "concept": concept,
                "subject": pending.get("subject"),
            }
        return {
            "action": "Explore your roadmap",
            "priority": "Low",
            "reason": "No practice data yet. Start any chapter to personalize coaching.",
            "estimatedTime": 30,
        }

    weakest = weak_concepts[0]
    concept = weakest["concept"]
    accuracy = weakest.get("mastery", weakest.get("accuracy", 0))
    estimated_time = get_learning_time(concept) or 45

    if accuracy < 40:
        priority = "Critical"
    elif accuracy < 60:
        priority = "High"
    else:
        priority = "Medium"

    return {
        "action": f"Revise {concept}",
        "priority": priority,
        "reason": f"{concept} has only {accuracy}% mastery.",
        "estimatedTime": estimated_time,
        "concept": concept,
        "subject": weakest.get("subject"),
    }


def generate_learning_plan(student_id):
    recommendation = select_next_learning_action(student_id)
    action = recommendation["action"]
    concept = recommendation.get("concept") or action.replace("Revise ", "").replace(
        "Start ", ""
    )

    if not str(action).startswith("Revise "):
        return {
            "today": [
                action,
                f"Watch intro lecture for {concept}",
                "Attempt a short practice set",
            ],
            "tomorrow": [f"Continue {concept}", "Take a quick checkpoint quiz"],
        }

    next_concepts = get_next_concepts(concept)

    today = [
        action,
        "Practice 20 MCQs",
        "Review mistakes",
    ]

    tomorrow = []
    if next_concepts:
        tomorrow.append(f"Study {next_concepts[0]}")
    else:
        tomorrow.append("Take Topic Test")

    return {
        "today": [action, "Practice 20 MCQs", "Review mistakes"],
        "tomorrow": (
            [f"Study {next_concepts[0]}"] if next_concepts else ["Take Topic Test"]
        ),
    }


def generate_recommendation(student_id):
    recommendation = select_next_learning_action(student_id)
    profile = generate_student_profile(student_id)
    student = profile.get("student") or {}
    return {
        "studentId": student_id,
        "studentName": student.get("name") or "Learner",
        "goal": student.get("goal") or {},
        "recommendation": recommendation,
        "learningPlan": generate_learning_plan(student_id),
        "prerequisites": find_prerequisite_concepts(profile),
    }
