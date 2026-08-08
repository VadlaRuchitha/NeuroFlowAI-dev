import { createApp } from './app.js';
import { connectDatabase } from './config/database.js';
import { env } from './config/env.js';
import { repository } from './data/repository.js';
import { seedDemoData } from './services/seedService.js';

const database = await connectDatabase();
repository.setMode(database.mode);
if (env.seedSampleData) await seedDemoData();
const app = createApp();

app.listen(env.port, () => {
  console.log(`NeuroFlow API listening on http://localhost:${env.port} (${database.mode} mode)`);
});
