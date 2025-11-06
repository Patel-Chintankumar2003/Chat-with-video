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
  - Real-time video processing with FFmpeg
  - Google Speech-to-Text for accurate transcription
  - Gemini AI for visual understanding
  - Vector embeddings with Pinecone for efficient retrieval

## 🚀 Getting Started

### Prerequisites

- Node.js (v16 or higher)
- MongoDB
- FFmpeg installed on your system
- Google Cloud API credentials
- Pinecone API key

### Environment Setup

Create a `.env` file in the root directory:

```env
GOOGLE_API_KEY=your_google_api_key
MONGODB_URI=your_mongodb_uri
PINECONE_API_KEY=your_pinecone_key
PINECONE_ENVIRONMENT=your_pinecone_environment
```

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

3. Start the development servers:
```bash
# Start client
cd client
npm run dev

# Start server
cd server
npm run dev
```

## 🏗️ Architecture

- **Frontend**: React + Vite + TypeScript
- **Backend**: Node.js + Express + TypeScript
- **Database**: MongoDB
- **Vector Store**: Pinecone
- **AI Services**: 
  - Google Speech-to-Text
  - Google Gemini AI
  - LangChain

## 📄 API Documentation

### Video Processing Endpoints

- `POST /api/videos/upload`: Upload a new video
- `GET /api/videos/:id`: Get video details
- `GET /api/videos`: List all processed videos

### Chat Endpoints

- `POST /api/chat`: Send a message and get AI response
- `GET /api/chat/history`: Get chat history

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## 📝 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🙏 Acknowledgments

- Google Cloud Platform for AI services
- Pinecone for vector search capabilities
- FFmpeg for video processing
- All contributors and supporters of this project
