import { useQuery } from '@tanstack/react-query';
import { content } from '@/api/endpoints';

export function useContentItems(bucketId: string) {
  return useQuery({
    queryKey: ['content-items', bucketId],
    queryFn: async () => {
      const { data } = await content.list(bucketId);
      if (!data.ok) throw new Error(data.error);
      return data.items;
    },
    enabled: !!bucketId,
  });
}
