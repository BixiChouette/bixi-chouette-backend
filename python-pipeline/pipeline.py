import json
import os
import sys
import traceback

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from extract.extract import extraire_bronze
from transform.clean_silver import nettoyer_vers_silver
from transform.compute_gold import calculer_gold
from load.load import charger_silver, charger_gold
from ingest.ingest import ingest_bronze

def executer_pipeline():
    print("Démarrage du pipeline")

    # 1. Extraction Bronze
    df_bronze = ingest_bronze()
    if df_bronze.empty:
        print("Aucune donnée dans Bronze. Exécutez d'abord l'import CSV.")
        return {"bronze": 0, "silver": 0, "gold": 0}

    # 2. Nettoyage et chargement Silver
    df_silver = nettoyer_vers_silver(df_bronze)
    charger_silver(df_silver)

    # 3. Calculs analytiques et chargement Gold
    stats_gold = calculer_gold(df_silver)
    charger_gold(stats_gold)

    print("Pipeline terminé")

    # Nombre de lignes traitées à chaque étape, renvoyé à NestJS
    return {
        "bronze": len(df_bronze),
        "silver": len(df_silver),
        "gold": len(stats_gold),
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