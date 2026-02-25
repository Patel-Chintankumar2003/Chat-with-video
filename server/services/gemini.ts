import { GoogleGenAI } from "@google/genai";
import { GoogleCustomEmbeddings } from "./embeddings";
import { PineconeStore } from "@langchain/pinecone";
import { PromptTemplate } from "@langchain/core/prompts";
import { StringOutputParser } from "@langchain/core/output_parsers";
import { RunnableSequence } from "@langchain/core/runnables";

import type { ChatMessage } from "@shared/schema";
import { pineconeIndex } from "../pinecone";
import { storage } from "../storage";

// CRITICAL: Ensure your API key is loaded from .env and not hardcoded
const apiKey = process.env.GOOGLE_API_KEY;
if (!apiKey) {
  throw new Error("Missing GOOGLE_API_KEY environment variable");
}

const embeddings = new GoogleCustomEmbeddings({
  apiKey,
  dimensionality: 768,
});

const genAI = new GoogleGenAI({ apiKey: apiKey! });

// Helper to use genAI with LangChain parser logic if needed, 
// for now we'll call it directly or through a small wrapper since LangChain 
// might not have a native @google/genai (new SDK) wrapper yet.
async function callGemini(prompt: string): Promise<string> {
  const result = await genAI.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt
  });
  return result.text || "";
}

export async function generateChatResponse(userMessage: string, chatHistory: ChatMessage[]): Promise<string> {
  try {
    console.log("🧠 RAG Pipeline Started. User message:", userMessage);

    const history = chatHistory.map(msg => `${msg.role}: ${msg.content}`).join('\n');
    let standaloneQuestion = userMessage;

    if (history.length > 0) {
      console.log("🤔 Rephrasing question with history...");
      
      const standaloneQuestionTemplate = `You are a query rephrasing expert. Your task is to rephrase a follow-up question into a standalone question, using the conversation history for context.
ONLY output the rephrased question, and nothing else. Do not add any conversational text, explanations, or prefixes.

History: ${history}
Follow-up question: ${userMessage}
Rephrased Standalone Question:`;

      standaloneQuestion = await callGemini(standaloneQuestionTemplate);
    }

    console.log("❓ Standalone Question:", standaloneQuestion);

    const allVideos = await storage.getAllVideos();
    const latestVideo = allVideos.find(v => v.status === 'completed');

    if (!latestVideo) {
      return "I'm sorry, there are no successfully processed videos available to answer questions about.";
    }

    console.log(`🎯 Targeting search to the latest video: ${latestVideo.title} (ID: ${latestVideo.id})`);

    const vectorStore = await PineconeStore.fromExistingIndex(embeddings, { pineconeIndex });
    
    const retriever = vectorStore.asRetriever({
      k: 6,
      filter: { videoId: latestVideo.id },
    });

    const relevantDocs = await retriever.getRelevantDocuments(standaloneQuestion);
    const context = relevantDocs.map(doc => doc.pageContent).join('\n\n');

    if (context.length === 0) {
      console.log(`⚠️ No relevant context found in Pinecone for video ${latestVideo.id}.`);
      return "I'm sorry, I couldn't find any information in that video relevant to your question.";
    }

    console.log("📄 Retrieved Context Length:", context.length);

    const answerTemplate = `You are an expert AI assistant. Your task is to answer the user's question about a video using the provided context below.
The context contains a mix of transcribed audio and descriptions of visual frames from the video.

Carefully read all the pieces of context and synthesize them into a single, coherent, and helpful answer.
Summarize the key events, objects, and topics found in the context.
Do not just list the descriptions. Create a fluent, paragraph-style summary.

If the context is truly insufficient to answer the question, and only in that case, reply with: "I'm sorry, I don't have enough information from the video to answer that question."

CONTEXT:
${context}

QUESTION:
${standaloneQuestion}

ANSWER:`;

    const answer = await callGemini(answerTemplate);

    console.log("✅ Generated Answer:", answer);
    return answer;

  } catch (error) {
    console.error("Error in RAG pipeline:", error);
    return "I'm sorry, but I encountered an error while trying to answer your question. Please try again.";
  }
}