import mongoose from 'mongoose';
import { config } from '../config/env.js';

let isConnected = false;

export async function connectDB() {
  if (isConnected) return mongoose.connection;

  const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/roomora';

  await mongoose.connect(mongoUri, {
    autoIndex: true,
    serverSelectionTimeoutMS: 5000,
  });

  isConnected = true;
  console.log(`MongoDB connected: ${mongoUri}`);

  mongoose.connection.on('disconnected', () => {
    isConnected = false;
    console.warn('MongoDB disconnected');
  });

  mongoose.connection.on('error', (err) => {
    console.error('MongoDB connection error:', err.message);
  });

  return mongoose.connection;
}

export function getConnectionStatus() {
  return isConnected;
}

export default { connectDB, getConnectionStatus };