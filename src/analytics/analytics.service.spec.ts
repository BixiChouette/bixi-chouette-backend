import { BadRequestException } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { GoldStat } from '../schemas/gold-stat.schema';
import { AnalyticsService } from './analytics.service';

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

  it('retourne les 3 KPI et updated_at depuis gold_stats', async () => {
    const dateMaj = new Date('2026-12-01T12:00:00.000Z');
    mockExec.mockResolvedValueOnce([
      {
        category: 'kpi_global',
        period: 'all',
        value: { total_trajets: 1000, duree_totale_sec: 840000 },
        updated_at: dateMaj,
      },
      {
        category: 'top_arrondissements',
        period: 'all',
        value: { 'Ville-Marie': 500, 'Le Plateau-Mont-Royal': 300 },
        updated_at: dateMaj,
      },
    ]);

    const resultat = await service.getKpi({});

    expect(resultat).toEqual({
      totalTrajets: 1000,
      dureeMoyenneMinutes: 14,
      topArrondissement: 'Ville-Marie',
      updated_at: dateMaj,
    });
  });

  it('refuse startDate apres endDate', async () => {
    await expect(
      service.getKpi({ startDate: '2025-07-01', endDate: '2025-05-01' }),
    ).rejects.toThrow(BadRequestException);
  });

  it('retourne les graphiques tries pour Chart.js avec pagination', async () => {
    const dateMaj = new Date('2026-12-02T10:00:00.000Z');
    mockExec.mockResolvedValueOnce([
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
    ]);

    const resultat = await service.getCharts({ page: 1, limit: 2 });

    expect(resultat.total).toBe(2);
    expect(resultat.totalPages).toBe(1);
    expect(resultat.data[0].labels).toEqual(['Ville-Marie', 'Le Plateau']);
    expect(resultat.data[1].labels).toEqual(['8', '17']);
  });
});
