import { apiClient, getTenantId } from './client';
import type { BusinessProfile, Bucket, CreativeVariant, ApiResponse, ContentItem, ProfileUsage } from './types';

export const businessProfiles = {
  list: () =>
    apiClient.get<ApiResponse<BusinessProfile[]>>(
      `/v1/tenants/${getTenantId()}/business-profiles`
    ),
  get: (profileId: string) =>
    apiClient.get<ApiResponse<BusinessProfile>>(
      `/v1/tenants/${getTenantId()}/business-profiles/${profileId}`
    ),
  create: (data: {
    name: string;
    industry: string;
    description: string;
    brandVoice: { tone: string; traits: string[]; avoid: string[] };
    targetAudiences: Array<{ name: string; description: string }>;
  }) =>
    apiClient.post<ApiResponse<BusinessProfile>>(
      `/v1/tenants/${getTenantId()}/business-profiles`,
      data
    ),
  update: (
    profileId: string,
    data: {
      name?: string;
      industry?: string;
      description?: string;
      brandVoice?: { tone: string; traits: string[]; avoid: string[] };
      targetAudiences?: Array<{ name: string; description: string }>;
      status?: 'active' | 'archived';
    }
  ) =>
    apiClient.put<ApiResponse<BusinessProfile>>(
      `/v1/tenants/${getTenantId()}/business-profiles/${profileId}`,
      data
    ),
  delete: (profileId: string) =>
    apiClient.delete<{ ok: true; deleted: true } | { ok: false; error: string }>(
      `/v1/tenants/${getTenantId()}/business-profiles/${profileId}`
    ),
  getUsage: (profileId: string, yearMonth?: string) => {
    const params = yearMonth ? `?yearMonth=${yearMonth}` : '';
    return apiClient.get<{ ok: true; usage: ProfileUsage } | { ok: false; error: string }>(
      `/v1/tenants/${getTenantId()}/business-profiles/${profileId}/usage${params}`
    );
  },
};

export const buckets = {
  list: () =>
    apiClient.get<ApiResponse<Bucket[]>>(
      `/v1/tenants/${getTenantId()}/buckets`
    ),
  get: (bucketId: string) =>
    apiClient.get<ApiResponse<Bucket>>(
      `/v1/tenants/${getTenantId()}/buckets/${bucketId}`
    ),
  create: (data: {
    id: string;
    tenantId: string;
    name: string;
    objective: string;
    businessProfileId: string;
    status: string;
    createdAt: string;
    updatedAt: string;
  }) =>
    apiClient.post<ApiResponse<Bucket>>(
      `/v1/tenants/${getTenantId()}/buckets`,
      data
    ),
  update: (
    bucketId: string,
    data: {
      name?: string;
      objective?: string;
      businessProfileId?: string;
      status?: 'draft' | 'active' | 'archived';
    }
  ) =>
    apiClient.put<ApiResponse<Bucket>>(
      `/v1/tenants/${getTenantId()}/buckets/${bucketId}`,
      data
    ),
  delete: (bucketId: string) =>
    apiClient.delete<{ ok: true; deleted: true; warning?: string } | { ok: false; error: string }>(
      `/v1/tenants/${getTenantId()}/buckets/${bucketId}`
    ),
};

export const creatives = {
  generate: (
    bucketId: string,
    retestId: string,
    data: { platformKey: string; inputPrompt: string; imagePrompt: string }
  ) =>
    apiClient.post<ApiResponse<{ variants: CreativeVariant[] }>>(
      `/v1/tenants/${getTenantId()}/buckets/${bucketId}/retests/${retestId}/creatives/generate`,
      data
    ),

  list: (bucketId: string, retestId: string) =>
    apiClient.get<{ ok: true; variants: CreativeVariant[] } | { ok: false; error: string }>(
      `/v1/tenants/${getTenantId()}/buckets/${bucketId}/retests/${retestId}/creatives`
    ),

  expand: (
    bucketId: string,
    retestId: string,
    data: { winningOption: 'A' | 'B'; platforms: string[] }
  ) =>
    apiClient.post<ApiResponse<{ variants: CreativeVariant[] }>>(
      `/v1/tenants/${getTenantId()}/buckets/${bucketId}/retests/${retestId}/creatives/expand`,
      data
    ),

  select: (
    bucketId: string,
    retestId: string,
    data: { option: 'A' | 'B' }
  ) =>
    apiClient.post<ApiResponse<{ bucket: Bucket }>>(
      `/v1/tenants/${getTenantId()}/buckets/${bucketId}/retests/${retestId}/creatives/select`,
      data
    ),
};

export const assets = {
  getSignedUrl: (uri: string) =>
    apiClient.get<
      { ok: true; url: string; expiresAt: string } | { ok: false; error: string }
    >('/v1/assets/signed-url', { params: { uri } }),
};

export const website = {
  analyze: (url: string) =>
    apiClient.post<{ ok: boolean; profile?: any; error?: string }>(
      '/v1/analyze-website',
      { url }
    ),
};

export const content = {
  generate: (
    bucketId: string,
    data: {
      inputPrompt: string;
      imagePrompt?: string;
      targetAudienceIndex?: number;
      platforms?: ('facebook' | 'instagram' | 'linkedin')[];
    }
  ) =>
    apiClient.post<
      | {
          ok: true;
          groupId: string;
          items: Array<{
            itemId: string;
            platform: string;
            postText: string;
            imageUri: string | null;
            status: string;
          }>;
          imageAsset: {
            id: string;
            kind: 'image';
            uri: string;
            mimeType: string;
            width?: number;
            height?: number;
          } | null;
          imageError: string | null;
          lockedProvider: { provider: string; model: string };
        }
      | { ok: false; error: string; details?: string }
    >(`/v1/tenants/${getTenantId()}/buckets/${bucketId}/content/generate`, data),

  list: (bucketId: string) =>
    apiClient.get<
      | {
          ok: true;
          items: Array<{
            itemId: string;
            variantId: string;
            status: 'generated' | 'approved' | 'rejected' | 'exported';
            platformKey: string;
            postText: string;
            assets: Array<{
              id: string;
              kind: 'image' | 'video';
              uri: string;
              mimeType: string;
            }>;
            providerKey: string;
            model: string;
            inputPrompt: string;
            groupId: string | null;
            createdAt: string;
            updatedAt: string;
          }>;
        }
      | { ok: false; error: string }
    >(`/v1/tenants/${getTenantId()}/buckets/${bucketId}/content/list`),

  updateStatus: (
    bucketId: string,
    itemId: string,
    status: 'generated' | 'approved' | 'rejected' | 'exported'
  ) =>
    apiClient.patch<
      { ok: true; itemId: string; status: string } | { ok: false; error: string }
    >(`/v1/tenants/${getTenantId()}/buckets/${bucketId}/content/${itemId}/status`, {
      status,
    }),

  summary: () =>
    apiClient.get<
      | {
          ok: true;
          generated: number;
          approved: number;
          rejected: number;
          exported: number;
          total: number;
        }
      | { ok: false; error: string }
    >(`/v1/tenants/${getTenantId()}/content/summary`),
};

export const profileContent = {
  list: (
    profileId: string,
    options?: { status?: string; scheduledAfter?: string; scheduledBefore?: string }
  ) => {
    const params = new URLSearchParams();
    if (options?.status) params.set('status', options.status);
    if (options?.scheduledAfter) params.set('scheduledAfter', options.scheduledAfter);
    if (options?.scheduledBefore) params.set('scheduledBefore', options.scheduledBefore);

    const queryString = params.toString();
    const url = `/v1/tenants/${getTenantId()}/business-profiles/${profileId}/content${queryString ? `?${queryString}` : ''}`;

    return apiClient.get<{ ok: true; items: ContentItem[] } | { ok: false; error: string }>(url);
  },

  updateSchedule: (
    bucketId: string,
    itemId: string,
    data: { scheduledFor: string | null; status?: string }
  ) =>
    apiClient.patch<
      | { ok: true; itemId: string; scheduledFor: string | null; status?: string; updatedAt: string }
      | { ok: false; error: string }
    >(`/v1/tenants/${getTenantId()}/buckets/${bucketId}/content/${itemId}`, data),
};
