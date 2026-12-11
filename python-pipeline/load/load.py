import os
from datetime import datetime, timezone
from dotenv import load_dotenv
from pymongo import MongoClient

load_dotenv()

def get_collection(nom):
    # On utilise l'adresse MongoDB du fichier .env ou localhost par défaut
    uri = os.getenv("MONGODB_URI", "mongodb://localhost:27017")
    client = MongoClient(uri)
    db = client.get_default_database(default="bixi_chouette")
    return db[nom]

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
