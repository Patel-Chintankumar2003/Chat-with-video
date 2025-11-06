import { VideoUpload } from "@/components/video/VideoUpload";
import { VideoList } from "@/components/video/VideoList";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Video } from "lucide-react";

export function VideoSidebar() {
  const { data: videos = [] } = useQuery({
    queryKey: ["/api/videos"],
    queryFn: api.getVideos,
  });

  const totalSize = videos.reduce((acc, video) => {
    // Simple size calculation - in real app you'd parse the size string
    return acc + 100; // Mock 100MB per video
  }, 0);

  const maxSize = 5000; // 5GB limit
  const usagePercentage = (totalSize / maxSize) * 100;

  return (
    <div className="w-96 bg-gray-50 border-l border-gray-200 flex flex-col">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-6 py-4">
        <h2 className="text-lg font-semibold text-gray-900 flex items-center">
          <Video className="text-blue-600 mr-2" size={20} />
          Video Library
        </h2>
        <p className="text-sm text-gray-600 mt-1">Manage and upload videos for AI analysis</p>
      </div>

      {/* Upload Section */}
      <div className="p-6 border-b border-gray-200 bg-white">
        <VideoUpload />
      </div>

      {/* Video List */}
      <div className="flex-1 overflow-y-auto">
        <VideoList videos={videos} />
      </div>

      {/* Footer */}
      <div className="border-t border-gray-200 bg-white px-6 py-4">
        <div className="flex items-center justify-between text-xs text-gray-500">
          <span>Storage used</span>
          <span>{(totalSize / 1000).toFixed(1)} GB / {maxSize / 1000} GB</span>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-1.5 mt-2">
          <div 
            className="bg-blue-600 h-1.5 rounded-full transition-all duration-300" 
            style={{ width: `${Math.min(usagePercentage, 100)}%` }}
          />
        </div>
      </div>
    </div>
  );
}
