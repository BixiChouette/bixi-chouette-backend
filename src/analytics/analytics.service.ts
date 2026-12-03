import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { GoldStat } from '../schemas/gold-stat.schema';
import { AnalyticsFilterDto } from './dto/analytics-filter.dto';

interface StatGold {
  category: string;
  period?: string;
  value: Record<string, number>;
  updated_at?: Date;
}

// Liste des 4 graphiques Gold (Q1 a Q4)
const GRAPHIQUES = [
  {
    category: 'top_arrondissements',
    title: 'Quartiers de depart les plus populaires',
    type: 'bar',
    label: 'Nombre de trajets',
    triNumerique: false,
    max: 10,
  },
  {
    category: 'utilisation_par_heure',
    title: "Utilisation selon l'heure de la journee",
    type: 'line',
    label: 'Trajets par heure',
    triNumerique: true,
    max: 24,
  },
  {
    category: 'top_destinations',
    title: "Top 20 des stations d'arrivee",
    type: 'bar',
    label: 'Nombre de trajets',
    triNumerique: false,
    max: 20,
  },
  {
    category: 'utilisation_par_mois',
    title: 'Utilisation par mois',
    type: 'bar',
    label: 'Trajets par mois',
    triNumerique: true,
    max: 12,
  },
];

@Injectable()
export class AnalyticsService {
  constructor(
    @InjectModel(GoldStat.name)
    private readonly goldModel: Model<GoldStat>,
  ) {}

  // Prepare la condition MongoDB pour les dates demandees
  private filtrePeriode(filter: AnalyticsFilterDto): Record<string, unknown> {
    if (!filter.startDate && !filter.endDate) {
      return { $or: [{ period: 'all' }, { period: { $exists: false } }] };
    }

    if (
      filter.startDate &&
      filter.endDate &&
      new Date(filter.startDate) > new Date(filter.endDate)
    ) {
      throw new BadRequestException(
        'La date de debut doit etre avant la date de fin',
      );
    }

    const plage: Record<string, unknown> = { $ne: 'all' };
    if (filter.startDate) plage.$gte = filter.startDate.slice(0, 7);
    if (filter.endDate) plage.$lte = filter.endDate.slice(0, 7);
    return { period: plage };
  }

  // Cherche les documents dans gold_stats sans recalculer depuis Silver
  private async lireGold(categories: string[], filter: AnalyticsFilterDto) {
    return this.goldModel
      .find({
        category: { $in: categories },
        ...this.filtrePeriode(filter),
      })
      .lean<StatGold[]>()
      .exec();
  }

  // Additionne les valeurs si plusieurs mois correspondent a la recherche
  private additionnerValeurs(docs: StatGold[]) {
    const total: Record<string, number> = {};
    for (const doc of docs) {
      for (const [cle, val] of Object.entries(doc.value ?? {})) {
        total[cle] = (total[cle] ?? 0) + Number(val);
      }
    }
    return total;
  }

  // Garde la date de mise a jour la plus recente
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

  // Renvoie les 3 indicateurs principaux (KPI)
  async getKpi(filter: AnalyticsFilterDto) {
    const docs = await this.lireGold(
      ['kpi_global', 'top_arrondissements', 'utilisation_par_mois'],
      filter,
    );

    const kpiDocs = docs.filter((d) => d.category === 'kpi_global');
    let totalTrajets = 0;
    let dureeTotaleSec = 0;

    for (const doc of kpiDocs) {
      totalTrajets += Number(doc.value?.total_trajets ?? 0);
      dureeTotaleSec += Number(doc.value?.duree_totale_sec ?? 0);
    }

    const dureeMoyenneMinutes =
      kpiDocs.length > 0 && totalTrajets > 0
        ? Number((dureeTotaleSec / totalTrajets / 60).toFixed(1))
        : null;

    if (kpiDocs.length === 0) {
      const moisDocs = docs.filter(
        (d) => d.category === 'utilisation_par_mois',
      );
      for (const nb of Object.values(this.additionnerValeurs(moisDocs))) {
        totalTrajets += nb;
      }
    }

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

  // Renvoie les graphiques Q1 a Q4 prets pour Chart.js avec pagination
  async getCharts(filter: AnalyticsFilterDto) {
    const configs = filter.category
      ? GRAPHIQUES.filter((g) => g.category === filter.category)
      : GRAPHIQUES;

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
    for (const config of configs) {
      const docsCat = docs.filter((d) => d.category === config.category);
      if (docsCat.length === 0) continue;

      const entrees = Object.entries(this.additionnerValeurs(docsCat));
      if (config.triNumerique) {
        entrees.sort((a, b) => Number(a[0]) - Number(b[0]));
      } else {
        entrees.sort((a, b) => b[1] - a[1]);
      }

      const limitees = entrees.slice(0, config.max);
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
