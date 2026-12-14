
import json
import os
import sys
import traceback

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from ingest.ingest import ingest_bronze
from extract.extract import extraire_data, extraire_bronze
from models.dataQuality import DataQuality
from transform.clean_silver import nettoyer_vers_silver
from transform.compute_gold import calculer_gold
from load.load import (
    charger_bronze,
    charger_silver,
    charger_gold,
    marquer_traites,
)


def executer_pipeline():
    print("Démarrage du pipeline", flush=True)

    # 1. CSV -> Bronze
    df_csv = ingest_bronze()

    stats_bronze = charger_bronze(
        df_csv,
        source_file=os.getenv("CSV_FILE", "bixi.csv")
    )

    # 2. Bronze -> Silver
    df_bronze = extraire_bronze()

    stats_silver = {"inserted": 0, "updated": 0}

    if not df_bronze.empty:

        df_silver_nouveau = nettoyer_vers_silver(df_bronze)

        # Conserver les observation_hash pour les upserts MongoDB.
        # Cette association suppose que le nettoyage conserve
        # le même nombre de lignes et leur ordre.
        if len(df_silver_nouveau) != len(df_bronze):
            raise ValueError(
                "Le nettoyage a modifié le nombre de lignes. "
                "Impossible de réassocier les observation_hash automatiquement."
            )

        df_silver_nouveau["observation_hash"] = (
            df_bronze["observation_hash"].values
        )

        print("DEBUG Bronze columns:", df_bronze.columns.tolist(), flush=True)
        print("DEBUG Silver columns:", df_silver_nouveau.columns.tolist(), flush=True)

        assert "observation_hash" in df_silver_nouveau.columns, (
            "FATAL: observation_hash missing before charger_silver"
        )

        stats_silver = charger_silver(df_silver_nouveau)

        stats_silver = charger_silver(df_silver_nouveau)

        # Marquer Bronze comme traité uniquement après le chargement Silver.
        marquer_traites(df_bronze["observation_hash"])

    # 3. Silver -> Gold
    df_silver = extraire_data(DataQuality.SILVER)

    if df_silver.empty:
        print("Aucune donnée dans Silver.", flush=True)

        return {
            "bronze": len(df_bronze),
            "silver": 0,
            "gold": 0,
            "bronze_import": stats_bronze,
            "silver_import": stats_silver,
        }

    stats_gold = calculer_gold(df_silver)
    charger_gold(stats_gold)

    print("Pipeline terminé", flush=True)

    return {
        "bronze": len(df_bronze),
        "silver": len(df_silver),
        "gold": len(stats_gold),
        "bronze_import": stats_bronze,
        "silver_import": stats_silver,
    }


if __name__ == "__main__":
    try:
        resultat = executer_pipeline()

        print(
            "PIPELINE_RESULT " + json.dumps(resultat),
            flush=True
        )

    except Exception:
        traceback.print_exc()
        sys.exit(1)
