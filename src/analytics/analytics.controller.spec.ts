import { Test, TestingModule } from '@nestjs/testing';
import { AnalyticsController } from './analytics.controller';
import { AnalyticsService } from './analytics.service';

describe('AnalyticsController', () => {
  let controller: AnalyticsController;
  let mockGetKpi: jest.Mock;
  let mockGetCharts: jest.Mock;

  beforeEach(async () => {
    mockGetKpi = jest.fn();
    mockGetCharts = jest.fn();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AnalyticsController],
      providers: [
        {
          provide: AnalyticsService,
          useValue: {
            getKpi: mockGetKpi,
            getCharts: mockGetCharts,
          },
        },
      ],
    }).compile();

    controller = module.get<AnalyticsController>(AnalyticsController);
  });

  it('appelle analyticsService.getKpi avec les filtres', async () => {
    const reponse = {
      totalTrajets: 500,
      dureeMoyenneMinutes: 12.5,
      topArrondissement: 'Ville-Marie',
      updated_at: null,
    };
    mockGetKpi.mockResolvedValue(reponse);

    const filtre = { startDate: '2025-05-01' };
    const resultat = await controller.getKpi(filtre);

    expect(mockGetKpi).toHaveBeenCalledWith(filtre);
    expect(resultat).toEqual(reponse);
  });

  it('appelle analyticsService.getCharts avec les filtres', async () => {
    const reponse = {
      data: [],
      total: 0,
      page: 1,
      limit: 4,
      totalPages: 0,
      hasNextPage: false,
      updated_at: null,
    };
    mockGetCharts.mockResolvedValue(reponse);

    const filtre = { category: 'top_arrondissements' };
    const resultat = await controller.getCharts(filtre);

    expect(mockGetCharts).toHaveBeenCalledWith(filtre);
    expect(resultat).toEqual(reponse);
  });
});
