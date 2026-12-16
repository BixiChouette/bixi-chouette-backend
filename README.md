# Backend Bixi Chouette

API NestJS pour la collecte, le nettoyage et l'analyse des trajets BIXI de Montréal.

Le backend expose une API REST sécurisée par JWT, stocke les données dans MongoDB et orchestre un pipeline ETL Python :

- **Bronze** : données brutes importées depuis un fichier CSV ;
- **Silver** : trajets nettoyés et normalisés ;
- **Gold** : indicateurs agrégés utilisés par le tableau de bord ;
- **MongoDB** : collections `bronze_trips`, `silver_trips`, `gold_stats`, `users` et `pipeline_runs`.

## Fonctionnalités

- API NestJS versionnée sous `/api/v1`
- MongoDB/Mongoose
- Authentification JWT et contrôle des rôles `user` / `admin`
- Validation globale des requêtes avec `class-validator`
- Gestion centralisée des erreurs et limitation du débit
- Pipeline ETL Python exécuté manuellement ou chaque jour à 3 h (heure de Montréal)
- Documentation Swagger/OpenAPI
- Tests unitaires, end-to-end et de charge
- Helmet pour les en-têtes HTTP de sécurité

## Technologies

- Node.js 20+
- NestJS 11
- MongoDB / Mongoose
- Python 3.10+
- pandas, NumPy et PyMongo
- Jest et Supertest
- Swagger/OpenAPI
- Artillery

## Installation

À partir du dossier `bixi-chouette-backend` :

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

Sous Windows :

```powershell
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
cd ..
```

Sous Linux/macOS :

```bash
source .venv/bin/activate
pip install -r requirements.txt
cd ..
```

## Configuration

Copiez le fichier d'exemple :

```bash
cp .env.example .env
```

Sous Windows PowerShell :

```powershell
Copy-Item .env.example .env
```

### Variables d'environnement

| Variable | Obligatoire | Description | Exemple |
|---|---:|---|---|
| `MONGODB_URI` | Oui | URI MongoDB utilisée par NestJS et Python | `mongodb+srv://user:password@cluster/bixi_chouette` |
| `JWT_SECRET` | Oui | Secret de signature des jetons JWT | `changez-ce-secret` |
| `EXPIRES_IN` | Oui | Durée de validité des jetons | `1h` |
| `PORT` | Non | Port HTTP du backend | `3000` |
| `NODE_ENV` | Non | Valeur `production` pour désactiver les index automatiques | `development` |
| `PYTHON_BIN` | Non | Exécutable Python utilisé pour lancer le pipeline | `.venv/Scripts/python.exe` ou `python3` |
| `PIPELINE_TIMEOUT_MS` | Non | Délai maximal d'une exécution | `900000` |
| `PIPELINE_ENABLED` | Non | Désactive le pipeline si sa valeur est `false` | `true` |
| `OBSERVATION_LIMIT` | Non | Nombre maximum de lignes CSV importées ; `none` ou `0` pour aucune limite | `100000` |
| `BIXI_CSV_URL` | Non | Fichier CSV local ou URL distante (Azure Storage) | `./data/bixi.csv` |
| `CSV_FILE` | Non | Nom du fichier enregistré comme source dans MongoDB | `bixi.csv` |
| `TARGET` | Non | URL cible utilisée par Artillery | `http://localhost:3000` |

Un exemple complet est disponible dans [`.env.example`](.env.example).

Pour MongoDB Atlas, la chaîne de connexion doit contenir la base `bixi_chouette` ou un nom de base correspondant aux attentes de l'application.

## Démarrage

Développement avec rechargement automatique :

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

Le fichier généré est enregistré dans [`docs/openapi.json`](docs/openapi.json).

## Routes principales

Toutes les routes ci-dessous sont préfixées par `/api/v1`.

| Méthode | Route | Accès | Description |
|---|---|---|---|
| `GET` | `/` | Public | Vérification de disponibilité de l'API |
| `POST` | `/auth/login` | Public | Authentification et obtention d'un JWT |
| `GET` | `/auth/profile` | JWT | Profil de l'utilisateur connecté |
| `POST` | `/users` | Public | Création d'un utilisateur |
| `GET` | `/users?email=...` | Admin | Recherche d'un utilisateur par adresse courriel |
| `GET` | `/observations` | JWT | Liste paginée des observations Silver |
| `GET` | `/observations/:id` | JWT | Observation Silver par identifiant |
| `POST` | `/observations` | Admin | Création d'une observation |
| `PATCH` | `/observations/:id` | Admin | Modification d'une observation |
| `DELETE` | `/observations/:id` | Admin | Suppression d'une observation |
| `GET` | `/analytics/kpi` | Utilisateur ou admin | Indicateurs métiers Gold |
| `GET` | `/analytics/charts` | Utilisateur ou admin | Données formatées pour les graphiques |
| `GET` | `/admin/health` | Admin | Santé MongoDB et volume des données |
| `POST` | `/admin/pipeline/run` | Admin | Démarrage manuel du pipeline ETL |
| `GET` | `/admin/pipeline/runs` | Admin | Les 20 dernières exécutions du pipeline |
| `GET` | `/admin/pipeline/runs/:id` | Admin | Détails d'une exécution |

Les routes protégées utilisent l'en-tête :

```http
Authorization: Bearer <jeton>
```

## Pipeline ETL

Le pipeline Python est lancé par le backend avec `PYTHON_BIN`. Il s'exécute depuis le dossier `python-pipeline` et doit recevoir les mêmes variables d'environnement que NestJS, notamment `MONGODB_URI`.

Exécution directe :

```bash
python python-pipeline/pipeline.py
```

Sous Windows, avec l'environnement virtuel :

```powershell
python-pipeline\.venv\Scripts\python.exe -u python-pipeline\pipeline.py
```

Le pipeline peut être déclenché :

- manuellement, via `POST /api/v1/admin/pipeline/run` ;
- automatiquement, à 3 h chaque jour ;
- directement depuis la ligne de commande.

### Source CSV

Le pipeline lit `BIXI_CSV_URL`. Cette variable peut contenir :

- un chemin local, par exemple `./data/bixi.csv` ;
- une URL Azure Storage ;
- une autre URL lisible directement par pandas.

Si `BIXI_CSV_URL` n'est pas définie, le pipeline tente de lire `data/bixi.csv` depuis la racine du backend.

## Tests

```bash
npm run test         # Tests unitaires
npm run test:watch   # Tests unitaires en mode surveillance
npm run test:cov     # Couverture Jest
npm run test:e2e     # Tests de bout en bout
npm run test:all     # E2E puis couverture globale
```

Pour les tests, vous pouvez utiliser MongoDB Memory Server ou fournir `MONGODB_URI` dans `.env.test.local`.

## Test de charge

Le scénario Artillery se trouve dans [`scripts/load-test.yml`](scripts/load-test.yml). Configurez `TARGET` dans `.env`, puis exécutez :

```bash
npx artillery run scripts/load-test.yml --dotenv .env
```

## Structure du projet

```text
src/
  admin/             Santé du système et administration
  analytics/         KPI et données des graphiques
  auth/              Authentification JWT
  common/            Filtres, gardes, pagination, pipes et Swagger
  config/            Configuration de la base de données
  database/          Module MongoDB
  observations/      Gestion des observations Silver
  pipeline/          Déclenchement et historique du pipeline
  schemas/           Schémas Mongoose
  users/             Gestion des utilisateurs
python-pipeline/
  ingest/            Import du CSV
  extract/           Extraction des lignes Bronze
  transform/         Nettoyage Silver et agrégation Gold
  load/              Écriture dans MongoDB
  models/            Modèles de qualité des données
test/                Tests Jest de bout en bout
docs/openapi.json    Spécification OpenAPI
scripts/load-test.yml
                     Scénario Artillery
```

## Déploiement

Consultez [`README_DEPLOIEMENT.md`](README_DEPLOIEMENT.md) pour les détails Render, Azure Storage et Cloudflare.

