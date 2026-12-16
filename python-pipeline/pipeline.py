import json
import os
import sys
import traceback

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from ingest.ingest import ingest_bronze
from extract.extract import extraire_bronze
from transform.clean_silver import nettoyer_vers_silver
from transform.compute_gold import calculer_gold_depuis_mongo
from load.load import charger_bronze, charger_silver, charger_gold, marquer_traites

def executer_pipeline():
    print("Démarrage du pipeline")

    df_csv = ingest_bronze()
    stats_bronze = charger_bronze(df_csv, source_file=os.getenv("CSV_FILE", "bixi.csv"))

    # 2. Bronze to Silver
    df_bronze = extraire_bronze()
    stats_silver = {"inserted": 0, "updated": 0}
    if not df_bronze.empty:
        df_silver_nouveau = nettoyer_vers_silver(df_bronze)
        stats_silver = charger_silver(df_silver_nouveau)
        marquer_traites(df_bronze["observation_hash"])

    # 3. Silver to Gold (lecture par lots sans tout charger en RAM)
    stats_gold, total_silver = calculer_gold_depuis_mongo()
    if total_silver == 0:
        print("Aucune donnée dans Silver.")
        return {"bronze": len(df_bronze), "silver": 0, "gold": 0, "bronze_import": stats_bronze, "silver_import": stats_silver}

    charger_gold(stats_gold)

    print("Pipeline terminé")

    # Nombre de lignes traitées à chaque étape, renvoyé à NestJS
    return {
        "bronze": len(df_bronze),
        "silver": total_silver,
        "gold": len(stats_gold),
        "bronze_import": stats_bronze,
        "silver_import": stats_silver,
    }


if __name__ == "__main__":
    try:
        resultat = executer_pipeline()
        # Dernière ligne de la sortie : lue par NestJS pour récupérer le résultat
        print("PIPELINE_RESULT " + json.dumps(resultat))
    except Exception:
        # La trace d'erreur va dans stderr, que NestJS enregistre
        traceback.print_exc()
        sys.exit(1)