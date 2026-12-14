import pandas as pd

def _colonne(df, nom, defaut):
    """Renvoie la colonne si elle existe (valeurs manquantes remplacées), sinon la valeur par défaut."""
    if nom in df.columns:
        return df[nom].fillna(defaut)
    return defaut

def nettoyer_vers_silver(df):
    """Nettoie les données brutes et calcule la durée des trajets."""
    if df.empty:
        return pd.DataFrame()

    # Supprime les trajets avec stations manquantes (pas de .copy() : on ne duplique pas le tableau)
    df = df.dropna(subset=["STARTSTATIONNAME", "ENDSTATIONNAME"])

    # Conversion des millisecondes en dates
    # (errors="coerce" remplace les valeurs invalides par NaN au lieu de planter)
    debut = pd.to_datetime(pd.to_numeric(df["STARTTIMEMS"], errors="coerce"), unit="ms")
    fin = pd.to_datetime(pd.to_numeric(df["ENDTIMEMS"], errors="coerce"), unit="ms")
    duree = (fin - debut).dt.total_seconds()

    # Conserve les trajets réalistes (entre 1 minute et 24 heures)
    masque = (duree > 60) & (duree < 86400)

    colonnes = {
        "start_station": df["STARTSTATIONNAME"],
        "start_arrondissement": _colonne(df, "STARTSTATIONARRONDISSEMENT", "Non spécifié"),
        "end_station": df["ENDSTATIONNAME"],
        "end_arrondissement": _colonne(df, "ENDSTATIONARRONDISSEMENT", "Non spécifié"),
        "start_time": debut,
        "end_time": fin,
        "duration": duree,
    }

    # L'empreinte suit chaque ligne à travers le nettoyage : les lignes supprimées
    # emportent leur empreinte avec elles, les autres gardent la leur.
    if "observation_hash" in df.columns:
        colonnes["observation_hash"] = df["observation_hash"]

    silver = pd.DataFrame(colonnes)

    return silver[masque]