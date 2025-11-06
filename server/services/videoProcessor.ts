// src/server/services/videoProcessor.ts
import * as fs from "fs";
import * as path from "path";
import { fileURLToPath } from "url";
import ffmpeg from "fluent-ffmpeg";
import { SpeechClient } from "@google-cloud/speech";
import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";
import { RecursiveCharacterTextSplitter } from "langchain/text_splitter";
import { PineconeStore } from "@langchain/pinecone";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { Document } from "langchain/document";

import { storage } from "../storage";
import { pineconeIndex } from "../pinecone";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const KEY = process.env.GOOGLE_API_KEY;

// --- Initialize Clients ---
const speechClient = new SpeechClient();
const genAI = new GoogleGenerativeAI(KEY!);
const embeddings = new GoogleGenerativeAIEmbeddings({
  apiKey: KEY,
  model: "embedding-001",
});
const visionModel = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });


// --- Main Processing Function ---
export async function processVideo(videoId: string, filePath: string): Promise<void> {
  const allDocuments: Document[] = [];
  const tempDir = path.join(__dirname, '..', 'uploads', 'temp', videoId);
  fs.mkdirSync(tempDir, { recursive: true });

  try {
    console.log(`[PROCESS] 🔄 Starting video processing for: ${videoId}`);

    // --- STREAM 1: AUDIO TRANSCRIPTION ---
    try {
      console.log(`[PROCESS] 🔊 Extracting and transcribing audio...`);
      const audioFilePath = await extractAudio(filePath, tempDir);
      const transcript = await transcribeAudio(audioFilePath);
      
      if (transcript) {
        console.log(`[PROCESS] ✅ Transcription complete. Length: ${transcript.length}`);
        await storage.updateVideo(videoId, { transcript });
        const splitter = new RecursiveCharacterTextSplitter({ chunkSize: 1000, chunkOverlap: 100 });
        const audioDocs = await splitter.createDocuments([transcript], [{ videoId, source: 'audio' }]);
        allDocuments.push(...audioDocs);
      } else {
        console.log(`[PROCESS] ⚠️ No transcript generated (video may have no audio).`);
      }
    } catch (audioError) {
      console.warn(`[PROCESS] ⚠️ Audio processing failed, continuing with visual processing. Error:`, audioError);
    }
    
    // --- STREAM 2: VISUAL DESCRIPTION ---
    try {
      console.log(`[PROCESS] 🖼️ Extracting and describing video frames...`);
      const framePaths = await extractFrames(filePath, tempDir);
      const visualDescriptions = await describeFrames(framePaths, videoId);
      allDocuments.push(...visualDescriptions);
      console.log(`[PROCESS] ✅ Visual description complete. ${visualDescriptions.length} frames described.`);
    } catch (visualError) {
      console.warn(`[PROCESS] ⚠️ Visual processing failed. Error:`, visualError);
    }

    if (allDocuments.length === 0) {
      throw new Error("Both audio and visual processing failed. No data to index.");
    }
    
    // --- COMBINE AND STORE EMBEDDINGS ---
    console.log(`[PROCESS] 🌲 Storing ${allDocuments.length} total chunks in Pinecone...`);
    await PineconeStore.fromDocuments(allDocuments, embeddings, {
        pineconeIndex,
        maxConcurrency: 5,
    });
    console.log(`[PROCESS] ✅ Chunks stored in Pinecone.`);

    // --- FINALIZE ---
    await storage.updateVideo(videoId, {
      status: "completed",
      processedAt: new Date(),
    });

    console.log(`[PROCESS] 🎉 Video ${videoId} processing completed successfully`);

  } catch (error) {
    console.error(`[PROCESS] ❌ Error processing video ${videoId}:`, error);
    await storage.updateVideo(videoId, { status: "failed", processedAt: new Date() });
  } finally {
    // Clean up temporary frame directory
    fs.rm(tempDir, { recursive: true, force: true }, () => {});
  }
}

// --- Helper Functions ---

function extractAudio(videoPath: string, tempDir: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const audioPath = path.join(tempDir, 'audio.wav');
    ffmpeg(videoPath)
      .outputOptions("-acodec", "pcm_s16le", "-ar", "16000", "-ac", "1")
      .save(audioPath)
      .on("end", () => resolve(audioPath))
      .on("error", (err) => reject(new Error(`FFmpeg audio error: ${err.message}`)));
  });
}

async function transcribeAudio(audioPath: string): Promise<string> {
    if (!fs.existsSync(audioPath)) return "";
    const audioBytes = fs.readFileSync(audioPath).toString("base64");
    // Clean up immediately after reading
    fs.unlinkSync(audioPath); 
    
    const audio = { content: audioBytes };
    const config = {
      encoding: "LINEAR16" as const,
      sampleRateHertz: 16000,
      languageCode: "en-US",
    };
    const request = { audio, config };

    const [response] = await speechClient.recognize(request);
    return response.results?.map((result) => result.alternatives?.[0].transcript).join("\n") || "";
}

function extractFrames(videoPath: string, tempDir: string): Promise<string[]> {
  return new Promise((resolve, reject) => {
    const outputPattern = path.join(tempDir, 'frame-%03d.png');
    ffmpeg(videoPath)
      .outputOptions('-vf', 'fps=1/5') // Extract one frame every 5 seconds
      .save(outputPattern)
      .on('end', () => {
        const framePaths = fs.readdirSync(tempDir).filter(f => f.startsWith('frame-')).map(f => path.join(tempDir, f));
        resolve(framePaths);
      })
      .on('error', (err) => reject(new Error(`FFmpeg frame extraction error: ${err.message}`)));
  });
}

async function describeFrames(framePaths: string[], videoId: string): Promise<Document[]> {
  const describedDocuments: Document[] = [];
  const prompt = "Describe this image in detail. What objects are present and what is happening? Be concise.";

  for (let i = 0; i < framePaths.length; i++) {
    const imgPath = framePaths[i];
    try {
      const imageBytes = fs.readFileSync(imgPath).toString("base64");
      const imagePart = { inlineData: { data: imageBytes, mimeType: "image/png" } };
      
      const result = await visionModel.generateContent([prompt, imagePart]);
      const description = result.response.text();
      const timestamp = i * 5; // Corresponds to 1 frame every 5 seconds

      if (description) {
        describedDocuments.push(new Document({
          pageContent: `At around ${timestamp} seconds, the video shows: ${description}`,
          metadata: { videoId, source: 'visual', timestamp }
        }));
      }
    } catch (e) {
      console.warn(`Could not describe frame ${imgPath}. Skipping.`, e);
    }
  }
  return describedDocuments;
}

// Keep original metadata function for the upload route
export async function getVideoMetadata(filePath: string) {
    const stats = fs.statSync(filePath);
    return {
      size: `${(stats.size / (1024 * 1024)).toFixed(2)} MB`,
      duration: "00:00", // You can enhance this with ffprobe
    };
}