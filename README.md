# Backend Bixi Chouette

Backend NestJS permettant d'importer, stocker et analyser les trajets BIXI. Il utilise MongoDB pour les couches Bronze, Silver et Gold, ainsi qu'un pipeline Python pour nettoyer les données et produire les statistiques.

## Fonctionnalités

- API REST avec versionnage des routes
- Connexion MongoDB avec Mongoose
- Authentification JWT et rôles administrateur
- Import CSV dans la collection MongoDB Bronze
- Pipeline Python pour les collections Silver et Gold
- Limitation des requêtes et validation globale des données

## Prérequis

- Node.js 20 ou une version ultérieure
- npm
- MongoDB
- Python 3.10 ou une version ultérieure

## Installation

Installez les dépendances Node.js :

```bash
npm install
```

## État du service

![Build](https://github.com/BixiChouette/bixi-chouette-backend/actions/workflows/ci-pipeline.yml/badge.svg)

## Rapport de couverture des tests avec Jest

![](images/Couverture_De_Tests.png)

## Rapport de test de charge avec Artillery ([scripts/load-test.yml](scripts/load-test.yml))

Sur les routes `/auth/login` et `/analytics/kpi`

![](images/Test_De_Charge.png)

## Compile and run the project
Créez un environnement virtuel Python et installez les dépendances du pipeline :

```bash
cd python-pipeline
python -m venv .venv
```

Activez l'environnement sous Windows :

```powershell
.venv\Scripts\Activate.ps1
```

Installez les paquets Python :

```bash
pip install -r requirements.txt
```

## Configuration

Copiez le fichier d'environnement exemple et remplacez les valeurs fictives :

```bash
cp .env.example .env
```

Sous Windows PowerShell :

```powershell
Copy-Item .env.example .env
```

Variables disponibles :

| Variable | Description | Exemple |
|---|---|---|
| `MONGODB_URI` | Chaîne de connexion MongoDB | `mongodb://localhost:27017/bixi_chouette` |
| `PORT` | Port du serveur NestJS | `3000` |
| `JWT_SECRET` | Secret utilisé pour signer les jetons JWT | `changez-ce-secret` |
| `EXPIRES_IN` | Durée de validité du jeton JWT | `1h` |

MongoDB doit contenir ou créer la base de données `bixi_chouette`.

## Démarrage du backend

Mode développement avec surveillance des fichiers :

```bash
npm run start:dev
```

## API documentation

The Swagger UI and OpenAPI JSON are available without authentication at
`/api/docs` and `/api/docs-json`. Keep these routes enabled on Render for the
school project.

After changing API routes, regenerate the Postman import file with:

```bash
npm run export:openapi
```

Import `docs/openapi.json` into Postman using **Import → File**.

## Deployment
Par défaut, l'API est disponible à l'adresse `http://localhost:3000/api/v1`.

Autres commandes :

```bash
npm run start       # Démarrer le serveur
npm run build       # Compiler pour la production
npm run start:prod  # Exécuter le serveur compilé
```

## Importation des données CSV

Placez le fichier CSV BIXI dans `data/bixi.csv`, puis lancez :

```bash
npm run import:csv
```

Le script importe jusqu'à 100 000 lignes dans la collection `bronze_trips`. Si le fichier est introuvable, l'importation est ignorée.

## Exécution du pipeline Python

Une fois les données Bronze importées, lancez le pipeline depuis la racine du projet :

```bash
python python-pipeline/pipeline.py
```

Le pipeline lit `bronze_trips`, écrit les données nettoyées dans `silver_trips`, puis produit les statistiques agrégées dans `gold_stats`.

Le pipeline Python actuel se connecte directement à `mongodb://localhost:27017`. Il nécessite donc une instance MongoDB locale, sauf si les fichiers `python-pipeline/extract/extract.py` et `python-pipeline/load/load.py` sont configurés avec la même connexion que le backend NestJS.

## Routes de l'API

Toutes les routes utilisent le préfixe global `/api/v1`.

| Méthode | Route | Description |
|---|---|---|
| `GET` | `/` | Réponse de base de l'application |
| `POST` | `/auth/login` | Authentifier un utilisateur et recevoir un JWT |
| `GET` | `/auth/profile` | Obtenir le profil de l'utilisateur authentifié |
| `POST` | `/users` | Créer un utilisateur |
| `GET` | `/users` | Rechercher un utilisateur ; nécessite un JWT administrateur |
| `GET` | `/admin/health` | État de la base de données et nombre d'observations Bronze ; nécessite un JWT administrateur |
| `POST` | `/admin/pipeline/run` | Déclencher le pipeline manuel ; nécessite un JWT administrateur |

Les routes protégées nécessitent l'en-tête `Authorization: Bearer <jeton>`.

## Tests

```bash
npm run test        # Tests unitaires
npm run test:e2e    # Tests de bout en bout
npm run test:cov    # Rapport de couverture
```

## Structure du projet

```text
src/
  auth/              Authentification et stratégie JWT
  users/             Gestion des utilisateurs
  observations/      Import des données Bronze
  analytics/         API d'analyse
  admin/             Santé du système et administration du pipeline
  database/          Module de base de données
  schemas/           Schémas Mongoose
python-pipeline/
  extract/           Extraction des données Bronze
  transform/         Nettoyage Silver et agrégation Gold
  load/              Écriture dans MongoDB
test/                Tests Jest de bout en bout
```
