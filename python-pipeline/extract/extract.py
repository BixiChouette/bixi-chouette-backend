
import os
import pandas as pd
from dotenv import load_dotenv
from pymongo import MongoClient

from models.dataQuality import DataQuality

load_dotenv()


def extraire_data(
    quality: DataQuality,
    limit: int | None = None,
    filtre: dict | None = None,
    projection: dict | None = None,
) -> pd.DataFrame:
    """
    Extrait les données d'une collection MongoDB selon leur niveau de qualité.
    """

    uri = os.getenv("MONGODB_URI", "mongodb://localhost:27017")

    with MongoClient(uri) as client:
        db = client.get_default_database(default="bixi_chouette")

        collection = db[f"{quality.value}_trips"]

        cursor = collection.find(
            filtre or {},
            projection
        )

        if limit is not None and limit > 0:
            cursor = cursor.limit(limit)

        records = list(cursor)

    return pd.DataFrame(records)


def extraire_bronze(limit: int | None = None) -> pd.DataFrame:
    """
    Extrait uniquement les observations Bronze non traitées.
    Déplie rawData et conserve observation_hash pour le suivi.
    """

    if limit is None:
        limit = int(os.getenv("PIPELINE_ROW_LIMIT", "20000"))

    df = extraire_data(
        quality=DataQuality.BRONZE,
        limit=limit,
        filtre={"processed_at": None},
        projection={
            "_id": 0,
            "rawData": 1,
            "observation_hash": 1,
        },
    )

    if df.empty:
        return pd.DataFrame()

    # Protection contre les rawData manquants ou invalides
    raw_data = [
        item if isinstance(item, dict) else {}
        for item in df["rawData"]
    ]

    plat = pd.DataFrame(raw_data)

    # Indispensable pour marquer les observations comme traitées
    plat["observation_hash"] = df["observation_hash"].values

    return plat
