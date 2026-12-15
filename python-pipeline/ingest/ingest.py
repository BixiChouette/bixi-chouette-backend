
import os
import pandas as pd
from dotenv import load_dotenv
from pathlib import Path

load_dotenv()


BASE_DIR = Path(__file__).resolve().parents[2]

def ingest_bronze(chemin=None) -> pd.DataFrame:
    raw_limit = os.getenv("OBSERVATION_LIMIT")
    limit = int(raw_limit) if raw_limit and raw_limit.isdigit() else None

    if chemin:
        source = chemin
    else:
        source = os.getenv(
            "BIXI_CSV_URL",
            str(BASE_DIR / "data" / "bixi.csv")
        )

    return pd.read_csv(
        source,
        dtype=str,
        keep_default_na=False,
        nrows=limit
    )
