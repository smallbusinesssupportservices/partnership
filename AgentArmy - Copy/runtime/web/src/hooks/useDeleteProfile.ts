import { useMutation, useQueryClient } from '@tanstack/react-query';
import { businessProfiles } from '@/api/endpoints';

export function useDeleteProfile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (profileId: string) => businessProfiles.delete(profileId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['business-profiles'] });
    },
  });
}
