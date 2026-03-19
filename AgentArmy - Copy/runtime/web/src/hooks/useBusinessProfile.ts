import { useQuery } from '@tanstack/react-query';
import { businessProfiles } from '@/api/endpoints';

export function useBusinessProfile(profileId: string) {
  return useQuery({
    queryKey: ['business-profile', profileId],
    queryFn: async () => {
      const { data } = await businessProfiles.get(profileId);
      if (!data.ok) throw new Error(data.error);
      return data.data;
    },
    enabled: !!profileId,
  });
}
