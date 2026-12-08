import mongoose from 'mongoose';

// Define the cache type
type MongooseCache = {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
};

// Extend the global type to include mongoose cache
declare global {
  // eslint-disable-next-line no-var
  var mongoose: MongooseCache | undefined;
}

// Initialize the cache
let cached: MongooseCache = global.mongoose || { conn: null, promise: null };

if (!global.mongoose) {
  global.mongoose = cached;
}

/**
 * Connect to MongoDB using a singleton pattern with connection pooling.
 * Reuses existing connections in serverless environments.
 * 
 * @returns Promise resolving to the mongoose instance
 * @throws Error if MONGODB_URI is not defined or connection fails after retries
 */
async function connectDB(): Promise<typeof mongoose> {
  // Return existing connection if available
  if (cached.conn) {
    return cached.conn;
  }

  // Validate MongoDB URI
  if (!process.env.MONGODB_URI) {
    throw new Error(
      'Please define the MONGODB_URI environment variable inside .env.local'
    );
  }

  // Create new connection promise if not exists
  if (!cached.promise) {
    const opts = {
      bufferCommands: false,
      maxPoolSize: 10,
      minPoolSize: 2,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
    };

    // Implement retry logic
    const connectWithRetry = async (retries = 3, delay = 1000): Promise<typeof mongoose> => {
      try {
        const connection = await mongoose.connect(process.env.MONGODB_URI!, opts);
        console.log('MongoDB connected successfully');
        return connection;
      } catch (error) {
        if (retries > 0) {
          console.warn(
            `MongoDB connection failed. Retrying in ${delay}ms... (${retries} retries left)`
          );
          await new Promise((resolve) => setTimeout(resolve, delay));
          return connectWithRetry(retries - 1, delay * 2); // Exponential backoff
        }
        console.error('MongoDB connection failed after all retries:', error);
        throw error;
      }
    };

    cached.promise = connectWithRetry();
  }

  try {
    cached.conn = await cached.promise;
  } catch (error) {
    cached.promise = null; // Reset promise on failure to allow retry
    throw error;
  }

  return cached.conn;
}

export default connectDB;
