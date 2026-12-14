import os
import pandas as pd
from dotenv import load_dotenv
from pymongo import MongoClient

load_dotenv()

# Seules ces colonnes servent au nettoyage : inutile de charger le reste du CSV en mémoire
CHAMPS = [
    "STARTSTATIONNAME",
    "ENDSTATIONNAME",
    "STARTSTATIONARRONDISSEMENT",
    "ENDSTATIONARRONDISSEMENT",
    "STARTTIMEMS",
    "ENDTIMEMS",
]

def extraire_bronze():
    """Extrait les données brutes depuis la collection bronze_trips."""
    # On utilise l'adresse du fichier .env ou localhost par défaut
    uri = os.getenv("MONGODB_URI", "mongodb://localhost:27017")
    # Nombre max de lignes lues (réglable sans toucher au code : variable PIPELINE_ROW_LIMIT)
    limite = int(os.getenv("PIPELINE_ROW_LIMIT", "20000"))

    client = MongoClient(uri)
    db = client.get_default_database(default="bixi_chouette")

    # La projection demande à MongoDB de ne renvoyer que les champs utiles
    projection = {f"rawData.{champ}": 1 for champ in CHAMPS}
    projection["_id"] = 0

    docs = db["bronze_trips"].find({}, projection).limit(limite)
    lignes = [d.get("rawData", {}) for d in docs]
    client.close()

    # columns=CHAMPS garantit que toutes les colonnes existent (NaN si absentes)
    return pd.DataFrame(lignes, columns=CHAMPS)