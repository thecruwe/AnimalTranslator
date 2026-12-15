import { type INestApplication, StandardSchemaValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

/**
 * Общая настройка приложения: её вызывают и main.ts, и e2e-тесты,
 * чтобы тесты проверяли то же приложение, что запускается.
 */
export function setupApp(app: INestApplication) {
  app.setGlobalPrefix('api');
  // Проверяет тело и параметры запросов по Zod-схемам из @Body({ schema }) и т.п.
  app.useGlobalPipes(new StandardSchemaValidationPipe());
  app.enableCors({
    // адрес(а) фронта через запятую; без значения разрешены все (удобно локально)
    origin: process.env.CORS_ORIGIN?.split(',').map((o) => o.trim()) ?? true,
  });

  const config = new DocumentBuilder()
    .setTitle('Animal Translator API')
    .setDescription('Трактовка сигналов животных по правилам и источникам из базы')
    .setVersion('0.0.1')
    .build();
  // Документ строится лениво, при первом запросе. Zod 4 отдаёт JSON Schema сам, конвертер не нужен.
  const documentFactory = () => SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, documentFactory);
}
