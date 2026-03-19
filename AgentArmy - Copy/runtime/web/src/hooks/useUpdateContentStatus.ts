import { useMutation, useQueryClient } from '@tanstack/react-query';
import { content } from '@/api/endpoints';

interface UpdateStatusParams {
  // Accept both campaignId and bucketId for compatibility (they refer to the same entity)
  campaignId?: string;
  bucketId?: string;
  itemId: string;
  status: 'generated' | 'approved' | 'rejected' | 'exported';
}

export function useUpdateContentStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ campaignId, bucketId, itemId, status }: UpdateStatusParams) => {
      const id = bucketId || campaignId;
      if (!id) {
        throw new Error('bucketId or campaignId is required');
      }
      const { data } = await content.updateStatus(id, itemId, status);
      if (!data.ok) throw new Error(data.error);
      return data;
    },
    onSuccess: (_, variables) => {
      const id = variables.bucketId || variables.campaignId;
      // Invalidate content list to refresh UI
      queryClient.invalidateQueries({
        queryKey: ['content-items', id],
      });
    },
  });
}
