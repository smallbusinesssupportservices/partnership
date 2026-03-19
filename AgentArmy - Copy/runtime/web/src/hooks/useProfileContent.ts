import { useQuery } from '@tanstack/react-query';
import { profileContent } from '@/api/endpoints';

interface UseProfileContentOptions {
  status?: string;
  scheduledAfter?: string;
  scheduledBefore?: string;
}

export function useProfileContent(profileId: string, options: UseProfileContentOptions = {}) {
  return useQuery({
    queryKey: ['profile-content', profileId, options],
    queryFn: async () => {
      const { data } = await profileContent.list(profileId, options);
      if (!data.ok) throw new Error(data.error);
      return data.items;
    },
    enabled: !!profileId,
  });
}
