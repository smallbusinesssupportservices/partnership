import { useQuery } from '@tanstack/react-query';
import { content } from '@/api/endpoints';

export function useContentSummary() {
  return useQuery({
    queryKey: ['content-summary'],
    queryFn: async () => {
      const { data } = await content.summary();
      if (!data.ok) throw new Error(data.error);
      return data;
    },
    // Refresh every 30 seconds
    refetchInterval: 30000,
  });
}
