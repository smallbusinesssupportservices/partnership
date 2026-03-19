import { useMutation, useQueryClient } from '@tanstack/react-query';
import { buckets } from '@/api/endpoints';

export function useDeleteBucket() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (bucketId: string) => buckets.delete(bucketId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['buckets'] });
    },
  });
}
