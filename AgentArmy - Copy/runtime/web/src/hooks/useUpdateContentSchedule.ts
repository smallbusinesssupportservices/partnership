import { useMutation, useQueryClient } from '@tanstack/react-query';
import { profileContent } from '@/api/endpoints';

interface UpdateScheduleParams {
  bucketId: string;
  itemId: string;
  scheduledFor: string | null;
  status?: string;
}

export function useUpdateContentSchedule() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ bucketId, itemId, scheduledFor, status }: UpdateScheduleParams) => {
      const { data } = await profileContent.updateSchedule(bucketId, itemId, { scheduledFor, status });
      if (!data.ok) throw new Error(data.error);
      return data;
    },
    onSuccess: () => {
      // Invalidate all profile-content queries to refresh calendar
      queryClient.invalidateQueries({ queryKey: ['profile-content'] });
    },
  });
}
