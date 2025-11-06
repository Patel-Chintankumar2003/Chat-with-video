import { apiRequest } from "./queryClient";
import type { Video, ChatMessage, InsertChatMessage } from "@shared/schema";

export interface ChatResponse {
  userMessage: ChatMessage;
  assistantMessage: ChatMessage;
  relevantVideos: Array<{ id: string; title: string }>;
}

export const api = {
  // Video operations
  getVideos: async (): Promise<Video[]> => {
    const response = await apiRequest("GET", "/api/videos");
    return response.json();
  },

  uploadVideo: async (file: File): Promise<Video> => {
    const formData = new FormData();
    formData.append("video", file);
    
    // FIXED: Changed from "/api/videos" to "/api/videos/upload"
    const response = await fetch("/api/videos/upload", {
      method: "POST",
      body: formData,
      credentials: "include",
    });
    
    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Upload failed: ${error}`);
    }
    
    return response.json();
  },

  deleteVideo: async (id: string): Promise<void> => {
    await apiRequest("DELETE", `/api/videos/${id}`);
  },

  // Chat operations
  getChatMessages: async (): Promise<ChatMessage[]> => {
    const response = await apiRequest("GET", "/api/chat/messages");
    return response.json();
  },

  sendChatMessage: async (content: string): Promise<ChatResponse> => {
    const response = await apiRequest("POST", "/api/chat/messages", { content });
    return response.json();
  },

  clearChatHistory: async (): Promise<void> => {
    await apiRequest("DELETE", "/api/chat/messages");
  },
};
