from app.services.decision_engine import generate_recommendation

recommendation = generate_recommendation("STU001")

print(recommendation)