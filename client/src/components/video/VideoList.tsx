import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { api } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import type { Video } from "@shared/schema";
import { Play, Eye, Trash2, AlertTriangle, Clock, CheckCircle, XCircle } from "lucide-react";


interface VideoListProps {
  videos: Video[];
}

export function VideoList({ videos }: VideoListProps) {
  const [deleteVideo, setDeleteVideo] = useState<Video | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const deleteMutation = useMutation({
    mutationFn: api.deleteVideo,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/videos"] });
      setDeleteVideo(null);
      toast({
        title: "Success",
        description: "Video deleted successfully",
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

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "completed":
        return <CheckCircle className="text-green-600" size={8} />;
      case "processing":
        return <Clock className="text-yellow-600 animate-pulse" size={8} />;
      case "failed":
        return <XCircle className="text-red-600" size={8} />;
      default:
        return <Clock className="text-gray-400" size={8} />;
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case "completed":
        return "Processed";
      case "processing":
        return "Processing...";
      case "failed":
        return "Failed";
      default:
        return "Pending";
    }
  };

  const getGradientClass = (index: number) => {
    const gradients = [
      "from-blue-500 to-blue-600",
      "from-purple-500 to-purple-600",
      "from-orange-500 to-orange-600",
      "from-green-500 to-green-600",
      "from-pink-500 to-pink-600",
      "from-indigo-500 to-indigo-600",
    ];
    return gradients[index % gradients.length];
  };

  if (videos.length === 0) {
    return (
      <div className="p-6">
        <div className="text-center py-8">
          <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <Play className="text-gray-400" size={24} />
          </div>
          <h3 className="text-sm font-medium text-gray-900 mb-2">No videos uploaded</h3>
          <p className="text-xs text-gray-500">Upload your first video to start chatting with AI</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium text-gray-700">Uploaded Videos</h3>
        <span className="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded-full">
          {videos.length}
        </span>
      </div>

      {videos.map((video, index) => (
        <div
          key={video.id}
          className="bg-white rounded-xl border border-gray-200 p-4 hover:shadow-md transition-shadow duration-200"
        >
          <div className="flex items-start space-x-3">
            <div className={`w-10 h-10 bg-gradient-to-br ${getGradientClass(index)} rounded-lg flex items-center justify-center flex-shrink-0`}>
              <Play className="text-white" size={16} />
            </div>
            <div className="flex-1 min-w-0">
              <h4 className="text-sm font-medium text-gray-900 truncate" title={video.title}>
                {video.title}
              </h4>
              <div className="flex items-center space-x-2 mt-1 text-xs text-gray-500">
                <span>{video.duration || "00:00"}</span>
                <span>•</span>
                <span>
                  {video.uploadedAt 
                    ? new Date(video.uploadedAt).toLocaleDateString()
                    : "Unknown date"
                  }
                </span>
              </div>
              <div className="flex items-center space-x-1 mt-2">
                {getStatusIcon(video.status)}
                <span className="text-xs" style={{
                  color: video.status === "completed" ? "#059669" : 
                         video.status === "processing" ? "#D97706" :
                         video.status === "failed" ? "#DC2626" : "#6B7280"
                }}>
                  {getStatusText(video.status)}
                </span>
              </div>
            </div>
            <div className="flex flex-col space-y-1">
              <Button
  variant="ghost"
  size="sm"
  className="p-1.5 text-gray-400 hover:text-blue-600 transition-colors rounded-md"
  disabled={video.status !== "completed"}
  data-testid={`button-preview-${video.id}`}
  title="Preview video"
  onClick={() => {
    // FIXED: Use the actual filename instead of ID
    window.open(`http://localhost:3000/uploads/${video.filename}`, '_blank');
  }}
>
  <Eye size={12} />
</Button>
              <Button
                variant="ghost"
                size="sm"
                className="p-1.5 text-gray-400 hover:text-red-600 transition-colors rounded-md"
                onClick={() => setDeleteVideo(video)}
                data-testid={`button-delete-${video.id}`}
                title="Delete video"
              >
                <Trash2 size={12} />
              </Button>
            </div>
          </div>
        </div>
      ))}

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deleteVideo} onOpenChange={() => setDeleteVideo(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center space-x-2">
              <AlertTriangle className="text-red-600" size={20} />
              <span>Delete Video</span>
            </AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{deleteVideo?.title}"? This action cannot be undone and will remove the video and all associated chat history.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteVideo && deleteMutation.mutate(deleteVideo.id)}
              className="bg-red-600 hover:bg-red-700"
              data-testid="button-confirm-delete"
            >
              Delete Video
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
