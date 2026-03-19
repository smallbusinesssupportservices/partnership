import { useQuery } from '@tanstack/react-query';
import { creatives } from '@/api/endpoints';

export function useCreativeVariants(bucketId: string, retestId: string) {
  return useQuery({
    queryKey: ['creative-variants', bucketId, retestId],
    queryFn: async () => {
      const { data } = await creatives.list(bucketId, retestId);
      if (!data.ok) throw new Error(data.error);
      return data.variants;
    },
    enabled: !!bucketId && !!retestId,
  });
}
