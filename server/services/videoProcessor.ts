// src/server/services/videoProcessor.ts
import * as fs from "fs";
import * as path from "path";
import { fileURLToPath } from "url";
import ffmpeg from "fluent-ffmpeg";
import ffmpegPath from "ffmpeg-static";
import { SpeechClient } from "@google-cloud/speech";
import { GoogleCustomEmbeddings } from "./embeddings";
import { RecursiveCharacterTextSplitter } from "langchain/text_splitter";
import { PineconeStore } from "@langchain/pinecone";
import { GoogleGenAI } from "@google/genai";
import { Document } from "langchain/document";

import { storage } from "../storage";
import { pineconeIndex } from "../pinecone";

// Set ffmpeg path
if (ffmpegPath) {
  ffmpeg.setFfmpegPath(ffmpegPath);
  console.log(`[PROCESS] 🎥 FFmpeg path set to: ${ffmpegPath}`);
} else {
  console.warn("[PROCESS] ⚠️ ffmpeg-static could not find an ffmpeg binary.");
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const KEY = process.env.GOOGLE_API_KEY;

// --- Initialize Clients (Lazy) ---
let _speechClient: SpeechClient | null = null;
let _genAI: GoogleGenAI | null = null;
let _embeddings: GoogleCustomEmbeddings | null = null;

function getClients() {
  const KEY = process.env.GOOGLE_API_KEY;
  if (!KEY) throw new Error("GOOGLE_API_KEY is missing in environment");

  if (!_genAI) {
    console.log(`[PROCESS] 🔑 Initializing AI clients...`);
    _speechClient = new SpeechClient();
    _genAI = new GoogleGenAI({ apiKey: KEY });
    _embeddings = new GoogleCustomEmbeddings({
      apiKey: KEY,
      dimensionality: 768,
    });
  }
  return { speechClient: _speechClient!, genAI: _genAI!, embeddings: _embeddings! };
}


// --- Main Processing Function ---
export async function processVideo(videoId: string, filePath: string): Promise<void> {
  const allDocuments: Document[] = [];
  // Use absolute path relative to this file
  const tempDir = path.resolve(__dirname, '..', '..', 'uploads', 'temp', videoId);
  fs.mkdirSync(tempDir, { recursive: true });

  try {
    console.log(`[PROCESS] 🔄 Starting video processing for: ${videoId}`);

    // --- STREAM 1: AUDIO TRANSCRIPTION ---
    const { speechClient, embeddings } = getClients();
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

    const { embeddings: finalEmbeddings } = getClients();
    console.log(`[PROCESS] 📄 Chunks to index: Audio=${allDocuments.filter(d => d.metadata.source === 'audio').length}, Visual=${allDocuments.filter(d => d.metadata.source === 'visual').length}`);
    
    if (allDocuments.length === 0) {
      throw new Error("Both audio and visual processing failed. No data to index.");
    }
    
    // --- COMBINE AND STORE EMBEDDINGS ---
    console.log(`[PROCESS] 🌲 Storing ${allDocuments.length} total chunks in Pinecone...`);
    await PineconeStore.fromDocuments(allDocuments, finalEmbeddings, {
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
    const { speechClient } = getClients();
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
    return response.results?.map((result: any) => result.alternatives?.[0].transcript).join("\n") || "";
}

function extractFrames(videoPath: string, tempDir: string): Promise<string[]> {
  return new Promise((resolve, reject) => {
    const outputPattern = path.join(tempDir, 'frame-%03d.png');
    ffmpeg(videoPath)
      .outputOptions('-vf', 'fps=1/5') // Extract one frame every 5 seconds
      .save(outputPattern)
      .on('end', () => {
        const frames = fs.readdirSync(tempDir).filter(f => f.startsWith('frame-'));
        console.log(`[PROCESS] 🖼️ Frames extracted: ${frames.length}`);
        const framePaths = frames.map(f => path.join(tempDir, f));
        resolve(framePaths);
      })
      .on('error', (err) => {
        console.error(`[PROCESS] ❌ FFmpeg frame extraction error:`, err);
        reject(new Error(`FFmpeg frame extraction error: ${err.message}`));
      });
  });
}

async function describeFrames(framePaths: string[], videoId: string): Promise<Document[]> {
  const { genAI } = getClients();
  const describedDocuments: Document[] = [];
  const prompt = "Describe this image in detail. What objects are present and what is happening? Be concise.";

  for (let i = 0; i < framePaths.length; i++) {
    const imgPath = framePaths[i];
    try {
      const imageBytes = fs.readFileSync(imgPath).toString("base64");
      
      const result = await genAI.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: [
          {
            role: "user",
            parts: [
              { inlineData: { data: imageBytes, mimeType: "image/png" } },
              { text: prompt }
            ]
          }
        ]
      });
      const description = result.text || "";
      const timestamp = i * 5; // Corresponds to 1 frame every 5 seconds

      if (description) {
        console.log(`[PROCESS] ✨ Frame ${i+1}/${framePaths.length} described successfully.`);
        describedDocuments.push(new Document({
          pageContent: `At around ${timestamp} seconds, the video shows: ${description}`,
          metadata: { videoId, source: 'visual', timestamp }
        }));
      }
    } catch (e: any) {
      console.warn(`[PROCESS] ⚠️ Could not describe frame ${i+1}/${framePaths.length} (${imgPath}). Error:`, e.message || e);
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