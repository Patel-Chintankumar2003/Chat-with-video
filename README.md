# Chat with Video 🎥 💬

A full-stack application that enables intelligent conversations with video content using AI-powered analysis and natural language processing.

## 🌟 Features

- **Video Upload & Processing**
  - Support for multiple video formats
  - Automatic frame extraction and analysis
  - Speech-to-text transcription
  - Visual content analysis using Google's Gemini AI

- **Intelligent Chat Interface**
  - Context-aware conversations about video content
  - Real-time responses based on video analysis
  - Multi-modal understanding (audio + visual)

- **Advanced Technology Stack**
  - Real-time video processing with FFmpeg (with automatic static ffmpeg bundling)
  - Google Speech-to-Text for accurate transcription
  - Gemini 3 Flash (gemini-3-flash-preview) for visual understanding
  - Custom Google Embeddings (768-dimension vectors) with Pinecone for efficient vector retrieval

## 🚀 Getting Started

### Prerequisites

- Node.js (v16 or higher)
- MongoDB (local or cloud instance)
- Google Cloud API credentials (for Gemini and Speech-to-Text)
- Pinecone API key (vector database)
- FFmpeg (optional - automatically bundled via ffmpeg-static)

### Environment Setup

Create a `.env` file in the root directory with your API credentials:

```env
# Google Cloud API
GOOGLE_API_KEY=your_google_api_key

# MongoDB
MONGODB_URI=your_mongodb_connection_uri

# Pinecone Vector Database
PINECONE_API_KEY=your_pinecone_api_key
PINECONE_INDEX_NAME=your_pinecone_index_name

# Optional: Server port (defaults to 3000)
PORT=3000
```

**Note**: Environment variables are automatically loaded using `import "dotenv/config"` at server startup.

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd chat-with-video
```

2. Install dependencies:
```bash
npm install
```

3. Create `.env` file with your API keys (see Environment Setup section above)

4. Start the development servers:
```bash
# Start both frontend and backend concurrently
npm run dev

# Or run them separately:
# Terminal 1: Frontend (Vite)
npm run frontend

# Terminal 2: Backend (Express)
npm run backend
```

**Note**: The application uses a unified `uploads/` directory at the root level for storing processed videos and temporary processing files.

## 🏗️ Architecture

- **Frontend**: React + Vite + TypeScript
- **Backend**: Node.js + Express + TypeScript
- **Database**: MongoDB (document storage)
- **Vector Store**: Pinecone (768-dimensional embeddings)
- **AI Services**:
  - Google Gemini 3 Flash API (via @google/genai SDK)
  - Custom Google Embeddings Service (768-dimension vectors)
  - Google Cloud Speech-to-Text API
- **Video Processing**: FFmpeg (with automatic static binary bundling)
- **Middleware**: LangChain (text splitting, document management)

## 📄 API Documentation

### Video Processing Pipeline

When you upload a video, the application performs:

1. **Audio Extraction & Transcription**
   - Extracts audio from video using FFmpeg
   - Transcribes audio to text using Google Speech-to-Text
   
2. **Visual Analysis**
   - Extracts frames (1 frame every 5 seconds) using FFmpeg
   - Analyzes each frame using Gemini 3 Flash Vision API
   - Generates detailed descriptions of visual content

3. **Vector Embedding & Storage**
   - Splits text into chunks using recursive character splitting
   - Generates 768-dimensional embeddings using custom Google Embeddings Service
   - Stores embeddings in Pinecone with metadata for retrieval

4. **Chat & Retrieval**
   - Uses RAG (Retrieval-Augmented Generation) pipeline
   - Retrieves relevant video context from Pinecone
   - Generates answers using Gemini API based on video content

### Video Processing Endpoints

- `POST /api/videos/upload`: Upload a new video for processing
- `GET /api/videos/:id`: Get video details and processing status
- `GET /api/videos`: List all processed videos

### Chat Endpoints

- `POST /api/chat`: Send a message and get AI response based on video content
- `GET /api/chat/history`: Get chat history for a video session

## ✨ Recent Updates (v0.2.0)

- **Upgraded to @google/genai SDK** - Now using the latest Google AI SDK for more reliable and feature-rich API access
- **Custom Embeddings Service** - Implemented custom Google Embeddings with 768-dimension vectors for better semantic search
- **Improved FFmpeg Integration** - Automatic static FFmpeg bundling via ffmpeg-static package
- **Lazy-loaded AI Clients** - Optimized initialization of AI services for better resource management
- **Unified Upload Directory** - Centralized uploads directory at root level for better file organization
- **Enhanced Environment Setup** - Simplified environment variable loading with ES module dotenv import

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## � Technical Details

### AI Services Configuration

- **Gemini Model**: gemini-3-flash-preview (optimized for speed and cost)
- **Embedding Model**: gemini-embedding-001 with 768-dimensional output
- **Speech Recognition**: Google Cloud Speech-to-Text (automatic speech recognition)

### Key Technologies
- **LangChain**: For text processing, document management, and RAG pipeline orchestration
- **Pinecone**: Vector database for semantic search and retrieval
- **FFmpeg**: Video/audio processing (automatically bundled)
- **MongoDB**: Metadata and chat history storage
- **Express**: RESTful API server
- **React + Vite**: Modern fast frontend development

### Performance Optimizations
- Lazy initialization of AI clients to reduce startup time
- Batch processing of embeddings with concurrency control (max 5 concurrent)
- Recursive character text splitting for optimal chunk sizes
- Frame extraction at 1-frame-per-5-seconds for efficient visual analysis

## 📞 Support & Troubleshooting

### Common Issues

**FFmpeg not found**: The package automatically bundles FFmpeg via ffmpeg-static. If issues persist, ensure Node.js is properly installed.

**API Rate Limits**: The application implements smart batching for embeddings to avoid hitting API rate limits.

**MongoDB Connection**: Ensure your MONGODB_URI is correctly formatted: `mongodb+srv://user:password@host/database` or `mongodb://localhost:27017/database`

## 🙏 Acknowledgments

- Google Cloud Platform for AI services (Gemini, Speech-to-Text, Embeddings)
- Pinecone for vector search capabilities
- FFmpeg for video/audio processing

## 📝 License

This project is licensed under the MIT License - see the LICENSE file for details.
