// Simplified types for Phase 1 - will expand later

export interface VisualBrandGuidelines {
  primaryColor?: string;
  secondaryColor?: string;
  accentColors?: string[];
  visualStyle?: 'professional' | 'playful' | 'modern' | 'classic' | 'edgy' | 'elegant';
  photographyStyle?: 'lifestyle' | 'product' | 'illustration' | 'abstract' | 'mixed';
  mustInclude?: string[];
  mustAvoid?: string[];
}

export interface BusinessProfile {
  id: string;
  tenantId: string;
  name: string;
  industry: string;
  description: string;
  brandVoice: {
    tone: string;
    traits: string[];
    avoid: string[];
  };
  targetAudiences: Array<{
    name: string;
    description: string;
  }>;
  visualBrandGuidelines?: VisualBrandGuidelines;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface Bucket {
  id: string;
  tenantId: string;
  businessProfileId: string;
  name: string;
  status: string;
  objective?: string;
  creativeModelLock?: {
    provider: string;
    model: string;
    choice: "A" | "B";
    chosenAt: string;
  };
  nextRetestAt?: string;
  createdAt: string;
  updatedAt: string;
}

// Alias for backward compatibility (Campaign was renamed to Bucket)
export type Campaign = Bucket;

export type ApiResponse<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

// Creative variant types for A/B testing
export interface CreativeAsset {
  id: string;
  kind: 'image' | 'video';
  uri: string;
  mimeType: string;
  width?: number;
  height?: number;
}

export interface CreativeVariant {
  id: string;
  tenantId: string;
  bucketId: string;
  retestId: string;
  option: 'A' | 'B';
  providerKey: string; // NEVER expose in UI
  model: string; // NEVER expose in UI
  platformKey: string;
  inputPrompt: string;
  postText: string;
  assets: CreativeAsset[];
  createdAt: string;
  updatedAt: string;
}

// UI-safe version (no provider/model exposure)
export interface UiVariant {
  option: 'A' | 'B';
  postText: string;
  imageUrl?: string;
  platform: string;
}

// Content item for calendar/scheduling
export interface ContentItem {
  itemId: string;
  bucketId: string;
  businessProfileId?: string;
  groupId: string;
  status: 'generated' | 'approved' | 'rejected' | 'scheduled' | 'exported';
  platformKey: 'facebook' | 'instagram' | 'linkedin';
  postText?: string;
  assets?: Array<{ id: string; kind: string; uri: string; mimeType?: string }>;
  inputPrompt?: string;
  scheduledFor?: string | null;
  createdAt: string;
  updatedAt: string;
}

// Usage tracking for billing transparency
export interface ProviderUsage {
  textInputTokens: number;
  textOutputTokens: number;
  images: number;
}

export interface ProfileUsage {
  yearMonth: string;
  textInputTokens: number;
  textOutputTokens: number;
  imagesGenerated: number;
  providers: Record<string, ProviderUsage>;
  estimatedCostUsd: number;
  lastUpdated: string | null;
}
