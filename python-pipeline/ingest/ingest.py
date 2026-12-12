import os
import pandas as pd
from dotenv import load_dotenv
from pathlib import Path

load_dotenv()

BASE_DIR = Path(__file__).resolve().parents[2]

def ingest_bronze():
    return pd.read_csv(BASE_DIR / "data" / "bixi.csv")

df = ingest_bronze()

print(df.head())
