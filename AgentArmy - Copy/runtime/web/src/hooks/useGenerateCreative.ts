import { useMutation } from '@tanstack/react-query';
import { creatives } from '@/api/endpoints';

interface GenerateCreativeParams {
  bucketId: string;
  retestId: string;
  data: {
    platformKey: string;
    inputPrompt: string;
    imagePrompt: string;
  };
}

export function useGenerateCreative() {
  return useMutation({
    mutationFn: async ({ bucketId, retestId, data }: GenerateCreativeParams) => {
      const response = await creatives.generate(bucketId, retestId, data);
      if (!response.data.ok) throw new Error(response.data.error);
      return response.data.data;
    },
  });
}
