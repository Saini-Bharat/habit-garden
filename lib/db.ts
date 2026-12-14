import mongoose from "mongoose";
import { MongoClient } from "mongodb";
import { env } from "./env";

type Cached = { conn: typeof mongoose | null; promise: Promise<typeof mongoose> | null };
const globalCache = globalThis as unknown as { _mongoose?: Cached; _mongoClient?: Promise<MongoClient> };

export async function connectDb(): Promise<typeof mongoose> {
  const cache = globalCache._mongoose ?? (globalCache._mongoose = { conn: null, promise: null });
  if (cache.conn) return cache.conn;
  if (!cache.promise) cache.promise = mongoose.connect(env.mongodbUri);
  cache.conn = await cache.promise;
  return cache.conn;
}

export function mongoClientPromise(): Promise<MongoClient> {
  if (!globalCache._mongoClient) {
    globalCache._mongoClient = new MongoClient(env.mongodbUri).connect();
  }
  return globalCache._mongoClient;
}
