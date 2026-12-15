import os
import json
import hashlib
from datetime import datetime, timezone
from dotenv import load_dotenv
from pymongo import MongoClient, ReplaceOne
from pymongo.errors import BulkWriteError
import pandas as pd

load_dotenv()

def get_collection(nom):
    # On utilise l'adresse MongoDB du fichier .env ou localhost par défaut
    uri = os.getenv("MONGODB_URI", "mongodb://localhost:27017")
    client = MongoClient(uri)
    db = client.get_default_database(default="bixi_chouette")
    return db[nom]

def calculer_hash(ligne: dict) -> str:
    brut = json.dumps(ligne, ensure_ascii=False, separators=(",", ":"))
    return hashlib.md5(brut.encode("utf-8")).hexdigest()

# Sources
# https://www.tutorialspoint.com/article/insert-in-mongodb-without-duplicates
# https://share.google/aimode/3MkChbeyxT51urxI8
def charger_bronze(df: pd.DataFrame, source_file: str):
    """Ajoute les trajets à bronze_trips"""
    if df.empty:
        return {"read": 0, "inserted": 0, "duplicates": 0}

    col = get_collection("bronze_trips")
    col.create_index("processed_at")

    maintenant = datetime.now(timezone.utc)
    docs = [
        {
            "rawData": ligne,
            "observation_hash": calculer_hash(ligne),
            "source_file": source_file,
            "imported_at": maintenant,
        }
        for ligne in df.to_dict("records")
    ]

    BATCH_SIZE = 5000
    inseres = 0
    doublons = 0

    for i in range(0, len(docs), BATCH_SIZE):
        batch = docs[i:i + BATCH_SIZE]

        try:
            resultat = col.insert_many(batch, ordered=False)
            inseres += len(resultat.inserted_ids)
        except BulkWriteError as e:
            erreurs = e.details["writeErrors"]
            if any(err["code"] != 11000 for err in erreurs):  # Filter out duplicate key errors (code 11000); re-raise anything else
                raise
            inseres += len(batch) - len(erreurs)
            doublons += len(erreurs)

    col.database.client.close()
    print(f"Bronze : {min(i + BATCH_SIZE, len(docs))}/{len(docs)} traités")
    print(f"Bronze : {inseres} insérés, {doublons} doublons ignorés ({source_file}).")
    return {"read": len(docs), "inserted": inseres, "duplicates": doublons}

# https://pymongo.readthedocs.io/en/stable/api/pymongo/operations.html#pymongo.operations.ReplaceOne
def charger_silver(df: pd.DataFrame, taille_lot=5000):
    if df.empty:
        return {"inserted": 0, "updated": 0}

    col = get_collection("silver_trips")
    # Index unique sparse : permet EXPRESS_IXSCAN sur observation_hash sans bloquer d'anciens trajets
    info = col.index_information().get("observation_hash_1")
    if info and "partialFilterExpression" in info:
        col.drop_index("observation_hash_1")
        info = None
    if not info:
        col.create_index("observation_hash", unique=True, sparse=True)

    inseres = 0
    mis_a_jour = 0
    for i in range(0, len(df), taille_lot):
        batch = df.iloc[i:i + taille_lot].to_dict("records")
        ops = [
            ReplaceOne({"observation_hash": r["observation_hash"]}, r, upsert=True)
            for r in batch
        ]
        res = col.bulk_write(ops, ordered=False)
        inseres += res.upserted_count
        mis_a_jour += res.modified_count

    col.database.client.close()
    stats = {"inserted": inseres, "updated": mis_a_jour}
    print(f"Silver : {stats['inserted']} ajoutés, {stats['updated']} mis à jour.")
    return stats

def marquer_traites(hashes, taille_lot=10000):
    """Marque des lignes bronze comme traitées (à appeler après l'écriture dans silver)."""
    col = get_collection("bronze_trips")
    maintenant = datetime.now(timezone.utc)
    hashes = list(hashes)
    for i in range(0, len(hashes), taille_lot):
        col.update_many(
            {"observation_hash": {"$in": hashes[i:i + taille_lot]}},
            {"$set": {"processed_at": maintenant}},
        )
    col.database.client.close()

def charger_gold(stats):
    if stats:
        col = get_collection("gold_stats")
        maintenant = datetime.now(timezone.utc)
        for s in stats:
            # On sauvegarde avec la catégorie, la période et la date de mise à jour
            periode = s.get("period", "all")
            doc = {
                "category": s["category"],
                "period": periode,
                "value": s["value"],
                "updated_at": maintenant,
            }
            col.update_one(
                {"category": s["category"], "period": periode},
                {"$set": doc},
                upsert=True,
            )
        col.database.client.close()
        print(f"{len(stats)} statistiques enregistrées dans gold_stats.")