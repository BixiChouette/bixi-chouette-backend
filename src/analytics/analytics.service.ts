import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { GoldStat } from '../schemas/gold-stat.schema';
import { AnalyticsFilterDto } from './dto/analytics-filter.dto';

@Injectable()
export class AnalyticsService {
  constructor(
    // On demande a NestJS de nous donner acces a la collection gold_stats dans MongoDB
    @InjectModel(GoldStat.name)
    private readonly goldModel: Model<GoldStat>,
  ) {}

  // Lit les documents deja prets dans gold_stats (sans jamais recalculer sur Silver)
  private async lireGold(categories: string[], filter: AnalyticsFilterDto) {
    // Si aucune date n'est demandee, on prend les stats globales ("all")
    // (ou les anciens documents qui n'ont pas encore de champ "period")
    if (!filter.startDate && !filter.endDate) {
      return this.goldModel
        .find({
          category: { $in: categories },
          $or: [{ period: 'all' }, { period: { $exists: false } }],
        })
        .exec();
    }

    // Si les deux dates sont donnees, on verifie que debut <= fin
    if (
      filter.startDate &&
      filter.endDate &&
      new Date(filter.startDate) > new Date(filter.endDate)
    ) {
      throw new BadRequestException(
        'La date de debut doit etre avant la date de fin',
      );
    }

    // Dans gold_stats, les mois sont stockes en "AAAA-MM" (les 7 premiers caracteres d'une date)
    const plage: Record<string, string> = { $ne: 'all' };
    if (filter.startDate) {
      plage.$gte = filter.startDate.slice(0, 7);
    }
    if (filter.endDate) {
      plage.$lte = filter.endDate.slice(0, 7);
    }

    return this.goldModel
      .find({
        category: { $in: categories },
        period: plage,
      })
      .exec();
  }

  // Additionne les chiffres de plusieurs documents d'une meme categorie (utile si on filtre plusieurs mois)
  private additionnerCategorie(docs: GoldStat[], category: string) {
    const total: Record<string, number> = {};

    for (const doc of docs) {
      if (doc.category !== category || !doc.value) {
        continue;
      }
      for (const cle of Object.keys(doc.value)) {
        total[cle] = (total[cle] || 0) + Number(doc.value[cle]);
      }
    }

    return total;
  }

  // Trouve la date de mise a jour la plus recente parmi les documents Gold
  private trouverDerniereMaj(docs: GoldStat[]): Date | null {
    let dateMax: Date | null = null;

    for (const doc of docs) {
      if (doc.updated_at) {
        const dateDoc = new Date(doc.updated_at);
        if (!dateMax || dateDoc > dateMax) {
          dateMax = dateDoc;
        }
      }
    }

    return dateMax;
  }

  // Retourne la derniere MAJ Gold meme si le filtre par date ne retourne aucun document
  private async lireDerniereMaj(
    docs: GoldStat[],
    filter: AnalyticsFilterDto,
  ): Promise<Date | null> {
    const majDocs = this.trouverDerniereMaj(docs);
    if (majDocs && !filter.startDate && !filter.endDate) {
      return majDocs;
    }

    const docsAvecDate = await this.goldModel
      .find({ updated_at: { $exists: true, $ne: null } })
      .exec();
    const majGlobale = this.trouverDerniereMaj(docsAvecDate);

    if (!majDocs) return majGlobale;
    if (!majGlobale) return majDocs;
    return majDocs > majGlobale ? majDocs : majGlobale;
  }

  // Transforme un objet { cle: valeur } en objet pret pour Chart.js (labels + datasets)
  private preparerGraphique(
    category: string,
    title: string,
    type: string,
    label: string,
    valeurs: Record<string, number>,
    trierParNombre: boolean,
    max: number,
  ) {
    const entrees = Object.entries(valeurs);

    // Tri par numero (heures 0-23, mois 1-12) ou du plus grand au plus petit (top stations/quartiers)
    if (trierParNombre) {
      entrees.sort((a, b) => Number(a[0]) - Number(b[0]));
    } else {
      entrees.sort((a, b) => b[1] - a[1]);
    }

    const top = entrees.slice(0, max);

    return {
      category,
      title,
      type,
      labels: top.map((item) => item[0]),
      datasets: [
        {
          label,
          data: top.map((item) => item[1]),
        },
      ],
    };
  }

  // GET /api/v1/analytics/kpi : renvoie les 3 indicateurs principaux + date de MAJ
  async getKpi(filter: AnalyticsFilterDto) {
    const docs = await this.lireGold(
      ['kpi_global', 'top_arrondissements', 'utilisation_par_mois'],
      filter,
    );

    // 1. Total des trajets et duree moyenne depuis kpi_global
    let totalTrajets = 0;
    let dureeTotaleSec = 0;
    let aDesKpi = false;

    for (const doc of docs) {
      if (doc.category === 'kpi_global' && doc.value) {
        aDesKpi = true;
        totalTrajets += Number(doc.value.total_trajets || 0);
        dureeTotaleSec += Number(doc.value.duree_totale_sec || 0);
      }
    }

    let dureeMoyenneMinutes: number | null = null;
    if (aDesKpi && totalTrajets > 0) {
      dureeMoyenneMinutes = Number(
        (dureeTotaleSec / totalTrajets / 60).toFixed(1),
      );
    }

    // Si kpi_global n'existe pas encore dans la base, on additionne les mois
    if (!aDesKpi) {
      const parMois = this.additionnerCategorie(docs, 'utilisation_par_mois');
      for (const nb of Object.values(parMois)) {
        totalTrajets += nb;
      }
    }

    // 2. Arrondissement le plus actif depuis top_arrondissements
    const arrondissements = this.additionnerCategorie(
      docs,
      'top_arrondissements',
    );
    let topArrondissement = 'Non disponible';
    let maxTrajets = -1;

    for (const nom of Object.keys(arrondissements)) {
      if (arrondissements[nom] > maxTrajets) {
        maxTrajets = arrondissements[nom];
        topArrondissement = nom;
      }
    }

    return {
      totalTrajets,
      dureeMoyenneMinutes,
      topArrondissement,
      updated_at: await this.lireDerniereMaj(docs, filter),
    };
  }

  // GET /api/v1/analytics/charts : renvoie les graphiques Q1 a Q4 prets pour Chart.js
  async getCharts(filter: AnalyticsFilterDto) {
    const toutesCategories = [
      'top_arrondissements',
      'utilisation_par_heure',
      'top_destinations',
      'utilisation_par_mois',
    ];

    // Si l'utilisateur a choisi une categorie, on cherche seulement celle-la
    const categoriesDemandees = filter.category
      ? [filter.category]
      : toutesCategories;

    const docs = await this.lireGold(categoriesDemandees, filter);
    const graphiques: {
      category: string;
      title: string;
      type: string;
      labels: string[];
      datasets: { label: string; data: number[] }[];
    }[] = [];

    // Q1 : Quartiers de depart les plus populaires
    const q1 = this.additionnerCategorie(docs, 'top_arrondissements');
    if (Object.keys(q1).length > 0) {
      graphiques.push(
        this.preparerGraphique(
          'top_arrondissements',
          'Quartiers de depart les plus populaires',
          'bar',
          'Nombre de trajets',
          q1,
          false,
          10,
        ),
      );
    }

    // Q2 : Utilisation selon l'heure de la journee (0h a 23h)
    const q2 = this.additionnerCategorie(docs, 'utilisation_par_heure');
    if (Object.keys(q2).length > 0) {
      graphiques.push(
        this.preparerGraphique(
          'utilisation_par_heure',
          "Utilisation selon l'heure de la journee",
          'line',
          'Trajets par heure',
          q2,
          true,
          24,
        ),
      );
    }

    // Q3 : Top 20 des stations d'arrivee
    const q3 = this.additionnerCategorie(docs, 'top_destinations');
    if (Object.keys(q3).length > 0) {
      graphiques.push(
        this.preparerGraphique(
          'top_destinations',
          "Top 20 des stations d'arrivee",
          'bar',
          'Nombre de trajets',
          q3,
          false,
          20,
        ),
      );
    }

    // Q4 : Utilisation par mois
    const q4 = this.additionnerCategorie(docs, 'utilisation_par_mois');
    if (Object.keys(q4).length > 0) {
      graphiques.push(
        this.preparerGraphique(
          'utilisation_par_mois',
          'Utilisation par mois',
          'bar',
          'Trajets par mois',
          q4,
          true,
          12,
        ),
      );
    }

    // Pagination simple sur les graphiques trouves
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
      updated_at: await this.lireDerniereMaj(docs, filter),
    };
  }
}
