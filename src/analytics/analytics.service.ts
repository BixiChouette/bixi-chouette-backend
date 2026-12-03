import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { GoldStat } from '../schemas/gold-stat.schema';
import { AnalyticsFilterDto } from './dto/analytics-filter.dto';

export interface GoldStatDoc {
  category: string;
  period?: string;
  value: Record<string, number>;
  updated_at?: Date;
}

export interface KpiResponse {
  totalTrajets: number;
  dureeMoyenneMinutes: number | null;
  topArrondissement: string;
  updated_at: Date | null;
}

@Injectable()
export class AnalyticsService {
  constructor(
    // On recupere le modele MongoDB de la collection gold_stats
    @InjectModel(GoldStat.name)
    private readonly goldModel: Model<GoldStat>,
  ) {}

  // Prepare le filtre de periode pour utiliser l'index { category, period }
  private construireFiltrePeriode(
    filter: AnalyticsFilterDto,
  ): Record<string, unknown> {
    if (filter.period) {
      return { period: filter.period };
    }

    if (filter.startDate || filter.endDate) {
      if (
        filter.startDate &&
        filter.endDate &&
        new Date(filter.startDate) > new Date(filter.endDate)
      ) {
        throw new BadRequestException(
          'La date de debut doit etre avant la date de fin',
        );
      }

      // On garde juste "AAAA-MM" pour comparer avec le champ period
      const conditionPeriode: Record<string, unknown> = { $ne: 'all' };
      if (filter.startDate) {
        conditionPeriode.$gte = filter.startDate.slice(0, 7);
      }
      if (filter.endDate) {
        conditionPeriode.$lte = filter.endDate.slice(0, 7);
      }
      return { period: conditionPeriode };
    }

    return { period: 'all' };
  }

  // Cherche les documents Gold; si aucun document avec period="all" n'existe,
  // on verifie aussi les anciens documents sans champ "period"
  private async trouverStatsGold(
    categories: string[],
    filter: AnalyticsFilterDto,
  ): Promise<GoldStatDoc[]> {
    const filtrePeriode = this.construireFiltrePeriode(filter);
    const docs = await this.goldModel
      .find({
        category: { $in: categories },
        ...filtrePeriode,
      })
      .lean<GoldStatDoc[]>()
      .exec();

    if (
      docs.length === 0 &&
      !filter.period &&
      !filter.startDate &&
      !filter.endDate
    ) {
      return this.goldModel
        .find({
          category: { $in: categories },
          period: { $exists: false },
        })
        .lean<GoldStatDoc[]>()
        .exec();
    }

    return docs;
  }

  // Trouve la date de mise a jour la plus recente parmi les documents Gold
  private trouverDerniereMaj(docs: GoldStatDoc[]): Date | null {
    let plusRecente: Date | null = null;
    for (const doc of docs) {
      if (doc.updated_at) {
        const dateDoc = new Date(doc.updated_at);
        if (!plusRecente || dateDoc > plusRecente) {
          plusRecente = dateDoc;
        }
      }
    }
    return plusRecente;
  }

  // Additionne les compteurs quand plusieurs mois sont selectionnes
  private fusionnerValeurs(docs: GoldStatDoc[]): Record<string, number> {
    const totalParCle: Record<string, number> = {};
    for (const doc of docs) {
      for (const [cle, valeur] of Object.entries(doc.value ?? {})) {
        totalParCle[cle] = (totalParCle[cle] ?? 0) + Number(valeur);
      }
    }
    return totalParCle;
  }

  // Renvoie les 3 chiffres cles (KPI) pour les cartes du tableau de bord
  async getKpi(filter: AnalyticsFilterDto): Promise<KpiResponse> {
    const docs = await this.trouverStatsGold(
      [
        'kpi_global',
        'top_arrondissements',
        'utilisation_par_mois',
        'utilisation_par_heure',
      ],
      filter,
    );

    const docsKpi = docs.filter((d) => d.category === 'kpi_global');
    const docsArrondissements = docs.filter(
      (d) => d.category === 'top_arrondissements',
    );

    // Calcul du nombre total de trajets et de la duree moyenne en minutes
    let totalTrajets = 0;
    let dureeTotaleSec = 0;
    for (const doc of docsKpi) {
      totalTrajets += Number(doc.value?.total_trajets ?? 0);
      dureeTotaleSec += Number(doc.value?.duree_totale_sec ?? 0);
    }

    let dureeMoyenneMinutes: number | null = null;
    if (docsKpi.length > 0 && totalTrajets > 0) {
      dureeMoyenneMinutes = Number(
        (dureeTotaleSec / totalTrajets / 60).toFixed(1),
      );
    } else {
      // Si la table kpi_global n'existe pas encore, on additionne les trajets par mois ou heure
      const docsFallback = docs.filter(
        (d) => d.category === 'utilisation_par_mois',
      );
      const source =
        docsFallback.length > 0
          ? docsFallback
          : docs.filter((d) => d.category === 'utilisation_par_heure');
      for (const valeur of Object.values(this.fusionnerValeurs(source))) {
        totalTrajets += valeur;
      }
    }

    // Trouver le secteur (arrondissement) avec le plus de departs
    const comptesArrondissements = this.fusionnerValeurs(docsArrondissements);
    let topArrondissement = 'Non disponible';
    let maxTrajets = -1;
    for (const [nom, compte] of Object.entries(comptesArrondissements)) {
      if (compte > maxTrajets) {
        maxTrajets = compte;
        topArrondissement = nom;
      }
    }

    return {
      totalTrajets,
      dureeMoyenneMinutes,
      topArrondissement,
      updated_at: this.trouverDerniereMaj(docs),
    };
  }
}
