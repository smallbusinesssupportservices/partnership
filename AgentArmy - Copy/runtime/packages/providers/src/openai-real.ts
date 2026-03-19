/**
 * OpenAI real provider for @agentarmy/providers.
 * Uses real OpenAI API for text and image generation when configured.
 * Falls back to stub for video (Sora not GA).
 */

import OpenAI from "openai";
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
import { PROVIDER_OPENAI } from "./types.js";
import { OpenAIStubProvider } from "./openai-stub.js";

const DEFAULT_TEXT_MODEL = "gpt-4o";

/**
 * OpenAI real provider.
 * - isConfigured() checks for OPENAI_API_KEY
 * - generateText() uses real API when configured, falls back to stub on error
 * - generateImage() uses DALL-E 3 when configured, falls back to stub on error
 * - generateVideo() delegates to stub (Sora not GA)
 */
export class OpenAIRealProvider implements ContentProvider {
  readonly providerKey = PROVIDER_OPENAI;

  readonly capabilities: ProviderCapabilities = {
    text: true,
    image: true,
    video: false,
  };

  private client: OpenAI | null = null;
  private stub = new OpenAIStubProvider();

  isConfigured(): boolean {
    return !!process.env.OPENAI_API_KEY;
  }

  private getClient(): OpenAI {
    if (!this.client) {
      this.client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    }
    return this.client;
  }

  async generateText(req: GenerateTextRequest): Promise<GenerateTextResponse> {
    if (!this.isConfigured()) {
      console.warn("[OpenAIRealProvider] No OPENAI_API_KEY, falling back to stub");
      return this.stub.generateText(req);
    }

    const model = req.model ?? DEFAULT_TEXT_MODEL;

    try {
      const completion = await this.getClient().chat.completions.create({
        model,
        messages: [{ role: "user", content: req.prompt }],
        temperature: req.temperature ?? 0.7,
        max_tokens: req.maxOutputTokens ?? 1024,
      });

      const text = completion.choices[0]?.message?.content ?? "";

      return {
        providerKey: PROVIDER_OPENAI,
        model,
        text,
        rawPrompt: req.prompt,
        stub: false,
        usage: {
          inputTokens: completion.usage?.prompt_tokens,
          outputTokens: completion.usage?.completion_tokens,
        },
      };
    } catch (err) {
      console.error("[OpenAIRealProvider] API error, falling back to stub:", err);
      return this.stub.generateText(req);
    }
  }

  async generateImage(req: GenerateImageRequest): Promise<GenerateImageResponse> {
    if (!this.isConfigured()) {
      console.warn("[OpenAIRealProvider] No OPENAI_API_KEY, falling back to stub");
      return this.stub.generateImage(req);
    }

    const model = req.model ?? "gpt-image-1.5";

    try {
      const response = await this.getClient().images.generate({
        model,
        prompt: req.prompt,
        n: 1,
        size: (req.size as "1024x1024" | "1536x1024" | "1024x1536" | "auto") ?? "1024x1024",
      });

      const b64 = response.data?.[0]?.b64_json;
      if (!b64) {
        throw new Error("No image data returned from DALL-E");
      }

      const bytes = Uint8Array.from(Buffer.from(b64, "base64"));

      return {
        providerKey: PROVIDER_OPENAI,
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
      console.error("[OpenAIRealProvider] DALL-E error, falling back to stub:", err);
      return this.stub.generateImage(req);
    }
  }

  async generateVideo(req: GenerateVideoRequest): Promise<GenerateVideoResponse> {
    // Video stays stub (Sora not GA)
    return this.stub.generateVideo(req);
  }
}
