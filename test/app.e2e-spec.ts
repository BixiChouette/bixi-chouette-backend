import { INestApplication, VersioningType } from '@nestjs/common';
import { afterEach, beforeAll, describe, it } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { PassportModule } from '@nestjs/passport';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import request from 'supertest';
import { AdminController } from '../src/admin/admin.controller';
import { AdminService } from '../src/admin/admin.service';
import { AnalyticsController } from '../src/analytics/analytics.controller';
import { AnalyticsService } from '../src/analytics/analytics.service';
import { AppController as RootController } from '../src/app.controller';
import { AppService } from '../src/app.service';
import { AuthController } from '../src/auth/auth.controller';
import { AuthService } from '../src/auth/auth.service';
import { setupSwagger } from '../src/common/swagger/setup-swagger';
import { ObservationsController } from '../src/observations/observations.controller';
import { ObservationsService } from '../src/observations/observations.service';
import { PipelineController } from '../src/pipeline/pipeline.controller';
import { PipelineService } from '../src/pipeline/pipeline.service';
import { UsersController } from '../src/users/users.controller';
import { UsersService } from '../src/users/users.service';

describe('Swagger docs (e2e)', () => {
  let docsApp: INestApplication;

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [PassportModule.register({ defaultStrategy: 'jwt' })],
      controllers: [
        AdminController,
        PipelineController,
        AnalyticsController,
        RootController,
        AuthController,
        ObservationsController,
        UsersController,
      ],
      providers: [
        { provide: AdminService, useValue: {} },
        { provide: PipelineService, useValue: {} },
        { provide: AnalyticsService, useValue: {} },
        { provide: AppService, useValue: { getHello: () => 'Hello World!' } },
        { provide: AuthService, useValue: {} },
        { provide: ObservationsService, useValue: {} },
        { provide: UsersService, useValue: {} },
      ],
    }).compile();

    docsApp = moduleFixture.createNestApplication();
    docsApp.setGlobalPrefix('api');
    docsApp.enableVersioning({
      type: VersioningType.URI,
      defaultVersion: '1',
    });
    setupSwagger(docsApp);
    await docsApp.init();
  });

  it('serves the UI and versioned OpenAPI paths without a token', async () => {
    const docs = await request(docsApp.getHttpServer())
      .get('/api/docs-json')
      .expect(200);
    const paths = docs.body.paths;

    expect(paths).toEqual(
      expect.objectContaining({
        '/api/v1/auth/login': expect.any(Object),
        '/api/v1/observations': expect.any(Object),
        '/api/v1/analytics/kpi': expect.any(Object),
      }),
    );
    expect(paths).toEqual(
      expect.objectContaining({
        '/api/v1/admin/pipeline/run': expect.any(Object),
        '/api/v1/admin/pipeline/runs': expect.any(Object),
        '/api/v1/admin/pipeline/runs/{id}': expect.any(Object),
        '/api/v1/admin/health': expect.any(Object),
      }),
    );
    expect(paths['/api/v1/auth/login'].post.tags).toContain('Auth');
    expect(paths['/api/v1/auth/login'].post.summary).toBeTruthy();
    expect(paths['/api/v1/observations'].get.parameters.length).toBeGreaterThan(
      0,
    );
    expect(paths['/api/v1/users'].get.responses['403']).toBeDefined();
    expect(
      docs.body.components.schemas.ErrorResponseDto.properties,
    ).not.toHaveProperty('path');

    const ui = await request(docsApp.getHttpServer())
      .get('/api/docs')
      .expect(200);
    expect(ui.text).toContain('swagger-ui');

    if (process.env.EXPORT_OPENAPI === 'true') {
      const docsDirectory = resolve(process.cwd(), 'docs');
      mkdirSync(docsDirectory, { recursive: true });
      writeFileSync(
        resolve(docsDirectory, 'openapi.json'),
        `${JSON.stringify(docs.body, null, 2)}\n`,
        'utf8',
      );
    }
  });

  afterEach(async () => {
    await docsApp?.close();
  });
});
