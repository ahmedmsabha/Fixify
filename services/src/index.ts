import { config } from 'dotenv';

config();

const { buildApp } = await import('./app.js');

const app = await buildApp();

try {
  await app.listen({ host: app.env.HOST, port: app.env.PORT });
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
