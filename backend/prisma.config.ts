import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: {
    // generate не ходит в базу, поэтому без DATABASE_URL он тоже работает
    url: process.env.DATABASE_URL ?? '',
  },
});
