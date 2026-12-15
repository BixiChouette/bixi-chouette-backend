# Déploiement de l'API Bixi Chouette

<p align=justify>
  Le frontend et le backend sont indépendants. Ils ont leur propre conteneur de déploiement sur Render, donc ils sont relancés individuellement et ne dépendent pas l'un de l'autre. 
  Aussi, le fichier CSV initial est stocké dans un conteneur <i>Storage Blob</i> dans Azure pour permettre au backend d'y accéder sans avoir à le télécharger dans le répertoire GitHub.  
</p>

## Logiciel utilisé

- Render Cloud
- Azure (*Storage Blob*)
- GitHub

### Frontend

Une interface frontend est déployée à l'adresse suivante : https://bixi-chouette-frontend.onrender.com

### Backend

Le serveur de l'API est déployé à l'adresse suivante : https://bixi-chouette-backend.onrender.com/api/v1

**Attention** : Les conteneurs fournis par Render, n'ont pas assez de mémoire pour effectuer notre pipeline ETL. Pour résoudre ce problème, nous avons déployé un autre serveur uniquement pour servir cette route : `api/v1/admin/pipeline/run`.
  
Si vous testez manuellement les routes, assurez-vous de pointer vers `https://satisfaction-dental-forms-detector.trycloudflare.com/api/v1/admin/pipeline/run` uniquement pour cette route.

Sinon, utilisez le bouton en bleu `Lancer le pipeline ETL (Python)` dans la section `Tableau de Bord Admin` du frontend (https://bixi-chouette-frontend.onrender.com).

### Chaîne Complète

1. Déclenchement du déploiement sur Render (manuellement ou par un commit sur la branche GitHub)
2. Lancement des tests
3. Lancement du build
4. Déploiement de l'application sur HTTPS
5. Déploiement du serveur Cloudflare pour la route `api/v1/admin/pipeline/run`
