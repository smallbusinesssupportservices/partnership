import { useQuery } from '@tanstack/react-query';
import { businessProfiles } from '@/api/endpoints';

export function useBusinessProfiles() {
  return useQuery({
    queryKey: ['business-profiles'],
    queryFn: async () => {
      const { data } = await businessProfiles.list();
      if (!data.ok) throw new Error(data.error);
      return data.data;
    },
  });
}
