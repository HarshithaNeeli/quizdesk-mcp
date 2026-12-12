import mongoose from 'mongoose';

/** Current connection state for /health. */
export function getDbStatus() {
  return mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
}

/** Connect to MongoDB. On failure, log and leave the server running. */
export async function connectDb() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('MongoDB: MONGODB_URI is not set. Server continues with db disconnected.');
    return;
  }

  try {
    await mongoose.connect(uri);
    console.log('MongoDB connected');
  } catch (err) {
    console.error('MongoDB connection failed. Server continues with db disconnected.');
    console.error(err.message || err);
  }
}
