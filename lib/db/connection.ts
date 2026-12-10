import mongoose from "mongoose";

type MongooseCache = {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
};

declare global {
   
  var mongoose: MongooseCache | undefined;
}

const cached: MongooseCache = global.mongoose || { conn: null, promise: null };
if (!global.mongoose) global.mongoose = cached;

// Query filters are always constructed server-side from Zod-validated
// primitives, so we do not enable the global `sanitizeFilter` toggle: it wraps
// every legitimate operator (`$in`, `$regex`, `$gt`, …) in `$eq` and breaks
// real queries. `strictQuery` still strips unknown paths defensively. If a
// future endpoint ever accepts a raw filter object, wrap it in `mongoose.trusted()`
// after validating it, or sanitize it before constructing the query.
mongoose.set("strictQuery", true);

const MONGODB_URI = process.env.MONGODB_URI ?? "mongodb://localhost:27017/invoice_generator";

async function connectDB(): Promise<typeof mongoose> {
  if (cached.conn) return cached.conn;

  if (!cached.promise) {
    const opts = {
      bufferCommands: false,
      maxPoolSize: 10,
      minPoolSize: 2,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
      autoIndex: process.env.NODE_ENV !== "production",
    };

    const connectWithRetry = async (retries = 3, delay = 1000): Promise<typeof mongoose> => {
      try {
        const connection = await mongoose.connect(MONGODB_URI, opts);
        return connection;
      } catch (error) {
        if (retries > 0) {
          await new Promise((resolve) => setTimeout(resolve, delay));
          return connectWithRetry(retries - 1, delay * 2);
        }
        throw error;
      }
    };

    cached.promise = connectWithRetry();
  }

  try {
    cached.conn = await cached.promise;
  } catch (error) {
    cached.promise = null;
    throw error;
  }

  return cached.conn;
}

export async function checkMongoHealth(): Promise<boolean> {
  try {
    if (!mongoose.connection.db) await connectDB();
    await mongoose.connection.db?.admin().ping();
    return true;
  } catch {
    return false;
  }
}

export default connectDB;
