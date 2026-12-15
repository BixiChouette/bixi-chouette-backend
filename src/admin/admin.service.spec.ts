import { getConnectionToken, getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { BronzeTrip } from '../schemas/bronze-trip.schema';
import { PipelineService } from '../pipeline/pipeline.service';
import { AdminService } from './admin.service';

// Ce fichier teste AdminService tout seul, sans allumer une vraie base MongoDB
// ni executer le vrai script Python du pipeline.
describe('AdminService', () => {
  let service: AdminService;

  let mockPing: jest.Mock;
  let mockCountExec: jest.Mock;
  let mockEstimatedDocumentCount: jest.Mock;
  let mockConnection: {
    readyState: number;
    db: { admin: jest.Mock } | null;
  };
  let mockPipelineStart: jest.Mock;
  let mockPipelineListRuns: jest.Mock;

  beforeEach(async () => {
    mockPing = jest.fn().mockResolvedValue({ ok: 1 });
    mockCountExec = jest.fn().mockResolvedValue(0);
    mockEstimatedDocumentCount = jest
      .fn()
      .mockReturnValue({ exec: mockCountExec });

    mockConnection = {
      readyState: 1,
      db: {
        admin: jest.fn().mockReturnValue({ ping: mockPing }),
      },
    };

    mockPipelineStart = jest.fn();
    mockPipelineListRuns = jest.fn().mockResolvedValue([]);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AdminService,
        {
          provide: getConnectionToken(),
          useValue: mockConnection,
        },
        {
          provide: getModelToken(BronzeTrip.name),
          useValue: { estimatedDocumentCount: mockEstimatedDocumentCount },
        },
        {
          provide: PipelineService,
          useValue: {
            start: mockPipelineStart,
            listRuns: mockPipelineListRuns,
          },
        },
      ],
    }).compile();

    service = module.get<AdminService>(AdminService);
  });

  // Test 1 : Verifie que runManualPipeline appelle pipelineService.start('manual') et renvoie le run cree
  it('lance le pipeline en mode manuel via PipelineService', async () => {
    const fakeRun = {
      _id: 'run-123',
      trigger: 'manual',
      status: 'running',
      startedAt: new Date('2026-12-11T13:00:00.000Z'),
    };
    mockPipelineStart.mockResolvedValueOnce(fakeRun);

    const resultat = await service.runManualPipeline();

    expect(mockPipelineStart).toHaveBeenCalledTimes(1);
    expect(mockPipelineStart).toHaveBeenCalledWith('manual');
    expect(resultat).toEqual(fakeRun);
  });

  // Test 2 : Verifie que getHealth renvoie "connected", la latence, le compte bronze_trips et l'etat pipeline
  it('retourne un etat connected avec la latence, le compte bronze_trips et les runs pipeline quand MongoDB repond', async () => {
    const finishedAt = new Date('2026-12-11T13:05:00.000Z');
    mockCountExec.mockResolvedValueOnce(4250);
    mockPipelineListRuns.mockResolvedValueOnce([
      {
        status: 'success',
        startedAt: new Date('2026-12-11T13:04:00.000Z'),
        finishedAt,
        durationMs: 60000,
      },
      {
        status: 'failed',
        startedAt: new Date('2026-12-11T12:00:00.000Z'),
        error: 'Python failed',
      },
    ]);

    const resultat = await service.getHealth();

    expect(mockPing).toHaveBeenCalledTimes(1);
    expect(mockEstimatedDocumentCount).toHaveBeenCalledTimes(1);
    expect(mockPipelineListRuns).toHaveBeenCalledTimes(1);
    expect(resultat.database.status).toBe('connected');
    expect(typeof resultat.database.latencyMs).toBe('number');
    expect(resultat.database.latencyMs).toBeGreaterThanOrEqual(0);
    expect(resultat.bronzeObservations).toBe(4250);
    expect(resultat.pipeline).toEqual({
      status: 'success',
      latestRun: finishedAt,
      latestDurationMs: 60000,
      recentErrorLogs: ['Python failed'],
    });
  });

  // Test 3 : Verifie que getHealth renvoie "disconnected" si la connexion n'est pas prete (readyState !== 1)
  it('retourne disconnected sans appeler ping ni estimatedDocumentCount si readyState n est pas 1', async () => {
    mockConnection.readyState = 0;

    const resultat = await service.getHealth();

    expect(mockPing).not.toHaveBeenCalled();
    expect(mockEstimatedDocumentCount).not.toHaveBeenCalled();
    expect(mockPipelineListRuns).not.toHaveBeenCalled();
    expect(resultat).toEqual({
      database: {
        status: 'disconnected',
        latencyMs: null,
      },
      bronzeObservations: null,
      pipeline: {
        status: 'unavailable',
        latestRun: null,
        latestDurationMs: null,
        recentErrorLogs: null,
      },
    });
  });

  // Test 4 : Verifie que getHealth passe en "disconnected" si le ping echoue
  it('retourne disconnected avec une latence si admin().ping() echoue', async () => {
    mockPing.mockRejectedValueOnce(new Error('ping timeout'));

    const resultat = await service.getHealth();

    expect(mockPing).toHaveBeenCalledTimes(1);
    expect(mockEstimatedDocumentCount).not.toHaveBeenCalled();
    expect(resultat.database.status).toBe('disconnected');
    expect(typeof resultat.database.latencyMs).toBe('number');
    expect(resultat.bronzeObservations).toBeNull();
  });

  // Test 5 : Verifie que bronzeObservations vaut null si estimatedDocumentCount echoue alors que le ping a reussi
  it('retourne bronzeObservations null si estimatedDocumentCount echoue apres un ping reussi', async () => {
    mockCountExec.mockRejectedValueOnce(new Error('collection read error'));

    const resultat = await service.getHealth();

    expect(resultat.database.status).toBe('connected');
    expect(typeof resultat.database.latencyMs).toBe('number');
    expect(resultat.bronzeObservations).toBeNull();
  });
});
