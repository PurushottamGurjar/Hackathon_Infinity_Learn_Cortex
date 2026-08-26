from app.db.student_repository import get_knowledge_graph


def load_knowledge_graph():
    """
    Load the knowledge graph from MongoDB.
    """

    return get_knowledge_graph()


def get_concept(concept_name):
    """
    Returns complete details of a concept.
    """

    graph = load_knowledge_graph()

    if isinstance(graph, dict):
        for key, concept in graph.items():
            if isinstance(concept, dict):
                if key.lower() == concept_name.lower():
                    return concept

                concept_label = concept.get("concept") or concept.get("name")
                if concept_label and concept_label.lower() == concept_name.lower():
                    return concept

        return None

    for concept in graph:
        if isinstance(concept, dict):
            concept_label = concept.get("concept") or concept.get("name")
            if concept_label and concept_label.lower() == concept_name.lower():
                return concept

    return None


def get_prerequisites(concept_name):
    """
    Returns prerequisite concepts.
    """

    concept = get_concept(concept_name)

    if concept:
        return concept.get("prerequisites", [])

    return []


def get_next_concepts(concept_name):
    """
    Returns concepts that come after the given concept.
    """

    concept = get_concept(concept_name)

    if concept:
        return concept.get("nextConcepts", [])

    return []


def get_concept_difficulty(concept_name):
    """
    Returns difficulty level of a concept.
    """

    concept = get_concept(concept_name)

    if concept:
        return concept.get("difficulty")

    return None


def get_learning_time(concept_name):
    """
    Returns estimated learning time (minutes).
    """

    concept = get_concept(concept_name)

    if concept:
        return concept.get("estimatedLearningTime")

    return None


def get_importance(concept_name):
    """
    Returns importance of a concept.
    """

    concept = get_concept(concept_name)

    if concept:
        return concept.get("importance")

    return None


def get_resources(concept_name):
    """
    Returns recommended learning resources.
    """

    concept = get_concept(concept_name)

    if concept:
        return concept.get("recommendedResources", [])

    return []


def concept_exists(concept_name):
    """
    Checks whether the concept exists.
    """

    return get_concept(concept_name) is not None