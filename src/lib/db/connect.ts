import mongoose from "mongoose";

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

declare global {
  var __grabioMongooseCache: MongooseCache | undefined;
}

const cached: MongooseCache = globalThis.__grabioMongooseCache ?? {
  conn: null,
  promise: null,
};

if (!globalThis.__grabioMongooseCache) {
  globalThis.__grabioMongooseCache = cached;
}

/**
 * Connects to MongoDB using a global connection pool so serverless functions
 * and Next.js route handlers reuse the existing connection instead of opening
 * a new connection per request.
 */
export async function connectDB(): Promise<typeof mongoose> {
  if (cached.conn && mongoose.connection.readyState === 1) {
    return cached.conn;
  }

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error(
      "MONGODB_URI environment variable is missing. Please configure it in .env.local."
    );
  }

  if (!cached.promise) {
    cached.promise = mongoose
      .connect(uri, {
        bufferCommands: false,
        maxPoolSize: 10,
        minPoolSize: 1,
        serverSelectionTimeoutMS: 15000,
        socketTimeoutMS: 45000,
        family: 4,
      })
      .then((mongooseInstance) => mongooseInstance)
      .catch((error) => {
        cached.promise = null;
        throw error;
      });
  }

  cached.conn = await cached.promise;
  return cached.conn;
}

export function resetDBCacheForTests(): void {
  cached.conn = null;
  cached.promise = null;
}
