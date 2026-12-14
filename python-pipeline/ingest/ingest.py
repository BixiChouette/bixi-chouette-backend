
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

    if chemin:
        source = chemin
    else:
        source = os.getenv("BIXI_CSV_URL")

        if not source:
            raise ValueError(
                "BIXI_CSV_URL is not configured. "
                "Please provide your Azure Blob SAS URL."
            )

    return pd.read_csv(
        source,
        dtype=str,
        keep_default_na=False,
        nrows=limit
    )
