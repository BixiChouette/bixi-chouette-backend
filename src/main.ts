import { NestFactory } from '@nestjs/core';
import { ValidationPipe, VersioningType } from '@nestjs/common';
import { AppModule } from './app.module';
import helmet from 'helmet';
import { setupSwagger } from './common/swagger/setup-swagger';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.use(helmet());

  app.enableCors({
    origin: [
      'http://localhost:3000', // Next.js / Create React App
      'http://localhost:5173', // Vite
      'http://localhost:4173', // Vite preview (build)
    ],
    credentials: true,
  });

  app.setGlobalPrefix('api');

  // Versionnage de l'API : /api/v1
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: '1',
  });

  // Validation globale des DTO
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true
      }
    }),
  );
  setupSwagger(app);
  await app.listen(process.env.PORT ?? 3000);
}

bootstrap();
