import { useQuery } from '@tanstack/react-query';
import { businessProfiles } from '@/api/endpoints';

/**
 * Fetch usage data for a business profile.
 * @param profileId - The business profile ID
 * @param yearMonth - Optional year-month in format "YYYY-MM" (defaults to current month)
 */
export function useProfileUsage(profileId: string, yearMonth?: string) {
  return useQuery({
    queryKey: ['profile-usage', profileId, yearMonth],
    queryFn: async () => {
      const { data } = await businessProfiles.getUsage(profileId, yearMonth);
      if (!data.ok) {
        throw new Error(data.error);
      }
      return data.usage;
    },
    enabled: !!profileId,
    staleTime: 60000, // Cache for 1 minute
  });
}
