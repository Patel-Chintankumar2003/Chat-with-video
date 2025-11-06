import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import type { ChatMessage } from "@shared/schema";
import { Video, Send, Paperclip, RotateCcw, Copy, Loader2 } from "lucide-react";

export function ChatInterface() {
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: messages = [], isLoading } = useQuery({
    queryKey: ["/api/chat/messages"],
    queryFn: api.getChatMessages,
  });

  const { data: videos = [] } = useQuery({
    queryKey: ["/api/videos"],
    queryFn: api.getVideos,
  });

  const sendMessageMutation = useMutation({
    mutationFn: api.sendChatMessage,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/chat/messages"] });
      setInput("");
      setIsTyping(false);
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
      setIsTyping(false);
    },
  });

  const clearChatMutation = useMutation({
    mutationFn: api.clearChatHistory,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/chat/messages"] });
      toast({
        title: "Success",
        description: "Chat history cleared",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || sendMessageMutation.isPending) return;

    setIsTyping(true);
    sendMessageMutation.mutate(input.trim());
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const copyMessage = async (content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      toast({
        title: "Copied",
        description: "Message copied to clipboard",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to copy message",
        variant: "destructive",
      });
    }
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  useEffect(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = "auto";
      textarea.style.height = Math.min(textarea.scrollHeight, 100) + "px";
    }
  }, [input]);

  const processedVideosCount = videos.filter(v => v.status === "completed").length;

  return (
    <div className="flex-1 flex flex-col bg-white">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-4 shadow-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
              <Video className="text-white" size={16} />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-gray-900">Chat with Video</h1>
              <p className="text-sm text-gray-500">
                {processedVideosCount} video{processedVideosCount !== 1 ? 's' : ''} ready for chat
              </p>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => clearChatMutation.mutate()}
              disabled={clearChatMutation.isPending || messages.length === 0}
              data-testid="button-clear-chat"
              title="Clear chat history"
            >
              <RotateCcw size={16} />
            </Button>
          </div>
        </div>
      </header>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
        {messages.length === 0 && !isLoading && (
          <div className="flex justify-center mb-8">
            <div className="max-w-md text-center">
              <div className="w-16 h-16 bg-blue-600/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <Video className="text-blue-600" size={32} />
              </div>
              <h2 className="text-lg font-semibold text-gray-900 mb-2">Welcome to Chat with Video</h2>
              <p className="text-gray-600 text-sm">
                Upload videos and ask questions about their content. I'll analyze the transcripts and provide intelligent answers.
              </p>
            </div>
          </div>
        )}

        {messages.map((message) => (
          <div
            key={message.id}
            className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div className="max-w-3xl">
              {message.role === "user" ? (
                <div className="bg-blue-600 text-white rounded-2xl rounded-br-md px-4 py-3 shadow-sm">
                  <p className="whitespace-pre-wrap">{message.content}</p>
                </div>
              ) : (
                <div className="flex items-start space-x-3">
                  <div className="w-8 h-8 bg-blue-600/10 rounded-full flex items-center justify-center flex-shrink-0 mt-1">
                    <Video className="text-blue-600" size={16} />
                  </div>
                  <div className="bg-gray-100 rounded-2xl rounded-bl-md px-4 py-3 shadow-sm">
                    <p className="whitespace-pre-wrap">{message.content}</p>
                  </div>
                </div>
              )}
              <div className={`flex items-center mt-1 space-x-2 text-xs text-gray-500 ${
                message.role === "user" ? "justify-end" : "justify-start ml-11"
              }`}>
                <span>{message.timestamp ? new Date(message.timestamp).toLocaleTimeString() : ""}</span>
                {message.role === "assistant" && (
                  <>
                    <button
                      onClick={() => copyMessage(message.content)}
                      className="hover:text-gray-700 transition-colors"
                      data-testid={`button-copy-${message.id}`}
                    >
                      <Copy size={12} />
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        ))}

        {/* Typing Indicator */}
        {(isTyping || sendMessageMutation.isPending) && (
          <div className="flex justify-start">
            <div className="flex items-start space-x-3">
              <div className="w-8 h-8 bg-blue-600/10 rounded-full flex items-center justify-center flex-shrink-0">
                <Video className="text-blue-600" size={16} />
              </div>
              <div className="bg-gray-100 rounded-2xl rounded-bl-md px-4 py-3">
                <div className="flex space-x-1">
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "0.1s" }}></div>
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "0.2s" }}></div>
                </div>
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="border-t border-gray-200 px-6 py-4 bg-white">
        <form onSubmit={handleSubmit} className="flex space-x-4">
          <div className="flex-1 relative">
            <Textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask questions about your uploaded videos..."
              className="w-full px-4 py-3 border border-gray-300 rounded-xl resize-none focus:ring-2 focus:ring-blue-600 focus:border-transparent transition-all duration-200 placeholder-gray-500 min-h-[52px]"
              rows={1}
              maxLength={2000}
              data-testid="input-chat-message"
            />
            <div className="absolute right-2 top-2 flex items-center space-x-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="p-1.5 text-gray-400 hover:text-gray-600 transition-colors rounded-md"
                data-testid="button-attach-file"
                title="Attach file"
              >
                <Paperclip size={16} />
              </Button>
            </div>
          </div>
          <Button
            type="submit"
            disabled={!input.trim() || sendMessageMutation.isPending}
            className="px-6 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 focus:ring-2 focus:ring-blue-600 focus:ring-offset-2 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
            data-testid="button-send-message"
          >
            {sendMessageMutation.isPending ? (
              <Loader2 className="animate-spin" size={16} />
            ) : (
              <>
                <span>Send</span>
                <Send size={16} />
              </>
            )}
          </Button>
        </form>
        <div className="flex justify-between items-center mt-2 text-xs text-gray-500">
          <span>Press Shift + Enter for new line</span>
          <span>{input.length}/2000</span>
        </div>
      </div>
    </div>
  );
}
