import os
import pandas as pd
from dotenv import load_dotenv
from pymongo import MongoClient

load_dotenv()

def extraire_bronze():
    """Extrait les données brutes depuis la collection bronze_trips."""
    # On utilise l'adresse du fichier .env ou localhost par défaut
    uri = os.getenv("MONGODB_URI", "mongodb://localhost:27017")
    client = MongoClient(uri)
    db = client.get_default_database(default="bixi_chouette")
    docs = db["bronze_trips"].find({}, {"rawData": 1, "_id": 0}).limit(100000)
    lignes = [d.get("rawData", {}) for d in docs]
    client.close()

    return pd.DataFrame(lignes)
