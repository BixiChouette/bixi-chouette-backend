import { BadRequestException } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { GoldStat } from '../schemas/gold-stat.schema';
import { AnalyticsService, type GoldStatDoc } from './analytics.service';

describe('AnalyticsService', () => {
  let service: AnalyticsService;
  let mockExec: jest.Mock;
  let mockLean: jest.Mock;
  let mockFind: jest.Mock;

  beforeEach(async () => {
    mockExec = jest.fn();
    mockLean = jest.fn().mockReturnValue({ exec: mockExec });
    mockFind = jest.fn().mockReturnValue({ lean: mockLean });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AnalyticsService,
        {
          provide: getModelToken(GoldStat.name),
          useValue: { find: mockFind },
        },
      ],
    }).compile();

    service = module.get<AnalyticsService>(AnalyticsService);
  });

  it('devrait etre cree correctement', () => {
    expect(service).toBeDefined();
  });

  describe('getKpi', () => {
    it('retourne les 3 KPI et la date updated_at depuis gold_stats', async () => {
      const dateMaj = new Date('2026-12-01T12:00:00.000Z');
      const docs: GoldStatDoc[] = [
        {
          category: 'kpi_global',
          period: 'all',
          value: {
            total_trajets: 1000,
            duree_totale_sec: 840000,
            duree_moyenne_min: 14,
          },
          updated_at: dateMaj,
        },
        {
          category: 'top_arrondissements',
          period: 'all',
          value: {
            'Ville-Marie': 500,
            'Le Plateau-Mont-Royal': 300,
          },
          updated_at: dateMaj,
        },
      ];

      mockExec.mockResolvedValueOnce(docs);

      const resultat = await service.getKpi({});

      expect(mockFind).toHaveBeenCalledWith({
        category: {
          $in: [
            'kpi_global',
            'top_arrondissements',
            'utilisation_par_mois',
            'utilisation_par_heure',
          ],
        },
        period: 'all',
      });
      expect(resultat).toEqual({
        totalTrajets: 1000,
        dureeMoyenneMinutes: 14,
        topArrondissement: 'Ville-Marie',
        updated_at: dateMaj,
      });
    });

    it('marche aussi avec les anciens documents Gold sans champ period', async () => {
      const docsSansPeriode: GoldStatDoc[] = [
        {
          category: 'utilisation_par_mois',
          value: { '5': 120, '6': 80 },
        },
        {
          category: 'top_arrondissements',
          value: { Rosemont: 90 },
        },
      ];

      mockExec.mockResolvedValueOnce([]).mockResolvedValueOnce(docsSansPeriode);

      const resultat = await service.getKpi({});

      expect(resultat).toEqual({
        totalTrajets: 200,
        dureeMoyenneMinutes: null,
        topArrondissement: 'Rosemont',
        updated_at: null,
      });
    });

    it('refuse une plage de dates si startDate est apres endDate', async () => {
      await expect(
        service.getKpi({ startDate: '2025-07-01', endDate: '2025-05-01' }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('getCharts', () => {
    it('retourne les graphiques tries au format Chart.js avec pagination', async () => {
      const dateMaj = new Date('2026-12-02T10:00:00.000Z');
      const docs: GoldStatDoc[] = [
        {
          category: 'top_arrondissements',
          period: 'all',
          value: { 'Le Plateau': 100, 'Ville-Marie': 300 },
          updated_at: dateMaj,
        },
        {
          category: 'utilisation_par_heure',
          period: 'all',
          value: { '17': 400, '8': 250 },
          updated_at: dateMaj,
        },
      ];

      mockExec.mockResolvedValueOnce(docs);

      const resultat = await service.getCharts({ page: 1, limit: 2 });

      expect(resultat.total).toBe(2);
      expect(resultat.page).toBe(1);
      expect(resultat.limit).toBe(2);
      expect(resultat.totalPages).toBe(1);
      expect(resultat.hasNextPage).toBe(false);
      expect(resultat.updated_at).toEqual(dateMaj);

      // Verifie que Q1 est trie du plus grand au plus petit
      expect(resultat.data[0].labels).toEqual(['Ville-Marie', 'Le Plateau']);
      expect(resultat.data[0].datasets[0].data).toEqual([300, 100]);

      // Verifie que Q2 est trie par heure croissante (8 avant 17)
      expect(resultat.data[1].labels).toEqual(['8', '17']);
      expect(resultat.data[1].datasets[0].data).toEqual([250, 400]);
    });

    it('filtre par categorie quand le parametre category est envoye', async () => {
      mockExec.mockResolvedValueOnce([
        {
          category: 'utilisation_par_mois',
          period: '2025-05',
          value: { '5': 500 },
        },
      ]);

      const resultat = await service.getCharts({
        category: 'utilisation_par_mois',
        startDate: '2025-05-01',
        endDate: '2025-05-31',
      });

      expect(mockFind).toHaveBeenCalledWith({
        category: { $in: ['utilisation_par_mois'] },
        period: { $ne: 'all', $gte: '2025-05', $lte: '2025-05' },
      });
      expect(resultat.data).toHaveLength(1);
      expect(resultat.data[0].category).toBe('utilisation_par_mois');
    });
  });
});
