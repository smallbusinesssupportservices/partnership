import { useMutation, useQueryClient } from '@tanstack/react-query';
import { businessProfiles } from '@/api/endpoints';

export function useCreateProfile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: Parameters<typeof businessProfiles.create>[0]) => {
      // 1. Create the profile
      const response = await businessProfiles.create(data);

      // 2. Warm the React Query cache INSIDE mutationFn so that
      //    mutateAsync blocks until fresh data is in cache.
      //    (onSuccess runs fire-and-forget in TanStack Query v5,
      //     so putting fetchQuery there does NOT block mutateAsync.)
      await queryClient.fetchQuery({
        queryKey: ['business-profiles'],
        queryFn: async () => {
          const { data: listData } = await businessProfiles.list();
          if (!listData.ok) throw new Error(listData.error);
          return listData.data;
        },
      });

      return response;
    },
  });
}
