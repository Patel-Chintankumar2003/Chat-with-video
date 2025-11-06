// src/server/storage.ts
import { Collection, Document, MongoClient, ObjectId } from "mongodb";
import clientPromise from "./mongodb";
import type { User, InsertUser, Video, InsertVideo, ChatMessage, InsertChatMessage } from "@shared/schema";

// Helper function to get a collection
async function getCollection<T extends Document>(collectionName: string): Promise<Collection<T>> {
  const client: MongoClient = await clientPromise;
  const db = client.db("video-chat-app"); // Use your desired DB name
  return db.collection<T>(collectionName);
}

// Interface (keep as is from original file for compatibility)
export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  createVideo(video: InsertVideo): Promise<Video>;
  getVideo(id: string): Promise<Video | undefined>;
  getAllVideos(): Promise<Video[]>;
  updateVideo(id: string, updates: Partial<Video>): Promise<Video | undefined>;
  deleteVideo(id: string): Promise<boolean>;
  createChatMessage(message: InsertChatMessage): Promise<ChatMessage>;
  getChatMessages(): Promise<ChatMessage[]>;
  clearChatHistory(): Promise<void>;
}

// MongoDB Storage Implementation
export class MongoStorage implements IStorage {
  private async videos(): Promise<Collection<Document>> {
    return getCollection("videos");
  }

  private async chatMessages(): Promise<Collection<Document>> {
    return getCollection("chatMessages");
  }

  // --- Video Operations ---
  async createVideo(insertVideo: InsertVideo): Promise<Video> {
    const videos = await this.videos();
    const video: Omit<Video, 'id'> = {
      ...insertVideo,
      duration: insertVideo.duration || null,
      size: insertVideo.size || null,
      status: "processing",
      uploadedAt: new Date(),
      processedAt: null,
      transcript: null,
    };
    const result = await videos.insertOne(video);
    return { ...video, id: result.insertedId.toHexString() };
  }

  async getVideo(id: string): Promise<Video | undefined> {
    const videos = await this.videos();
    const doc = await videos.findOne({ _id: new ObjectId(id) });
    if (!doc) return undefined;
    const { _id, ...rest } = doc;
    return { ...rest, id: _id.toHexString() } as Video;
  }

  async getAllVideos(): Promise<Video[]> {
    const videos = await this.videos();
    const docs = await videos.find({}).sort({ uploadedAt: -1 }).toArray();
    return docs.map(doc => {
      const { _id, ...rest } = doc;
      return { ...rest, id: _id.toHexString() } as Video;
    });
  }

  async updateVideo(id: string, updates: Partial<Video>): Promise<Video | undefined> {
    const videos = await this.videos();
    const result = await videos.findOneAndUpdate(
      { _id: new ObjectId(id) },
      { $set: updates },
      { returnDocument: "after" }
    );
    if (!result) return undefined;
    const { _id, ...rest } = result;
    return { ...rest, id: _id.toHexString() } as Video;
  }

  async deleteVideo(id: string): Promise<boolean> {
    const videos = await this.videos();
    const result = await videos.deleteOne({ _id: new ObjectId(id) });
    return result.deletedCount === 1;
  }

  // --- Chat Operations ---
  async createChatMessage(insertMessage: InsertChatMessage): Promise<ChatMessage> {
    const messages = await this.chatMessages();
    const message: Omit<ChatMessage, 'id'> = {
        ...insertMessage,
        relatedVideoIds: insertMessage.relatedVideoIds || null,
        timestamp: new Date()
    };
    const result = await messages.insertOne(message);
    return { ...message, id: result.insertedId.toHexString() };
  }

  async getChatMessages(): Promise<ChatMessage[]> {
    const messages = await this.chatMessages();
    const docs = await messages.find({}).sort({ timestamp: 1 }).toArray();
    return docs.map(doc => {
        const { _id, ...rest } = doc;
        return { ...rest, id: _id.toHexString() } as ChatMessage;
    });
  }

  async clearChatHistory(): Promise<void> {
    const messages = await this.chatMessages();
    await messages.deleteMany({});
  }

  // --- User Operations (Not implemented for brevity) ---
  async getUser(id: string): Promise<User | undefined> { throw new Error("Not implemented"); }
  async getUserByUsername(username: string): Promise<User | undefined> { throw new Error("Not implemented"); }
  async createUser(user: InsertUser): Promise<User> { throw new Error("Not implemented"); }
}

export const storage = new MongoStorage();