// src/server/lib/mongodb.ts
import { MongoClient } from "mongodb";

// Extend Node.js global type to include our custom property
declare global {
  // eslint-disable-next-line no-var
  var _mongoClientPromise: Promise<MongoClient> | undefined;
}

const uri = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/video-chat-app";
if (!uri) {
  throw new Error("Missing MONGO_URI environment variable");
}

const client = new MongoClient(uri);
let clientPromise: Promise<MongoClient>;

if (process.env.NODE_ENV === "development") {
  // In dev, use a global variable so it's preserved across HMR
  if (!global._mongoClientPromise) {
    global._mongoClientPromise = client.connect();
  }
  clientPromise = global._mongoClientPromise;
} else {
  // In production, don't use the global
  clientPromise = client.connect();
}

export default clientPromise;
