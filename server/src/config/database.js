import mongoose from 'mongoose';
import { env } from './env.js';

export async function connectDatabase() {
  if (!env.mongoUri) {
    return { connected: false, mode: 'memory', reason: 'MONGODB_URI is not configured' };
  }

  try {
    await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 4000 });
    return { connected: true, mode: 'mongo' };
  } catch (error) {
    console.warn(`MongoDB unavailable; using memory repository. ${error.message}`);
    return { connected: false, mode: 'memory', reason: error.message };
  }
}
