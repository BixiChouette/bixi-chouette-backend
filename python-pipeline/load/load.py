import os
import json
import hashlib
from datetime import datetime, timezone
from dotenv import load_dotenv
from pymongo import MongoClient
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
    col.create_index("observation_hash", unique=True)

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

    try:
        col.insert_many(docs, ordered=False)
        doublons = 0
    except BulkWriteError as e:
        erreurs = e.details["writeErrors"] 
        if any(err["code"] != 11000 for err in erreurs):  # Filter out duplicate key errors (code 11000); re-raise anything else
            raise
        doublons = len(erreurs)

    inseres = len(docs) - doublons
    print(f"Bronze : {inseres} insérés, {doublons} doublons ignorés ({source_file}).")
    return {"read": len(docs), "inserted": inseres, "duplicates": doublons}

def charger_silver(df, taille_lot=5000):
    if df.empty:
        return

    records = df.to_dict("records")
    col = get_collection("silver_trips")

    # Rafraîchissement complet : on vide la collection avant de réinsérer,
    # sinon chaque exécution du pipeline dupliquerait tous les trajets
    supprimes = col.delete_many({}).deleted_count
    print(f"{supprimes} anciens trajets supprimés de silver_trips.")

    # Insertion par paquets de 5 000
    for i in range(0, len(records), taille_lot):
        col.insert_many(records[i:i + taille_lot], ordered=False)

    print(f"{len(df)} trajets insérés dans silver_trips.")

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
        print(f"{len(stats)} statistiques enregistrées dans gold_stats.")
