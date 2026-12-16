import { spawn } from 'node:child_process';
if (!process.env.DATABASE_URL) {
  const { POSTGRES_USER, POSTGRES_PASSWORD, POSTGRES_DB = 'museoflow' } = process.env;
  if (!POSTGRES_USER || !POSTGRES_PASSWORD) throw new Error('Configurazione PostgreSQL mancante');
  process.env.DATABASE_URL = `postgresql://${encodeURIComponent(POSTGRES_USER)}:${encodeURIComponent(POSTGRES_PASSWORD)}@db:5432/${encodeURIComponent(POSTGRES_DB)}?schema=public&connect_timeout=3&pool_timeout=3&socket_timeout=3`;
}
function run(command, args) {
  return new Promise((resolve) => {
    const child = spawn(command, args, { stdio: 'inherit', env: process.env });
    const terminate = () => child.kill('SIGTERM');
    process.on('SIGTERM', terminate);
    process.on('SIGINT', terminate);
    child.on('error', () => resolve(1));
    child.on('exit', (code) => {
      process.off('SIGTERM', terminate);
      process.off('SIGINT', terminate);
      resolve(code ?? 1);
    });
  });
}
const migrated = await run('node', ['node_modules/prisma/build/index.js', 'migrate', 'deploy', '--schema', 'database/schema.prisma']);
if (migrated !== 0) process.exit(migrated);
const [command, ...args] = process.argv.slice(2);
process.exit(await run(command, args));
