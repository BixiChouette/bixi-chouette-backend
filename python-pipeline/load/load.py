
import os
import json
import hashlib
from datetime import datetime, timezone
from contextlib import contextmanager

import pandas as pd
from dotenv import load_dotenv
from pymongo import MongoClient, ReplaceOne, UpdateOne
from pymongo.errors import BulkWriteError

load_dotenv()

BATCH_SIZE = 5000


@contextmanager
def get_collection(nom):
    """Ouvre une collection MongoDB et ferme proprement la connexion."""

    uri = os.getenv("MONGODB_URI", "mongodb://localhost:27017")

    with MongoClient(uri) as client:
        db = client.get_default_database(default="bixi_chouette")
        yield db[nom]


def calculer_hash(ligne: dict) -> str:
    """Calcule une empreinte stable pour identifier une observation."""

    brut = json.dumps(
        ligne,
        ensure_ascii=False,
        separators=(",", ":")
    )

    return hashlib.md5(brut.encode("utf-8")).hexdigest()


def charger_bronze(df: pd.DataFrame, source_file: str):
    """Ajoute les trajets à bronze_trips sans doublons."""

    if df.empty:
        return {"read": 0, "inserted": 0, "duplicates": 0}

    with get_collection("bronze_trips") as col:

        col.create_index("observation_hash", unique=True)
        col.create_index("processed_at")

        maintenant = datetime.now(timezone.utc)

        docs = [
            {
                "rawData": ligne,
                "observation_hash": calculer_hash(ligne),
                "source_file": source_file,
                "imported_at": maintenant,
                "processed_at": None,
            }
            for ligne in df.to_dict("records")
        ]

        inseres = 0
        doublons = 0

        for i in range(0, len(docs), BATCH_SIZE):
            batch = docs[i:i + BATCH_SIZE]

            try:
                resultat = col.insert_many(batch, ordered=False)
                inseres += len(resultat.inserted_ids)

            except BulkWriteError as e:
                erreurs = e.details.get("writeErrors", [])

                doublons_batch = sum(
                    1 for erreur in erreurs
                    if erreur["code"] == 11000
                )

                autres_erreurs = [
                    erreur for erreur in erreurs
                    if erreur["code"] != 11000
                ]

                doublons += doublons_batch
                inseres += len(batch) - len(erreurs)

                if autres_erreurs:
                    raise

            print(
                f"Bronze : {min(i + BATCH_SIZE, len(docs))}"
                f"/{len(docs)} traités",
                flush=True
            )

    stats = {
        "read": len(docs),
        "inserted": inseres,
        "duplicates": doublons,
    }

    print(f"Bronze : {stats}", flush=True)

    return stats


def charger_silver(df: pd.DataFrame):
    """Insère ou met à jour les trajets dans silver_trips."""

    if df.empty:
        return {"inserted": 0, "updated": 0}

    with get_collection("silver_trips") as col:

        col.create_index("observation_hash", unique=True)

        inseres = 0
        mis_a_jour = 0

        for i in range(0, len(df), BATCH_SIZE):

            batch = df.iloc[i:i + BATCH_SIZE].to_dict("records")

            ops = [
                ReplaceOne(
                    {"observation_hash": r["observation_hash"]},
                    r,
                    upsert=True
                )
                for r in batch
            ]

            resultat = col.bulk_write(ops, ordered=False)

            inseres += resultat.upserted_count
            mis_a_jour += resultat.matched_count

    stats = {
        "inserted": inseres,
        "updated": mis_a_jour,
    }

    print(f"Silver : {stats}", flush=True)

    return stats


def marquer_traites(hashes, taille_lot=10000):
    """Marque les observations Bronze après leur insertion dans Silver."""

    hashes = list(hashes)

    if not hashes:
        return 0

    maintenant = datetime.now(timezone.utc)
    total = 0

    with get_collection("bronze_trips") as col:

        for i in range(0, len(hashes), taille_lot):

            resultat = col.update_many(
                {
                    "observation_hash": {
                        "$in": hashes[i:i + taille_lot]
                    },
                    "processed_at": None,
                },
                {
                    "$set": {
                        "processed_at": maintenant
                    }
                }
            )

            total += resultat.modified_count

    print(f"Bronze : {total} observations marquées comme traitées.")

    return total


def charger_gold(stats):
    """Insère ou met à jour les statistiques dans gold_stats."""

    if not stats:
        return

    maintenant = datetime.now(timezone.utc)

    with get_collection("gold_stats") as col:

        col.create_index(
            [("category", 1), ("period", 1)],
            unique=True
        )

        ops = []

        for s in stats:

            periode = s.get("period", "all")

            doc = {
                "category": s["category"],
                "period": periode,
                "value": s["value"],
                "updated_at": maintenant,
            }

            ops.append(
                UpdateOne(
                    {
                        "category": s["category"],
                        "period": periode
                    },
                    {"$set": doc},
                    upsert=True
                )
            )

        for i in range(0, len(ops), BATCH_SIZE):
            col.bulk_write(
                ops[i:i + BATCH_SIZE],
                ordered=False
            )

    print(
        f"Gold : {len(stats)} statistiques enregistrées.",
        flush=True
    )
