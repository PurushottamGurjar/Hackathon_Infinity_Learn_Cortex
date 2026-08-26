from datetime import datetime

from app.db.learning_repository import list_concept_mastery
from app.db.student_repository import get_quizzes_by_student, get_student_by_id


# Retrieve a student record from MongoDB.
def get_student(student_id: str):
    """
    Returns the student object for the given student ID.
    """

    return get_student_by_id(student_id)


# Fetch all quizzes attempted by a specific student.
def get_student_quizzes(student_id: str):
    """
    Returns all quizzes attempted by the given student.
    """

    return get_quizzes_by_student(student_id)


# Calculate the average accuracy across all quizzes.
def calculate_overall_accuracy(quizzes):
    """
    Calculate the average accuracy of all quizzes.
    """

    if not quizzes:
        return 0

    total_accuracy = sum(quiz["accuracy"] for quiz in quizzes)

    return round(total_accuracy / len(quizzes), 2)


# Calculate average accuracy for each subject separately.
def calculate_subject_accuracy(quizzes):
    """
    Calculate average accuracy for each subject.
    """

    subject_scores = {}

    for quiz in quizzes:
        subject = quiz["subject"]

        if subject not in subject_scores:
            subject_scores[subject] = []

        subject_scores[subject].append(quiz["accuracy"])

    result = {}

    for subject, scores in subject_scores.items():
        result[subject] = round(sum(scores) / len(scores), 2)

    return result


# Identify concepts that need improvement because their accuracy is below 60%.
def identify_weak_concepts(quizzes):
    """
    Identify concepts having accuracy below 60%.
    """

    weak_concepts = []

    for quiz in quizzes:
        if quiz["accuracy"] < 60:
            weak_concepts.append({
                "concept": quiz["chapter"],
                "accuracy": quiz["accuracy"]
            })

    return weak_concepts


# Identify concepts that the student is performing strongly on.
def identify_strong_concepts(quizzes):
    """
    Identify concepts having accuracy greater than or equal to 80%.
    """

    strong_concepts = []

    for quiz in quizzes:
        if quiz["accuracy"] >= 80:
            strong_concepts.append(quiz["chapter"])

    return strong_concepts


# Estimate a confidence score from recent quiz performance.
def calculate_confidence_score(quizzes):
    """
    Estimate confidence score using average accuracy
    and recent quiz performance.
    """

    if not quizzes:
        return 0

    confidence = calculate_overall_accuracy(quizzes)

    last_score = quizzes[-1]["accuracy"]

    if last_score >= 80:
        confidence += 5
    elif last_score < 40:
        confidence -= 5

    return max(0, min(100, round(confidence)))


# Calculate a retention score based on the student's last revision date.
def calculate_retention_score(student):
    """
    Calculate retention score using last revision date.
    """

    if not student:
        return 50

    if student.get("retentionScore") is not None:
        return student["retentionScore"]

    last_revision = student.get("lastRevisionDate")

    if not last_revision:
        return 50

    last_revision = datetime.strptime(last_revision[:10], "%Y-%m-%d")

    days = (datetime.now() - last_revision).days

    if days <= 3:
        return 90
    elif days <= 7:
        return 75
    elif days <= 15:
        return 60
    else:
        return 40


# Determine whether the student's performance is improving, declining, or staying stable.
def calculate_learning_velocity(quizzes):
    """
    Determine whether performance is improving or declining.
    """

    if len(quizzes) < 2:
        return "Not Enough Data"

    first = quizzes[0]["accuracy"]
    last = quizzes[-1]["accuracy"]

    difference = last - first

    if difference > 10:
        return "Improving"
    elif difference < -10:
        return "Declining"
    else:
        return "Stable"


def _profile_from_mastery(student_id: str, student: dict):
    """Build profile from concept mastery documents when available."""
    mastery_docs = list_concept_mastery(student_id)
    if not mastery_docs:
        return None

    concept_mastery = {doc["concept"]: doc["mastery"] for doc in mastery_docs}

    weak_concepts = [
        {
            "concept": doc["concept"],
            "mastery": doc["mastery"],
            "accuracy": doc["mastery"],
            "classification": doc["classification"],
            "attempts": doc.get("attempts", 0),
            "correct": doc.get("correct", 0),
            "history": doc.get("history", []),
            "subject": doc.get("subject"),
        }
        for doc in mastery_docs
        if doc.get("classification") == "Weak"
    ]
    weak_concepts.sort(key=lambda item: item["mastery"])

    average_concepts = [
        {
            "concept": doc["concept"],
            "mastery": doc["mastery"],
            "classification": "Average",
        }
        for doc in mastery_docs
        if doc.get("classification") == "Average"
    ]

    strong_concepts = [
        {
            "concept": doc["concept"],
            "mastery": doc["mastery"],
            "classification": "Strong",
        }
        for doc in mastery_docs
        if doc.get("classification") == "Strong"
    ]

    overall = (
        round(sum(concept_mastery.values()) / len(concept_mastery), 2)
        if concept_mastery
        else 0
    )

    subject_buckets: dict[str, list[float]] = {}
    for doc in mastery_docs:
        subject = doc.get("subject") or "Unknown"
        subject_buckets.setdefault(subject, []).append(doc["mastery"])

    subject_accuracy = {
        subject: round(sum(scores) / len(scores), 2)
        for subject, scores in subject_buckets.items()
    }

    recent = sorted(
        mastery_docs,
        key=lambda d: d.get("updatedAt") or "",
        reverse=True,
    )
    velocity = "Not Enough Data"
    if len(recent) >= 2:
        # Compare average of newest half vs older half of mastery values
        mid = max(1, len(recent) // 2)
        newer = sum(d["mastery"] for d in recent[:mid]) / mid
        older = sum(d["mastery"] for d in recent[mid:]) / max(1, len(recent) - mid)
        delta = newer - older
        if delta > 5:
            velocity = "Improving"
        elif delta < -5:
            velocity = "Declining"
        else:
            velocity = "Stable"

    confidence = student.get("confidenceScore")
    if confidence is None:
        confidence = round(sum(d["mastery"] for d in recent[:5]) / min(5, len(recent)), 2)

    return {
        "student": student,
        "overallAccuracy": student.get("overallAccuracy", overall),
        "subjectAccuracy": subject_accuracy,
        "weakConcepts": weak_concepts,
        "averageConcepts": average_concepts,
        "strongConcepts": [c["concept"] for c in strong_concepts],
        "strongConceptDetails": strong_concepts,
        "conceptMastery": concept_mastery,
        "conceptClassifications": {
            doc["concept"]: doc["classification"] for doc in mastery_docs
        },
        "confidenceScore": confidence,
        "retentionScore": calculate_retention_score(student),
        "learningVelocity": velocity,
        "source": "concept_mastery",
    }


# Build a complete intelligence profile for a student.
def generate_student_profile(student_id):
    """
    Generate complete intelligence profile for a student.

    Prefers concept-mastery history when learning events exist;
    falls back to legacy quiz aggregates otherwise.
    """

    student = get_student(student_id)
    if student is None:
        return {
            "student": None,
            "overallAccuracy": 0,
            "subjectAccuracy": {},
            "weakConcepts": [],
            "strongConcepts": [],
            "confidenceScore": 0,
            "retentionScore": 50,
            "learningVelocity": "Not Enough Data",
        }

    mastery_profile = _profile_from_mastery(student_id, student)
    if mastery_profile:
        return mastery_profile

    quizzes = get_student_quizzes(student_id)

    return {
        "student": student,
        "overallAccuracy": calculate_overall_accuracy(quizzes),
        "subjectAccuracy": calculate_subject_accuracy(quizzes),
        "weakConcepts": identify_weak_concepts(quizzes),
        "strongConcepts": identify_strong_concepts(quizzes),
        "conceptMastery": {},
        "confidenceScore": calculate_confidence_score(quizzes),
        "retentionScore": calculate_retention_score(student),
        "learningVelocity": calculate_learning_velocity(quizzes),
        "source": "quizzes",
    }
