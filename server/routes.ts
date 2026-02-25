import type { Express } from "express";
import express from "express";
import { createServer, type Server } from "http";
import fs from "fs";
import multer from "multer";
import path from "path";
import { fileURLToPath } from "url";
import { storage } from "./storage";
import { processVideo, getVideoMetadata } from "./services/videoProcessor";
import type { InsertVideo, InsertChatMessage } from "@shared/schema";
import { i } from "node_modules/vite/dist/node/types.d-aGj9QkWt";
import { generateChatResponse } from "./services/gemini";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Configure multer for file uploads
const storageConfig = multer.diskStorage({
  destination: (req, file, cb) => {
    const rootUploadsDir = path.resolve(__dirname, "..", "uploads");
    cb(null, rootUploadsDir);
  },
  filename: (req, file, cb) => {
    // Generate a unique filename with original extension
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    cb(null, 'video-' + uniqueSuffix + ext);
  }
});

const upload = multer({
  storage: storageConfig,
  limits: {
    fileSize: 100 * 1024 * 1024, // 100MB limit
  },
  fileFilter: (req, file, cb) => {
    // Check if the file is a video
    const allowedTypes = /\.(mp4|avi|mov|wmv|flv|webm|mkv)$/i;
    if (allowedTypes.test(file.originalname)) {
      cb(null, true);
    } else {
      cb(new Error('Only video files are allowed'));
    }
  }
});

export async function registerRoutes(app: Express): Promise<void> {


  // Serve uploaded videos statically
  // Serve uploaded videos statically from root
  app.use('/uploads', express.static(path.resolve(__dirname, '..', 'uploads')));

  // Get all videos
  app.get("/api/videos", async (req, res) => {
    try {
      const videos = await storage.getAllVideos();
      res.json(videos);
    } catch (error) {
      console.error("Error fetching videos:", error);
      res.status(500).json({ error: "Failed to fetch videos" });
    }
  });

  // Get a specific video
  app.get("/api/videos/:id", async (req, res) => {
    try {
      const video = await storage.getVideo(req.params.id);
      if (!video) {
        return res.status(404).json({ error: "Video not found" });
      }
      res.json(video);
    } catch (error) {
      console.error("Error fetching video:", error);
      res.status(500).json({ error: "Failed to fetch video" });
    }
  });

  // Upload a new video
// In the upload route, remove transcript processing
app.post("/api/videos/upload", upload.single("video"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No video file provided" });
    }

    // Get actual video metadata
    const metadata = await getVideoMetadata(req.file.path);
    
    // Create video record in database
    const videoData: InsertVideo = {
      title: req.file.originalname,
      filename: req.file.filename,
      filepath: req.file.path,
      size: metadata.size,
      duration: metadata.duration,
      status: "processing",
      uploadedAt: new Date(),
    };

    const video = await storage.createVideo(videoData);

    // Process the video (just metadata extraction now)
    console.log(`🚀 Starting async processing for video: ${video.id}`);
    processVideo(video.id, req.file.path)
  .catch(error => {
    console.error(`💥 An unexpected error occurred during video processing for ${video.id}:`, error);
  });

    res.json(video);
  } catch (error) {
    console.error("Error uploading video:", error);
    res.status(500).json({ error: "Failed to upload video" });
  }
});

// Add this helper function
function formatFileSize(bytes: number): string {
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  if (bytes === 0) return '0 Bytes';
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return Math.round(bytes / Math.pow(1024, i) * 100) / 100 + ' ' + sizes[i];
}

  // Delete a video
  app.delete("/api/videos/:id", async (req, res) => {
    try {
      const video = await storage.getVideo(req.params.id);
      if (!video) {
        return res.status(404).json({ error: "Video not found" });
      }

      // Then use fs directly in the delete route:
      if (fs.existsSync(video.filepath)) {
        fs.unlinkSync(video.filepath);
      }

      // Delete from database
      const success = await storage.deleteVideo(req.params.id);
      if (!success) {
        return res.status(404).json({ error: "Video not found" });
      }

      res.json({ message: "Video deleted successfully" });
    } catch (error) {
      console.error("Error deleting video:", error);
      res.status(500).json({ error: "Failed to delete video" });
    }
  });

  // Get chat messages
  app.get("/api/chat/messages", async (req, res) => {
    try {
      const messages = await storage.getChatMessages();
      res.json(messages);
    } catch (error) {
      console.error("Error fetching chat messages:", error);
      res.status(500).json({ error: "Failed to fetch chat messages" });
    }
  });

  // Send a new chat message
 app.post("/api/chat/messages", async (req, res) => {
    try {
      const { content } = req.body; // remove videoId

      if (!content) {
        return res.status(400).json({ error: "Message content is required" });
      }

      // Get chat history for context
      const chatHistory = await storage.getChatMessages();

      // Generate AI response using the new RAG pipeline
      const aiResponse = await generateChatResponse(content, chatHistory);

      // Save user message
      const userMessageData: InsertChatMessage = {
        content,
        role: "user",
      };
      const userMessage = await storage.createChatMessage(userMessageData);

      // Save AI response
      const aiMessageData: InsertChatMessage = {
        content: aiResponse,
        role: "assistant",
      };
      const aiMessage = await storage.createChatMessage(aiMessageData);

      // The response no longer needs relevantVideos
      res.json({ userMessage, aiMessage });
    } catch (error) {
      console.error("Error processing chat message:", error);
      res.status(500).json({ error: "Failed to process message" });
    }
  });

  // Clear chat history
  app.delete("/api/chat/messages", async (req, res) => {
    try {
      await storage.clearChatHistory();
      res.json({ message: "Chat history cleared" });
    } catch (error) {
      console.error("Error clearing chat history:", error);
      res.status(500).json({ error: "Failed to clear chat history" });
    }
  });

  // Get video processing status
  app.get("/api/videos/:id/status", async (req, res) => {
    try {
      const video = await storage.getVideo(req.params.id);
      if (!video) {
        return res.status(404).json({ error: "Video not found" });
      }
      res.json({ status: video.status });
    } catch (error) {
      console.error("Error getting video status:", error);
      res.status(500).json({ error: "Failed to get video status" });
    }
  });

  // Health check endpoint
   app.get("/api/health", (req, res) => res.json({ status: "OK" }));
  // Add this to routes.ts for debugging
app.get("/api/debug/videos/:id", async (req, res) => {
  try {
    const video = await storage.getVideo(req.params.id);
    if (!video) {
      return res.status(404).json({ error: "Video not found" });
    }
    
    console.log("🔍 DEBUG - Video data:", {
      id: video.id,
      title: video.title,
      status: video.status,
      transcriptLength: video.transcript?.length,
      hasTranscript: !!video.transcript,
      duration: video.duration,
      processedAt: video.processedAt
    });
    
    res.json(video);
  } catch (error) {
    console.error("Error fetching video debug info:", error);
    res.status(500).json({ error: "Failed to fetch video debug info" });
  }
});

}