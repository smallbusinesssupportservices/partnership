import { useMutation, useQueryClient } from '@tanstack/react-query';
import { content } from '@/api/endpoints';

interface GenerateContentParams {
  // Accept both campaignId and bucketId for compatibility (they refer to the same entity)
  campaignId?: string;
  bucketId?: string;
  data: {
    inputPrompt: string;
    imagePrompt?: string;
    targetAudienceIndex?: number;
    platforms?: ('facebook' | 'instagram' | 'linkedin')[];
  };
}

export function useGenerateContent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ campaignId, bucketId, data }: GenerateContentParams) => {
      const id = bucketId || campaignId;
      if (!id) {
        throw new Error('bucketId or campaignId is required');
      }
      const response = await content.generate(id, data);
      if (!response.data.ok) {
        throw new Error(response.data.error || 'Generation failed');
      }
      return response.data;
    },
    onSuccess: (_, variables) => {
      const id = variables.bucketId || variables.campaignId;
      queryClient.invalidateQueries({
        queryKey: ['buckets', id],
      });
      queryClient.invalidateQueries({
        queryKey: ['content-items', id],
      });
    },
  });
}
