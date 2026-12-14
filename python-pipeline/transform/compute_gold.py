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

    # Ensuite on découpe par mois (ex: "2025-05") pour filtrer par date dans l'API.
    # On groupe avec une clé calculée à part : pas besoin de copier tout le tableau.
    mois_cle = df["start_time"].dt.strftime("%Y-%m")
    for mois, df_mois in df.groupby(mois_cle):
        stats.extend(calculer_bloc_gold(df_mois, str(mois)))

    return stats