import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { GoldStat } from '../schemas/gold-stat.schema';
import { AnalyticsFilterDto } from './dto/analytics-filter.dto';

// Forme d'un document lu dans la collection gold_stats de MongoDB
interface StatGold {
  category: string;
  period?: string;
  value: Record<string, number>;
  updated_at?: Date;
}

// Liste des 4 graphiques principaux calcules par le script Python (questions Q1 a Q4)
// Chaque objet dit comment afficher le graphique et combien d'elements garder au maximum
const GRAPHIQUES = [
  {
    category: 'top_arrondissements',
    title: 'Quartiers de depart les plus populaires',
    type: 'bar',
    label: 'Nombre de trajets',
    triNumerique: false, // On trie du plus grand nombre de trajets au plus petit
    max: 10,
  },
  {
    category: 'utilisation_par_heure',
    title: "Utilisation selon l'heure de la journee",
    type: 'line',
    label: 'Trajets par heure',
    triNumerique: true, // On trie par heure : 0h, 1h, 2h ... 23h
    max: 24,
  },
  {
    category: 'top_destinations',
    title: "Top 20 des stations d'arrivee",
    type: 'bar',
    label: 'Nombre de trajets',
    triNumerique: false, // On trie par popularite (du plus grand au plus petit)
    max: 20,
  },
  {
    category: 'utilisation_par_mois',
    title: 'Utilisation par mois',
    type: 'bar',
    label: 'Trajets par mois',
    triNumerique: true, // On trie par numero de mois : 1, 2 ... 12
    max: 12,
  },
];

@Injectable()
export class AnalyticsService {
  constructor(
    // On recupere le modele Mongoose pour pouvoir interroger la table gold_stats
    @InjectModel(GoldStat.name)
    private readonly goldModel: Model<GoldStat>,
  ) {}

  // Prepare la condition de dates pour chercher dans MongoDB avec l'index { category, period }
  private filtrePeriode(filter: AnalyticsFilterDto): Record<string, unknown> {
    // Si aucune date n'est choisie, on prend les stats globales ("all")
    // On accepte aussi les vieux documents qui n'avaient pas encore le champ "period"
    if (!filter.startDate && !filter.endDate) {
      return { $or: [{ period: 'all' }, { period: { $exists: false } }] };
    }

    // Petite verification : la date de debut ne peut pas etre apres la date de fin
    if (
      filter.startDate &&
      filter.endDate &&
      new Date(filter.startDate) > new Date(filter.endDate)
    ) {
      throw new BadRequestException(
        'La date de debut doit etre avant la date de fin',
      );
    }

    // Dans gold_stats, les mois sont enregistres au format "AAAA-MM" (ex: "2025-05")
    // On coupe donc les 7 premiers caracteres des dates recues et on exclut "all"
    const plage: Record<string, unknown> = { $ne: 'all' };
    if (filter.startDate) plage.$gte = filter.startDate.slice(0, 7);
    if (filter.endDate) plage.$lte = filter.endDate.slice(0, 7);
    return { period: plage };
  }

  // Va chercher les documents deja calcules dans gold_stats (on ne touche jamais a Silver ici)
  private async lireGold(categories: string[], filter: AnalyticsFilterDto) {
    return this.goldModel
      .find({
        category: { $in: categories },
        ...this.filtrePeriode(filter),
      })
      .lean<StatGold[]>() // .lean() renvoie de simples objets JS plus rapides a lire
      .exec();
  }

  // Quand l'utilisateur choisit plusieurs mois, chaque mois a son propre document.
  // Cette fonction additionne leurs compteurs ensemble (ex: mai + juin)
  private additionnerValeurs(docs: StatGold[]) {
    const total: Record<string, number> = {};
    for (const doc of docs) {
      for (const [cle, val] of Object.entries(doc.value ?? {})) {
        total[cle] = (total[cle] ?? 0) + Number(val);
      }
    }
    return total;
  }

  // Cherche la date "updated_at" la plus recente pour afficher quand Gold a ete mis a jour
  private derniereMaj(docs: StatGold[]): Date | null {
    let dateMax: Date | null = null;
    for (const doc of docs) {
      if (doc.updated_at) {
        const d = new Date(doc.updated_at);
        if (!dateMax || d > dateMax) dateMax = d;
      }
    }
    return dateMax;
  }

  // Calcule et renvoie les 3 indicateurs principaux (KPI) pour les cartes du haut
  async getKpi(filter: AnalyticsFilterDto) {
    // On lit seulement les categories utiles pour les KPI dans gold_stats
    const docs = await this.lireGold(
      ['kpi_global', 'top_arrondissements', 'utilisation_par_mois'],
      filter,
    );

    // 1. Total des trajets et duree totale depuis les documents "kpi_global"
    const kpiDocs = docs.filter((d) => d.category === 'kpi_global');
    let totalTrajets = 0;
    let dureeTotaleSec = 0;

    for (const doc of kpiDocs) {
      totalTrajets += Number(doc.value?.total_trajets ?? 0);
      dureeTotaleSec += Number(doc.value?.duree_totale_sec ?? 0);
    }

    // 2. Duree moyenne en minutes (on divise par 60 puis on garde 1 chiffre apres la virgule)
    const dureeMoyenneMinutes =
      kpiDocs.length > 0 && totalTrajets > 0
        ? Number((dureeTotaleSec / totalTrajets / 60).toFixed(1))
        : null;

    // Si "kpi_global" n'existe pas encore dans la base, on estime le total via les mois
    if (kpiDocs.length === 0) {
      const moisDocs = docs.filter(
        (d) => d.category === 'utilisation_par_mois',
      );
      for (const nb of Object.values(this.additionnerValeurs(moisDocs))) {
        totalTrajets += nb;
      }
    }

    // 3. Trouver le nom de l'arrondissement qui a le plus grand nombre de trajets
    const arrondissements = this.additionnerValeurs(
      docs.filter((d) => d.category === 'top_arrondissements'),
    );
    let topArrondissement = 'Non disponible';
    let maxNb = -1;
    for (const [nom, nb] of Object.entries(arrondissements)) {
      if (nb > maxNb) {
        maxNb = nb;
        topArrondissement = nom;
      }
    }

    return {
      totalTrajets,
      dureeMoyenneMinutes,
      topArrondissement,
      updated_at: this.derniereMaj(docs),
    };
  }

  // Prepare les donnees des graphiques Q1 a Q4 dans le format exact attendu par Chart.js
  async getCharts(filter: AnalyticsFilterDto) {
    // Si le client demande une seule categorie, on garde juste celle-la; sinon les 4
    const configs = filter.category
      ? GRAPHIQUES.filter((g) => g.category === filter.category)
      : GRAPHIQUES;

    // On va chercher en une seule requete tous les documents Gold necessaires
    const docs = await this.lireGold(
      configs.map((c) => c.category),
      filter,
    );

    const graphiques: {
      category: string;
      title: string;
      type: string;
      labels: string[];
      datasets: { label: string; data: number[] }[];
    }[] = [];

    // On transforme chaque categorie Gold en un objet pret pour Chart.js
    for (const config of configs) {
      // On prend uniquement les documents qui appartiennent a ce graphique
      const docsCat = docs.filter((d) => d.category === config.category);
      if (docsCat.length === 0) continue;

      // On fusionne les chiffres si plusieurs mois ont ete trouves, puis on passe en tableau [cle, valeur]
      const entrees = Object.entries(this.additionnerValeurs(docsCat));

      // On trie selon le type de graphique :
      // - par ordre numerique (ex: heures 0 -> 23 ou mois 1 -> 12)
      // - sinon du plus grand chiffre au plus petit (ex: top stations)
      if (config.triNumerique) {
        entrees.sort((a, b) => Number(a[0]) - Number(b[0]));
      } else {
        entrees.sort((a, b) => b[1] - a[1]);
      }

      // On coupe la liste au maximum prevu (ex: Top 10 ou Top 20)
      const limitees = entrees.slice(0, config.max);

      // Chart.js a besoin d'un tableau "labels" (axe X) et d'un tableau "datasets" (valeurs Y)
      graphiques.push({
        category: config.category,
        title: config.title,
        type: config.type,
        labels: limitees.map(([cle]) => cle),
        datasets: [
          {
            label: config.label,
            data: limitees.map(([, val]) => val),
          },
        ],
      });
    }

    // Pagination simple : on decoupe la liste des graphiques selon page et limit
    const page = filter.page ?? 1;
    const limit = filter.limit ?? 4;
    const total = graphiques.length;
    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
    const debut = (page - 1) * limit;

    return {
      data: graphiques.slice(debut, debut + limit),
      total,
      page,
      limit,
      totalPages,
      updated_at: this.derniereMaj(docs),
    };
  }
}
