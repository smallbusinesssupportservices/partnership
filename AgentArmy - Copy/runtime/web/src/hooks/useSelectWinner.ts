import { useMutation, useQueryClient } from '@tanstack/react-query';
import { creatives } from '@/api/endpoints';

interface SelectWinnerParams {
  bucketId: string;
  retestId: string;
  data: {
    option: 'A' | 'B';
  };
}

export function useSelectWinner() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ bucketId, retestId, data }: SelectWinnerParams) => {
      const response = await creatives.select(bucketId, retestId, data);
      if (!response.data.ok) throw new Error(response.data.error);
      return response.data.data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ['bucket', variables.bucketId],
      });
    },
  });
}
