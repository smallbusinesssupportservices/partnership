import { useQuery } from '@tanstack/react-query';
import { buckets } from '@/api/endpoints';

export function useBuckets() {
  return useQuery({
    queryKey: ['buckets'],
    queryFn: async () => {
      const { data } = await buckets.list();
      if (!data.ok) throw new Error(data.error);
      return data.data;
    },
  });
}
