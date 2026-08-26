from app.services.student_intelligence import *

student = get_student("STU001")
print("Student:")
print(student)

print("-" * 50)

quizzes = get_student_quizzes("STU001")
print("Quizzes:")
print(quizzes)

print("-" * 50)

print("Overall Accuracy:")
print(calculate_overall_accuracy(quizzes))

print("-" * 50)

print("Subject Accuracy:")
print(calculate_subject_accuracy(quizzes))

print("-" * 50)

print("Weak Concepts:")
print(identify_weak_concepts(quizzes))

print("-" * 50)

print("Strong Concepts:")
print(identify_strong_concepts(quizzes))

print("-" * 50)

print("Confidence Score:")
print(calculate_confidence_score(quizzes))

print("-" * 50)

print("Learning Velocity:")
print(calculate_learning_velocity(quizzes))

print("-" * 50)

print("Complete Profile:")
print(generate_student_profile("STU001"))