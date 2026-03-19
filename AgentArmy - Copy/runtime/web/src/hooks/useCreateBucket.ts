import { useMutation, useQueryClient } from '@tanstack/react-query';
import { buckets } from '@/api/endpoints';

export function useCreateBucket() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: buckets.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['buckets'] });
    },
  });
}
