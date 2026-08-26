"""Inject all JSON data files into MongoDB."""

from app.db.mongo import close_mongo, init_mongo
from app.db.seed import seed_all_from_json


def main() -> None:
    init_mongo()
    results = seed_all_from_json(force=True)
    print("MongoDB seed complete:")
    for collection, count in results.items():
        print(f"  {collection}: {count} document(s)")
    close_mongo()


if __name__ == "__main__":
    main()
