import { Test, TestingModule } from '@nestjs/testing';
import { AnalyticsController } from './analytics.controller';
import { AnalyticsService } from './analytics.service';

// Ce fichier teste uniquement AnalyticsController.
// Pour ne pas dependre du vrai service ni de MongoDB, on remplace AnalyticsService
// par deux fausses fonctions (mockGetKpi et mockGetCharts) et on verifie que le controleur les appelle bien.
describe('AnalyticsController', () => {
  let controller: AnalyticsController;
  let mockGetKpi: jest.Mock;
  let mockGetCharts: jest.Mock;

  // Avant chaque test, on remet a neuf le controleur et les deux fausses methodes
  beforeEach(async () => {
    // jest.fn() cree une fonction espion qui enregistre avec quels parametres on l'appelle
    mockGetKpi = jest.fn();
    mockGetCharts = jest.fn();

    // On demande a NestJS de construire le controleur en lui donnant notre faux service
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
  }, 15000);

  // Test 1 : Verifie que la route GET /kpi transfere bien les filtres au service et renvoie sa reponse
  it('appelle analyticsService.getKpi', async () => {
    const reponse = {
      totalTrajets: 500,
      dureeMoyenneMinutes: 12.5,
      topArrondissement: 'Ville-Marie',
      updated_at: null,
    };

    // Quand le controleur appellera getKpi, notre espion renverra "reponse"
    mockGetKpi.mockResolvedValue(reponse);

    // On simule un appel au controleur avec le filtre startDate
    const resultat = await controller.getKpi({ startDate: '2025-05-01' });

    // On verifie que le service a bien recu le filtre et que le controleur a retourne la reponse
    expect(mockGetKpi).toHaveBeenCalledWith({ startDate: '2025-05-01' });
    expect(resultat).toEqual(reponse);
  }, 15000);

  // Test 2 : Verifie que la route GET /charts transfere bien les filtres au service et renvoie sa reponse
  it('appelle analyticsService.getCharts', async () => {
    const reponse = {
      data: [],
      total: 0,
      page: 1,
      limit: 4,
      totalPages: 0,
      updated_at: null,
    };

    // Quand le controleur appellera getCharts, notre espion renverra "reponse"
    mockGetCharts.mockResolvedValue(reponse);

    // On simule un appel au controleur avec le filtre category
    const resultat = await controller.getCharts({
      category: 'top_arrondissements',
    });

    // On verifie que le service a bien recu le filtre et que la reponse correspond
    expect(mockGetCharts).toHaveBeenCalledWith({
      category: 'top_arrondissements',
    });
    expect(resultat).toEqual(reponse);
  }, 15000);
});
