import { Embeddings, type EmbeddingsParams } from "@langchain/core/embeddings";

export interface GoogleCustomEmbeddingsParams extends EmbeddingsParams {
  apiKey: string;
  modelName?: string;
  dimensionality?: number;
}

export class GoogleCustomEmbeddings extends Embeddings {
  apiKey: string;
  modelName: string;
  dimensionality: number;

  constructor(params: GoogleCustomEmbeddingsParams) {
    super(params);
    this.apiKey = params.apiKey;
    this.modelName = params.modelName || "gemini-embedding-001";
    this.dimensionality = params.dimensionality || 768;
  }

  async embedDocuments(texts: string[]): Promise<number[][]> {
    const embeddings: number[][] = [];
    // Process in batches to avoid 429
    for (let i = 0; i < texts.length; i++) {
      const text = texts[i];
      if (!text || text.trim() === "") {
        embeddings.push(new Array(this.dimensionality).fill(0));
        continue;
      }
      
      const embedding = await this.embedQuery(text);
      embeddings.push(embedding);
    }
    return embeddings;
  }

  async embedQuery(text: string): Promise<number[]> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${this.modelName}:embedContent?key=${this.apiKey}`;
    
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        content: { parts: [{ text }] },
        output_dimensionality: this.dimensionality
      })
    });
    
    const data = await response.json();
    if (data.embedding) {
      return data.embedding.values;
    } else {
      console.error("Embedding API Error:", JSON.stringify(data));
      throw new Error(`Failed to get embedding: ${data.error?.message || "Unknown error"}`);
    }
  }
}
