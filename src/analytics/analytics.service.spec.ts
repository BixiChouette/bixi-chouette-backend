import { BadRequestException } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { GoldStat } from '../schemas/gold-stat.schema';
import { AnalyticsService } from './analytics.service';

// Ce fichier teste AnalyticsService tout seul, sans allumer une vraie base MongoDB.
// A la place, on cree un faux modele MongoDB qui renvoie les donnees qu'on choisit pour chaque test.
describe('AnalyticsService', () => {
  let service: AnalyticsService;

  // Ces 2 fausses fonctions imitent l'appel Mongoose : goldModel.find(...).exec()
  // - mockFind : imite .find(...)
  // - mockExec : imite .exec() qui renvoie finalement les faux documents Gold
  let mockExec: jest.Mock;
  let mockFind: jest.Mock;

  // beforeEach s'execute automatiquement avant CHAQUE test ("it") pour repartir a zero
  beforeEach(async () => {
    // 1. On cree les 2 fausses fonctions reliees entre elles comme dans Mongoose
    mockExec = jest.fn();
    mockFind = jest.fn().mockReturnValue({ exec: mockExec });

    // 2. On cree un petit module NestJS de test avec notre service et le faux modele GoldStat
    // getModelToken(GoldStat.name) dit a NestJS : "quand le service demande la table GoldStat,
    // donne-lui ce faux objet { find: mockFind } a la place de MongoDB"
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AnalyticsService,
        {
          provide: getModelToken(GoldStat.name),
          useValue: { find: mockFind },
        },
      ],
    }).compile();

    // 3. On recupere le service pret a etre teste
    service = module.get<AnalyticsService>(AnalyticsService);
  });

  // Test 1 : Verifie que getKpi calcule bien les 3 chiffres cles et retourne updated_at
  it('retourne les 3 KPI et updated_at depuis gold_stats', async () => {
    const dateMaj = new Date('2026-12-01T12:00:00.000Z');

    // On dit a la fausse base de renvoyer 2 documents Gold quand .exec() sera appele
    // Ici : 1000 trajets pour 840 000 secondes au total => 840000 / 1000 / 60 = 14 minutes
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

    // On appelle la methode getKpi sans filtre
    const resultat = await service.getKpi({});

    // On verifie que le service renvoie exactement les valeurs calculees attendues
    expect(resultat).toEqual({
      totalTrajets: 1000,
      dureeMoyenneMinutes: 14,
      topArrondissement: 'Ville-Marie',
      updated_at: dateMaj,
    });
  });

  // Test 2 : Verifie qu'une erreur 400 (BadRequestException) est lancee si la plage de dates est a l'envers
  it('refuse startDate apres endDate', async () => {
    // Juillet (07) est apres Mai (05), donc le service doit refuser cette requete
    await expect(
      service.getKpi({ startDate: '2025-07-01', endDate: '2025-05-01' }),
    ).rejects.toThrow(BadRequestException);
  });

  // Test 3 : Verifie que getCharts trie bien les donnees, les met au format Chart.js et pagine
  it('retourne les graphiques tries pour Chart.js avec pagination', async () => {
    const dateMaj = new Date('2026-12-02T10:00:00.000Z');

    // On donne expres des cles dans le desordre pour verifier que le tri fonctionne :
    // - top_arrondissements doit etre trie du plus grand (300) au plus petit (100)
    // - utilisation_par_heure doit etre trie par heure croissante (8 avant 17)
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

    // On demande la page 1 avec 2 graphiques maximum
    const resultat = await service.getCharts({ page: 1, limit: 2 });

    // On verifie les infos de pagination
    expect(resultat.total).toBe(2);
    expect(resultat.totalPages).toBe(1);

    // On verifie l'ordre des labels pour les 2 graphiques
    expect(resultat.data[0].labels).toEqual(['Ville-Marie', 'Le Plateau']);
    expect(resultat.data[1].labels).toEqual(['8', '17']);
  });

  // Test 4 : Verifie que updated_at reste retourne meme si le filtre par date ne trouve aucun doc
  it('retourne updated_at global quand le filtre par date est vide', async () => {
    const dateMaj = new Date('2026-12-13T15:00:00.000Z');

    mockExec.mockResolvedValueOnce([]);
    mockExec.mockResolvedValueOnce([
      {
        category: 'kpi_global',
        period: 'all',
        value: { total_trajets: 100 },
        updated_at: dateMaj,
      },
    ]);

    const resultat = await service.getKpi({
      startDate: '2026-01-01',
      endDate: '2026-01-31',
    });

    expect(resultat.totalTrajets).toBe(0);
    expect(resultat.updated_at).toEqual(dateMaj);
  });
});
