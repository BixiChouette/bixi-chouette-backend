from collections import Counter
import os
from dotenv import load_dotenv
from pymongo import MongoClient


def calculer_bloc_gold(df_bloc, periode):
    """Calcule les indicateurs KPI et les 4 graphiques pour une période donnée."""
    total_trajets = int(len(df_bloc))
    duree_totale_sec = float(df_bloc["duration"].sum())
    duree_moyenne_min = round((duree_totale_sec / total_trajets) / 60, 2) if total_trajets > 0 else 0.0

    return [
        # Indicateurs principaux (KPI) pour les cartes du tableau de bord
        {
            "category": "kpi_global",
            "period": periode,
            "value": {
                "total_trajets": total_trajets,
                "duree_totale_sec": round(duree_totale_sec, 2),
                "duree_moyenne_min": duree_moyenne_min,
            },
        },

        # Q1 : Quartiers de départ les plus populaires
        {
            "category": "top_arrondissements",
            "period": periode,
            "value": df_bloc["start_arrondissement"].astype(str).value_counts().head(10).to_dict(),
        },

        # Q2 : Utilisation selon l'heure de la journée (0h à 23h)
        {
            "category": "utilisation_par_heure",
            "period": periode,
            "value": df_bloc["start_time"].dt.hour.astype(str).value_counts().sort_index().to_dict(),
        },

        # Q3 : Top 20 des stations d'arrivée
        {
            "category": "top_destinations",
            "period": periode,
            "value": df_bloc["end_station"].astype(str).value_counts().head(20).to_dict(),
        },

        # Q4 : Utilisation par mois (saisonnalité)
        {
            "category": "utilisation_par_mois",
            "period": periode,
            "value": df_bloc["start_time"].dt.month.astype(str).value_counts().sort_index().to_dict(),
        },
    ]


def calculer_gold(df):
    """Calcule les statistiques Gold globales et aussi mois par mois pour les filtres."""
    if df.empty:
        return []

    # D'abord les statistiques globales ("all")
    stats = calculer_bloc_gold(df, "all")

    # Ensuite on découpe par mois (ex: "2025-05") pour filtrer par date dans l'API
    df_temp = df.copy()
    df_temp["mois_cle"] = df_temp["start_time"].dt.strftime("%Y-%m")
    for mois, df_mois in df_temp.groupby("mois_cle"):
        stats.extend(calculer_bloc_gold(df_mois, str(mois)))

    return stats


def _nouveau_compteur():
    return {
        "total": 0,
        "duree": 0.0,
        "arr": Counter(),
        "dest": Counter(),
        "heures": Counter(),
        "mois": Counter(),
    }


def _finaliser_compteur(b, periode):
    total_trajets = b["total"]
    duree_totale_sec = round(b["duree"], 2)
    duree_moyenne_min = round((duree_totale_sec / total_trajets) / 60, 2) if total_trajets > 0 else 0.0
    heures_triees = {str(h): b["heures"][h] for h in sorted(b["heures"])}
    mois_tries = {str(m): b["mois"][m] for m in sorted(b["mois"])}

    return [
        {
            "category": "kpi_global",
            "period": periode,
            "value": {
                "total_trajets": total_trajets,
                "duree_totale_sec": duree_totale_sec,
                "duree_moyenne_min": duree_moyenne_min,
            },
        },
        {
            "category": "top_arrondissements",
            "period": periode,
            "value": dict(b["arr"].most_common(10)),
        },
        {
            "category": "utilisation_par_heure",
            "period": periode,
            "value": heures_triees,
        },
        {
            "category": "top_destinations",
            "period": periode,
            "value": dict(b["dest"].most_common(20)),
        },
        {
            "category": "utilisation_par_mois",
            "period": periode,
            "value": mois_tries,
        },
    ]


def calculer_gold_depuis_mongo(batch_size=50000):
    """Lit silver_trips par lots en streaming pour eviter de saturer la RAM."""
    load_dotenv()
    uri = os.getenv("MONGODB_URI", "mongodb://localhost:27017")
    global_b = _nouveau_compteur()
    mois_buckets = {}

    projection = {
        "_id": 0,
        "start_arrondissement": 1,
        "end_station": 1,
        "start_time": 1,
        "duration": 1,
    }

    with MongoClient(uri) as client:
        db = client.get_default_database(default="bixi_chouette")
        cursor = db["silver_trips"].find({}, projection).batch_size(batch_size)

        for doc in cursor:
            start_time = doc.get("start_time")
            if start_time is None:
                continue

            duree = float(doc.get("duration") or 0.0)
            arr = str(doc.get("start_arrondissement") or "Non spécifié")
            dest = str(doc.get("end_station") or "")
            heure = start_time.hour
            mois = start_time.month
            mois_cle = start_time.strftime("%Y-%m")

            if mois_cle not in mois_buckets:
                mois_buckets[mois_cle] = _nouveau_compteur()

            for b in (global_b, mois_buckets[mois_cle]):
                b["total"] += 1
                b["duree"] += duree
                b["arr"][arr] += 1
                b["dest"][dest] += 1
                b["heures"][heure] += 1
                b["mois"][mois] += 1

    if global_b["total"] == 0:
        return [], 0

    stats = _finaliser_compteur(global_b, "all")
    for mois_cle in sorted(mois_buckets):
        stats.extend(_finaliser_compteur(mois_buckets[mois_cle], mois_cle))

    return stats, global_b["total"]
