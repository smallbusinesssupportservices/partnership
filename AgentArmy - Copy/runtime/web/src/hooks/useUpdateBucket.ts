import { useMutation, useQueryClient } from '@tanstack/react-query';
import { buckets } from '@/api/endpoints';

export function useUpdateBucket() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      bucketId,
      data,
    }: {
      bucketId: string;
      data: Parameters<typeof buckets.update>[1];
    }) => buckets.update(bucketId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['buckets'] });
    },
  });
}
