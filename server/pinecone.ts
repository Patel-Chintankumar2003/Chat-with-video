import { Pinecone } from '@pinecone-database/pinecone';

// REMOVE all the dotenv, path, and fileURLToPath logic.
// The environment variables are now correctly loaded by index.ts.
const pineconeApiKey = process.env.PINECONE_API_KEY;

if (!pineconeApiKey) {
  throw new Error('Missing Pinecone API key');
}

const pinecone = new Pinecone({
  apiKey: pineconeApiKey ,
});

export const pineconeIndex = pinecone.Index('video-chat-index');