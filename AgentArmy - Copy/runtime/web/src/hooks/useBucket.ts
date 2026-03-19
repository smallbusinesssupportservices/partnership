import { useQuery } from '@tanstack/react-query';
import { buckets } from '@/api/endpoints';

export function useBucket(bucketId: string) {
  return useQuery({
    queryKey: ['bucket', bucketId],
    queryFn: async () => {
      const { data } = await buckets.get(bucketId);
      if (!data.ok) throw new Error(data.error);
      return data.data;
    },
    enabled: !!bucketId,
  });
}
