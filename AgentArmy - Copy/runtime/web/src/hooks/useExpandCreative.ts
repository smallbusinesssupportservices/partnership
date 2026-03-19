import { useMutation, useQueryClient } from '@tanstack/react-query';
import { creatives } from '@/api/endpoints';

interface ExpandCreativeParams {
  bucketId: string;
  retestId: string;
  data: {
    winningOption: 'A' | 'B';
    platforms: string[];
  };
}

export function useExpandCreative() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ bucketId, retestId, data }: ExpandCreativeParams) => {
      const response = await creatives.expand(bucketId, retestId, data);
      if (!response.data.ok) throw new Error(response.data.error);
      return response.data.data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ['creative-variants', variables.bucketId, variables.retestId],
      });
    },
  });
}
