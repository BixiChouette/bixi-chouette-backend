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
    uri = os.getenv("MONGODB_URI", "mongodb://localhost:27017")

    with MongoClient(uri) as client:
        db = client.get_default_database(default="bixi_chouette")
        cursor = db[f"{quality.value}_trips"].find(filtre or {}, projection)

        if limit is not None and limit > 0:
            cursor = cursor.limit(limit)

        records = list(cursor)

    return pd.DataFrame(records)

def extraire_bronze(limit: int | None = None) -> pd.DataFrame:
    # Limite par lot pour eviter de charger des millions de documents en RAM
    if limit is None:
        raw_limit = os.getenv("PIPELINE_ROW_LIMIT") or os.getenv("OBSERVATION_LIMIT", "100000")
        limit = int(raw_limit) if raw_limit and raw_limit.isdigit() else 100000

    df = extraire_data(
        DataQuality.BRONZE,
        limit,
        {"processed_at": None},
        {"rawData": 1, "observation_hash": 1, "_id": 0},
    )
    if df.empty:
        return df
    plat = pd.DataFrame(list(df["rawData"]))
    plat["observation_hash"] = df["observation_hash"].values
    return plat