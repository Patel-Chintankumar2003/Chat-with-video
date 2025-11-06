import { ChatInterface } from "@/components/chat/ChatInterface";
import { VideoSidebar } from "@/components/video/VideoSidebar";

export default function Home() {
  return (
    <div className="flex h-screen overflow-hidden bg-gray-50">
      <ChatInterface />
      <VideoSidebar />
    </div>
  );
}
