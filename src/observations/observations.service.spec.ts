import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { BronzeTrip } from '../schemas/bronze-trip.schema';
import { SilverTrip } from '../schemas/silver-trip.schema';
import { ObservationsPageOptionsDto } from './dto/observations-page-options.dto';
import { ObservationsController } from './observations.controller';
import { ObservationsService } from './observations.service';

describe('ObservationsService', () => {
  let service: ObservationsService;
  let controller: ObservationsController;
  let mockCountExec: jest.Mock;
  let mockCountDocuments: jest.Mock;
  let mockFindExec: jest.Mock;
  let mockLimit: jest.Mock;
  let mockSkip: jest.Mock;
  let mockSort: jest.Mock;
  let mockFind: jest.Mock;

  beforeEach(async () => {
    mockCountExec = jest.fn().mockResolvedValue(0);
    mockCountDocuments = jest.fn().mockReturnValue({ exec: mockCountExec });

    mockFindExec = jest.fn().mockResolvedValue([]);
    mockLimit = jest.fn().mockReturnValue({ exec: mockFindExec });
    mockSkip = jest.fn().mockReturnValue({ limit: mockLimit });
    mockSort = jest.fn().mockReturnValue({ skip: mockSkip });
    mockFind = jest.fn().mockReturnValue({ sort: mockSort });

    const module: TestingModule = await Test.createTestingModule({
      controllers: [ObservationsController],
      providers: [
        ObservationsService,
        {
          provide: getModelToken(BronzeTrip.name),
          useValue: {},
        },
        {
          provide: getModelToken(SilverTrip.name),
          useValue: {
            countDocuments: mockCountDocuments,
            find: mockFind,
          },
        },
      ],
    }).compile();

    service = module.get<ObservationsService>(ObservationsService);
    controller = module.get<ObservationsController>(ObservationsController);
  });

  it('filtre par station et arrondissement en mode insensible a la casse et echapper les caracteres speciaux', async () => {
    const fakeDocs = [{ start_station: 'Métro Berri-UQAM (Est)' }];
    mockCountExec.mockResolvedValueOnce(15);
    mockFindExec.mockResolvedValueOnce(fakeDocs);

    const dto: ObservationsPageOptionsDto = {
      page: 2,
      limit: 10,
      start_station: '  Berri (Est)  ',
      start_arrondissement: 'Plateau',
      end_station: 'Atwater',
    };

    const result = await controller.findAllObservations(dto);

    const expectedFilter = {
      start_station: { $regex: 'Berri \\(Est\\)', $options: 'i' },
      start_arrondissement: { $regex: 'Plateau', $options: 'i' },
      end_station: { $regex: 'Atwater', $options: 'i' },
    };

    expect(mockCountDocuments).toHaveBeenCalledWith(expectedFilter);
    expect(mockFind).toHaveBeenCalledWith(expectedFilter);
    expect(mockSort).toHaveBeenCalledWith({ start_time: -1 });
    expect(mockSkip).toHaveBeenCalledWith(10);
    expect(mockLimit).toHaveBeenCalledWith(10);
    expect(result).toEqual({
      data: fakeDocs,
      pagination: {
        page: 2,
        limit: 10,
        totalItems: 15,
        totalPages: 2,
        hasNextPage: false,
      },
    });
  });

  it('filtre par plage de dates startDate et endDate', async () => {
    mockCountExec.mockResolvedValueOnce(1);
    mockFindExec.mockResolvedValueOnce([]);

    await service.findAllObservations({
      page: 1,
      limit: 10,
      startDate: '2025-05-01',
      endDate: '2025-05-31',
    });

    expect(mockFind).toHaveBeenCalledWith({
      start_time: {
        $gte: new Date('2025-05-01'),
        $lte: new Date('2025-05-31T23:59:59.999Z'),
      },
    });
  });

  it('rejette une plage de dates invalide quand startDate > endDate', async () => {
    await expect(
      service.findAllObservations({
        page: 1,
        limit: 10,
        startDate: '2025-06-01',
        endDate: '2025-05-01',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('valide les query params avec le ValidationPipe global (whitelist + forbidNonWhitelisted)', async () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    });

    const transformed = (await pipe.transform(
      {
        page: '1',
        limit: '10',
        startDate: '2025-05-01',
        endDate: '2025-05-31',
        start_station: 'Berri',
      },
      { type: 'query', metatype: ObservationsPageOptionsDto },
    )) as ObservationsPageOptionsDto;

    expect(transformed.page).toBe(1);
    expect(transformed.limit).toBe(10);
    expect(transformed.startDate).toBe('2025-05-01');
    expect(transformed.endDate).toBe('2025-05-31');
    expect(transformed.start_station).toBe('Berri');
  });
});
