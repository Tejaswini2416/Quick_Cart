import mongoose from 'mongoose';
import { env } from './env.js';

export async function connectDB(uri = env.mongoUri, options = {}) {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  mongoose.set('strictQuery', true);
  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
      ...options,
    });
  } catch (err) {
    if (err?.message?.includes('ECONNREFUSED')) {
      err.message =
        `Could not connect to MongoDB at ${uri}. ` +
        `Start local MongoDB (e.g. C:\\Windows\\System32\\net.exe start MongoDB or services.msc) ` +
        `or set a MongoDB Atlas MONGO_URI in server/.env.`;
    }
    throw err;
  }
  return mongoose.connection;
}

export async function disconnectDB() {
  if (mongoose.connection.readyState === 1) {
    await mongoose.disconnect();
  }
}
