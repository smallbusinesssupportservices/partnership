import { useMutation, useQueryClient } from '@tanstack/react-query';
import { businessProfiles } from '@/api/endpoints';

export function useUpdateProfile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      profileId,
      data,
    }: {
      profileId: string;
      data: Parameters<typeof businessProfiles.update>[1];
    }) => businessProfiles.update(profileId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['business-profiles'] });
    },
  });
}
