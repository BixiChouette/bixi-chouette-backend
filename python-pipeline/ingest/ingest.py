import os
import pandas as pd
from dotenv import load_dotenv
from pathlib import Path

load_dotenv()

BASE_DIR = Path(__file__).resolve().parents[2]

def ingest_bronze(chemin=None) -> pd.DataFrame:
    limit = os.getenv("OBSERVATION_LIMIT", None)
    if limit is not None:
        limit = int(limit)
    
    chemin = Path(chemin) if chemin else BASE_DIR / "data" / "bixi.csv"
    return pd.read_csv(chemin, dtype=str, keep_default_na=False, nrows=limit)
