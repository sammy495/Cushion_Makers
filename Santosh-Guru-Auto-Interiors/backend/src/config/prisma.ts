import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import { env } from './env';

// PostgreSQL connection pool shared by the whole API.
const pool = new pg.Pool({ connectionString: env.DATABASE_URL, max: 10 });

export const prisma = new PrismaClient({
  adapter: new PrismaPg(pool),
  log: env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
});

export async function closeDb(): Promise<void> {
  await prisma.$disconnect();
  await pool.end();
}
