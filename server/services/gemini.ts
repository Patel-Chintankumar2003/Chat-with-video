// src/server/services/gemini.ts
import { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold } from "@google/generative-ai";
import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";
import { PineconeStore } from "@langchain/pinecone";
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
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

const embeddings = new GoogleGenerativeAIEmbeddings({
  apiKey,
  model: "embedding-001",
});

const model = new ChatGoogleGenerativeAI({
  apiKey,
  // FIXED: Corrected the model name to the stable version
  model: "gemini-1.5-flash", 
  maxOutputTokens: 2048,
  safetySettings: [
    { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_LOW_AND_ABOVE },
  ],
});

export async function generateChatResponse(userMessage: string, chatHistory: ChatMessage[]): Promise<string> {
  try {
    console.log("🧠 RAG Pipeline Started. User message:", userMessage);

    const history = chatHistory.map(msg => `${msg.role}: ${msg.content}`).join('\n');
    let standaloneQuestion = userMessage;

    if (history.length > 0) {
      console.log("🤔 Rephrasing question with history...");
      
      // FIXED: A much more robust and directive prompt
      const standaloneQuestionTemplate = `You are a query rephrasing expert. Your task is to rephrase a follow-up question into a standalone question, using the conversation history for context.
ONLY output the rephrased question, and nothing else. Do not add any conversational text, explanations, or prefixes.

History: {history}
Follow-up question: {question}
Rephrased Standalone Question:`;

      const standaloneQuestionPrompt = PromptTemplate.fromTemplate(standaloneQuestionTemplate);
      const chain = standaloneQuestionPrompt.pipe(model).pipe(new StringOutputParser());
      standaloneQuestion = await chain.invoke({ question: userMessage, history: history });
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
{context}

QUESTION:
{question}

ANSWER:`;

    const answerPrompt = PromptTemplate.fromTemplate(answerTemplate);
    const answerChain = answerPrompt.pipe(model).pipe(new StringOutputParser());
    const answer = await answerChain.invoke({ question: standaloneQuestion, context: context });

    console.log("✅ Generated Answer:", answer);
    return answer;

  } catch (error) {
    console.error("Error in RAG pipeline:", error);
    return "I'm sorry, but I encountered an error while trying to answer your question. Please try again.";
  }
}