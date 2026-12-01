import mongoose from 'mongoose';
import { env } from './env.js';

let connectionPromise;

mongoose.connection.on('disconnected', () => {
  connectionPromise = undefined;
});

export async function connectDatabase() {
  mongoose.set('strictQuery', true);

  if (mongoose.connection.readyState === 1) return mongoose.connection;
  if (mongoose.connection.readyState === 2) return mongoose.connection.asPromise();
  if (!connectionPromise) {
    connectionPromise = mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 10000 })
      .then((connection) => {
        console.info('MongoDB connected');
        return connection;
      })
      .catch((error) => {
        connectionPromise = undefined;
        throw error;
      });
  }

  return connectionPromise;
}
 
