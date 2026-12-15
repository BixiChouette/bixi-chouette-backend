
import os
import pandas as pd
from dotenv import load_dotenv
from pathlib import Path

load_dotenv()


BASE_DIR = Path(__file__).resolve().parents[2]

def ingest_bronze(chemin=None) -> pd.DataFrame:
    # Limite par defaut a 100 000 lignes si OBSERVATION_LIMIT n'est pas defini
    raw_limit = (os.getenv("OBSERVATION_LIMIT") or "").strip()
    if raw_limit.lower() in ("none", "0"):
        limit = None
    elif raw_limit.isdigit():
        limit = int(raw_limit)
    else:
        limit = 100000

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
