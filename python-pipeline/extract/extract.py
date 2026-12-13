import os
import pandas as pd
from dotenv import load_dotenv
from pymongo import MongoClient
from models.dataQuality import DataQuality

load_dotenv()

def extraire_data(quality: DataQuality, limit: int | None = None, filtre: dict | None = None) -> pd.DataFrame:
    uri = os.getenv("MONGODB_URI", "mongodb://localhost:27017")

    with MongoClient(uri) as client:
        db = client.get_default_database(default="bixi_chouette")
        cursor = db[f"{quality.value}_trips"].find(filtre or {})

        if limit is not None:
            cursor = cursor.limit(limit)

        records = list(cursor)

    return pd.DataFrame(records)

def extraire_bronze(limit: int | None = None) -> pd.DataFrame:
    df = extraire_data(DataQuality.BRONZE, limit, {"processed_at": None})
    if df.empty:
        return df
    plat = pd.DataFrame(list(df["rawData"]))
    plat["observation_hash"] = df["observation_hash"].values
    return plat