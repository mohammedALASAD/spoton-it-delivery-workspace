import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { Pool } from 'pg';
import { readFileSync } from 'fs';
import { join } from 'path';
import { AppModule } from './app.module';

async function applySchema() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5432/spoton_challenge',
  });
  const sql = readFileSync(join(__dirname, '../src/database/schema.sql'), 'utf8');
  await pool.query(sql);
  await pool.end();
}

async function bootstrap() {
  await applySchema();
  const app = await NestFactory.create(AppModule);
  app.enableCors({ origin: true, credentials: true });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  await app.listen(process.env.PORT ? Number(process.env.PORT) : 3001);
  console.log('API running on http://localhost:3001');
}

void bootstrap();
