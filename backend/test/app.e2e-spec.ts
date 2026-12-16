import { Body, Controller, INestApplication, Module, Post } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { z } from 'zod';

// PrismaService требует DATABASE_URL при создании; здесь база подменяется заглушкой
process.env.DATABASE_URL ??= 'postgresql://user:pass@127.0.0.1:1/none';
const { AppModule } = await import('../src/app.module.js');
const { PrismaService } = await import('../src/shared/prisma/prisma.service.js');
const { PARAMS } = await import('../src/shared/params.js');
const { setupApp } = await import('../src/setup-app.js');

// Контроллер только для теста: проверяем, что Swagger строит схему тела из Zod
const probeSchema = z.object({ species: z.string().min(1) });
@Controller('probe')
class ProbeController {
  @Post()
  probe(@Body({ schema: probeSchema }) body: z.infer<typeof probeSchema>) {
    return body;
  }
}
@Module({ controllers: [ProbeController] })
class ProbeModule {}

describe('App (e2e)', () => {
  let app: INestApplication<App>;
  const queryRaw = vi.fn();

  beforeEach(async () => {
    queryRaw.mockReset();
    const moduleRef = await Test.createTestingModule({ imports: [AppModule, ProbeModule] })
      .overrideProvider(PrismaService)
      .useValue({ $queryRaw: queryRaw })
      .compile();
    app = moduleRef.createNestApplication();
    setupApp(app);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('GET /api/health reports ok when the database answers', async () => {
    queryRaw.mockResolvedValue([{ '?column?': 1 }]);
    await request(app.getHttpServer()).get('/api/health').expect(200).expect({ status: 'ok', db: 'ok' });
  });

  it('GET /api/health returns 503 when the database is down', async () => {
    queryRaw.mockRejectedValue(new Error('connection refused'));
    const res = await request(app.getHttpServer()).get('/api/health').expect(503);
    expect(res.body).toEqual({ statusCode: 503, message: 'База данных недоступна', details: [] });
  });

  it('GET /api/ping answers without touching the database', async () => {
    await request(app.getHttpServer()).get('/api/ping').expect(200).expect({ status: 'ok' });
    expect(queryRaw).not.toHaveBeenCalled();
  });

  it('GET /api/params returns the parameters', async () => {
    await request(app.getHttpServer()).get('/api/params').expect(200).expect(PARAMS);
  });

  it('validates the body with Zod', async () => {
    await request(app.getHttpServer()).post('/api/probe').send({ species: '' }).expect(400);
    await request(app.getHttpServer()).post('/api/probe').send({ species: 'cat' }).expect(201);
  });

  it('Swagger document includes the request schema built from Zod', async () => {
    const res = await request(app.getHttpServer()).get('/api/docs-json').expect(200);
    const body = res.body.paths['/api/probe'].post.requestBody;
    const schema = body.content['application/json'].schema;
    // схема может прийти inline или ссылкой на components
    const resolved = schema.$ref
      ? res.body.components.schemas[schema.$ref.split('/').pop()]
      : schema;
    expect(resolved.properties.species).toMatchObject({ type: 'string', minLength: 1 });
  });
});
