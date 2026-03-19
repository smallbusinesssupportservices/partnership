/**
 * Google/Gemini real provider for @agentarmy/providers.
 * Uses real Gemini API for text generation when configured.
 * Falls back to stub for image/video (not yet implemented).
 */

import { GoogleGenerativeAI } from "@google/generative-ai";
import { PredictionServiceClient } from "@google-cloud/aiplatform";
import type { ContentProvider } from "./contentProvider.js";
import type {
  ProviderCapabilities,
  GenerateTextRequest,
  GenerateTextResponse,
  GenerateImageRequest,
  GenerateImageResponse,
  GenerateVideoRequest,
  GenerateVideoResponse,
} from "./types.js";
import { PROVIDER_GOOGLE } from "./types.js";
import { GoogleStubProvider } from "./google-stub.js";

const DEFAULT_TEXT_MODEL = "gemini-2.0-flash";

/**
 * Google/Gemini real provider.
 * - isConfigured() checks for GOOGLE_API_KEY or GEMINI_API_KEY
 * - generateText() uses real API when configured, falls back to stub on error
 * - generateImage() and generateVideo() delegate to stub (not yet implemented)
 */
export class GoogleRealProvider implements ContentProvider {
  readonly providerKey = PROVIDER_GOOGLE;

  get capabilities(): ProviderCapabilities {
    return {
      text: true,
      image: this.predictionClient !== null,
      video: false,
    };
  }

  private client: GoogleGenerativeAI | null = null;
  private stub = new GoogleStubProvider();
  private predictionClient: PredictionServiceClient | null = null;
  private projectId: string | null = null;
  private location: string = "us-central1";

  constructor() {
    // Initialize Vertex AI client if project ID is available
    // PredictionServiceClient uses ADC automatically on Cloud Run
    const projectId = process.env.GOOGLE_CLOUD_PROJECT_ID;
    if (projectId) {
      this.projectId = projectId;
      this.predictionClient = new PredictionServiceClient();
    }
  }

  isConfigured(): boolean {
    return !!(process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY);
  }

  private getClient(): GoogleGenerativeAI {
    if (!this.client) {
      const apiKey = process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY;
      this.client = new GoogleGenerativeAI(apiKey!);
    }
    return this.client;
  }

  async generateText(req: GenerateTextRequest): Promise<GenerateTextResponse> {
    if (!this.isConfigured()) {
      console.warn("[GoogleRealProvider] No API key, falling back to stub");
      return this.stub.generateText(req);
    }

    const modelName = req.model ?? DEFAULT_TEXT_MODEL;

    try {
      const model = this.getClient().getGenerativeModel({ model: modelName });
      const result = await model.generateContent(req.prompt);
      const text = result.response.text();
      const usageMetadata = result.response.usageMetadata;

      return {
        providerKey: PROVIDER_GOOGLE,
        model: modelName,
        text,
        rawPrompt: req.prompt,
        stub: false,
        usage: {
          inputTokens: usageMetadata?.promptTokenCount,
          outputTokens: usageMetadata?.candidatesTokenCount,
        },
      };
    } catch (err) {
      console.error("[GoogleRealProvider] Gemini error, falling back to stub:", err);
      return this.stub.generateText(req);
    }
  }

  async generateImage(req: GenerateImageRequest): Promise<GenerateImageResponse> {
    // Fallback to stub if Vertex AI not configured
    if (!this.predictionClient || !this.projectId) {
      console.warn("[GoogleRealProvider] Vertex AI not configured, falling back to stub");
      return this.stub.generateImage(req);
    }

    const model = "imagen-3.0-generate-001";

    try {
      const endpoint = `projects/${this.projectId}/locations/${this.location}/publishers/google/models/${model}`;

      const instances = [{ prompt: req.prompt }];
      const parameters = { sampleCount: 1, aspectRatio: "1:1" };

      const [response] = await this.predictionClient.predict({
        endpoint,
        instances: instances.map((i) => ({ structValue: { fields: { prompt: { stringValue: i.prompt } } } })),
        parameters: { structValue: { fields: { sampleCount: { numberValue: parameters.sampleCount }, aspectRatio: { stringValue: parameters.aspectRatio } } } },
      });

      const prediction = response.predictions?.[0];
      const b64 = prediction?.structValue?.fields?.bytesBase64Encoded?.stringValue;

      if (!b64) {
        throw new Error("No image data returned from Imagen");
      }

      const bytes = Uint8Array.from(Buffer.from(b64, "base64"));

      return {
        providerKey: PROVIDER_GOOGLE,
        model,
        asset: {
          kind: "image",
          uri: "", // Will be set after GCS upload
          mimeType: "image/png",
          width: 1024,
          height: 1024,
        },
        bytes,
        rawPrompt: req.prompt,
        stub: false,
        imageCount: 1,
      };
    } catch (err) {
      console.error("[GoogleRealProvider] Imagen error, falling back to stub:", err);
      return this.stub.generateImage(req);
    }
  }

  async generateVideo(req: GenerateVideoRequest): Promise<GenerateVideoResponse> {
    // Veo not GA - stub
    return this.stub.generateVideo(req);
  }
}
