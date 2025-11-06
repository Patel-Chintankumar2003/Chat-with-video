import { useState, useRef } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { api } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { CloudUpload } from "lucide-react";

export function VideoUpload() {
  const [uploadProgress, setUploadProgress] = useState<{
    fileName: string;
    percentage: number;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const uploadMutation = useMutation({
    mutationFn: api.uploadVideo,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/videos"] });
      setUploadProgress(null);
      toast({
        title: "Success",
        description: "Video uploaded and processing started",
      });
    },
    onError: (error) => {
      setUploadProgress(null);
      toast({
        title: "Upload failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleFileSelect = (file: File) => {
    if (!file) return;

    // Validate file type
    const allowedTypes = /\.(mp4|avi|mov|wmv|flv|webm)$/i;
    if (!allowedTypes.test(file.name)) {
      toast({
        title: "Invalid file type",
        description: "Please select a video file (MP4, AVI, MOV, WMV, FLV, WEBM)",
        variant: "destructive",
      });
      return;
    }

    // Validate file size (100MB)
    if (file.size > 100 * 1024 * 1024) {
      toast({
        title: "File too large",
        description: "Please select a video file smaller than 100MB",
        variant: "destructive",
      });
      return;
    }

    // Start upload
    setUploadProgress({ fileName: file.name, percentage: 0 });
    
    // Simulate upload progress
    const progressInterval = setInterval(() => {
      setUploadProgress(prev => {
        if (!prev) return null;
        const newPercentage = Math.min(prev.percentage + 10, 90);
        if (newPercentage >= 90) {
          clearInterval(progressInterval);
        }
        return { ...prev, percentage: newPercentage };
      });
    }, 200);

    uploadMutation.mutate(file);
  };

  const handleClick = () => {
    fileInputRef.current?.click();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      handleFileSelect(files[0]);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  return (
    <div>
      <div
        className="border-2 border-dashed border-gray-300 rounded-xl p-6 text-center hover:border-blue-600 transition-colors duration-200 cursor-pointer group"
        onClick={handleClick}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        data-testid="video-upload-area"
      >
        <div className="space-y-3">
          <div className="w-12 h-12 bg-blue-600/10 rounded-full flex items-center justify-center mx-auto group-hover:bg-blue-600/20 transition-colors">
            <CloudUpload className="text-blue-600" size={24} />
          </div>
          <div>
            <p className="text-sm font-medium text-gray-900">Click to upload or drag and drop</p>
            <p className="text-xs text-gray-500 mt-1">MP4, MOV, AVI up to 100MB</p>
          </div>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          accept="video/*"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFileSelect(file);
          }}
          data-testid="video-file-input"
        />
      </div>

      {/* Upload Progress */}
      {uploadProgress && (
        <div className="mt-4">
          <div className="flex items-center justify-between text-sm text-gray-600 mb-2">
            <span className="truncate" title={uploadProgress.fileName}>
              {uploadProgress.fileName}
            </span>
            <span>{uploadProgress.percentage}%</span>
          </div>
          <Progress value={uploadProgress.percentage} className="h-2" />
        </div>
      )}
    </div>
  );
}
