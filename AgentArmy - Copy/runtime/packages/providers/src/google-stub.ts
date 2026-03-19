/**
 * Google/Gemini stub provider for @agentarmy/providers.
 * Returns deterministic stub outputs when not configured.
 */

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
import { deterministicHash } from "./hash.js";
import { createStubPng } from "./stub-image.js";
import { createStubMp4 } from "./stub-video.js";

const DEFAULT_TEXT_MODEL = "gemini-1.5-pro";
const DEFAULT_IMAGE_MODEL = "imagen-3";
const DEFAULT_VIDEO_MODEL = "veo-2";

/**
 * Google/Gemini stub provider.
 * - isConfigured() checks for GOOGLE_API_KEY or GEMINI_API_KEY
 * - Always returns stub outputs (never calls real APIs in 7B)
 */
export class GoogleStubProvider implements ContentProvider {
  readonly providerKey = PROVIDER_GOOGLE;

  readonly capabilities: ProviderCapabilities = {
    text: true,
    image: true,
    video: true,
  };

  isConfigured(): boolean {
    return !!(process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY);
  }

  async generateText(req: GenerateTextRequest): Promise<GenerateTextResponse> {
    const model = req.model ?? DEFAULT_TEXT_MODEL;
    const hash = deterministicHash(req.prompt);
    return {
      providerKey: this.providerKey,
      model,
      text: `[STUB:${this.providerKey}:${model}] Generated text for prompt hash ${hash}`,
      rawPrompt: req.prompt,
      stub: true,
    };
  }

  async generateImage(
    req: GenerateImageRequest
  ): Promise<GenerateImageResponse> {
    const model = req.model ?? DEFAULT_IMAGE_MODEL;
    const hash = deterministicHash(req.prompt);
    return {
      providerKey: this.providerKey,
      model,
      asset: {
        kind: "image",
        uri: `stub://image/${hash}`,
        mimeType: "image/png",
        width: 1,
        height: 1,
      },
      bytes: createStubPng(),
      rawPrompt: req.prompt,
      stub: true,
    };
  }

  async generateVideo(
    req: GenerateVideoRequest
  ): Promise<GenerateVideoResponse> {
    const model = req.model ?? DEFAULT_VIDEO_MODEL;
    const hash = deterministicHash(req.prompt);
    return {
      providerKey: this.providerKey,
      model,
      asset: {
        kind: "video",
        uri: `stub://video/${hash}`,
        mimeType: "video/mp4",
        durationSec: req.durationSec ?? 10,
        width: 1920,
        height: 1080,
      },
      bytes: createStubMp4(),
      rawPrompt: req.prompt,
      stub: true,
    };
  }
}
