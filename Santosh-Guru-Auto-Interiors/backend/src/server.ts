import { createApp } from './app';
import { env } from './config/env';
import { closeDb, prisma } from './config/prisma';

async function main() {
  await prisma.$queryRaw`SELECT 1`; // fail fast if PostgreSQL is not reachable
  const app = createApp();
  const server = app.listen(env.PORT, () => {
    console.log(`Santosh and Guru API running at http://localhost:${env.PORT}/api`);
  });

  const shutdown = async (signal: string) => {
    console.log(`${signal} received, shutting down`);
    server.close();
    await closeDb();
    process.exit(0);
  };
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch(async (err: Error) => {
  console.error('Could not start the API:', err.message);
  console.error('Check that PostgreSQL is running and DATABASE_URL in backend/.env is correct.');
  await closeDb().catch(() => undefined);
  process.exit(1);
});
