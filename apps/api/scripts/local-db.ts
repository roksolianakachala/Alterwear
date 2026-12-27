import { startPostgres } from './postgres.js';

const { server, url } = await startPostgres({ dir: '.local-db', port: 54329, persistent: true });
console.log(`Локальна база працює: ${url}\nЩоб зупинити, натисніть Ctrl+C`);

const stop = async () => {
  await server.stop();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
