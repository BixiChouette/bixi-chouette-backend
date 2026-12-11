import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

export function setupSwagger(app: INestApplication) {
    const config = new DocumentBuilder()
    .setTitle('BixiChouette API')
    .setDescription('API REST de collecte et d\'analyse des trajets BIXI Montréal (Bronze/Silver/Gold)')
    .setVersion('1.0')
    .addBearerAuth()
    .addTag('Auth')
    .addTag('Observations')
    .addTag('Analytics')
    .addTag('Users')
    .addTag('Admin')
    .addTag('App')
    .build();

    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document, {
        jsonDocumentUrl: 'api/docs-json',
        swaggerOptions: { persistAuthorization: true, tagsSorter: 'alpha' },
    });
}