import { MongoClient, type Db } from "mongodb";

const uri = process.env.MONGODB_URI;

if (!uri) {
  throw new Error("MONGODB_URI must be set for the AI Resume & Job Matcher.");
}

const client = new MongoClient(uri, {
  maxPoolSize: 10,
  serverSelectionTimeoutMS: 10_000,
});

let dbPromise: Promise<Db> | null = null;

export function getMongoDb(): Promise<Db> {
  if (!dbPromise) {
    dbPromise = client.connect().then((connected) => {
      const dbName = new URL(uri).pathname.replace(/^\/+/, "") || "resume_matcher";
      return connected.db(dbName);
    });
  }
  return dbPromise;
}

export async function ensureMongoIndexes(): Promise<void> {
  const db = await getMongoDb();
  await Promise.all([
    db.collection("sessions").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection("users").createIndex({ email: 1 }, { sparse: true }),
    db.collection("resumes").createIndex({ userId: 1, uploadedAt: -1 }),
    db.collection("jobs").createIndex({ userId: 1, createdAt: -1 }),
    db.collection("matches").createIndex({ userId: 1, createdAt: -1 }),
    db.collection("applications").createIndex({ userId: 1, appliedDate: -1 }),
    db.collection("interviews").createIndex({ userId: 1, createdAt: -1 }),
    db.collection("activities").createIndex({ userId: 1, createdAt: -1 }),
  ]);
}