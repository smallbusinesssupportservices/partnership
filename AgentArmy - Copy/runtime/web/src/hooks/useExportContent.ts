import { useMutation } from '@tanstack/react-query';
import { apiClient, getTenantId } from '@/api/client';

export interface ExportContentParams {
  profileId: string;
  format: 'socialpilot' | 'buffer';
  startDate?: string;
  endDate?: string;
}

/**
 * Hook to export scheduled content as CSV.
 * Downloads the file directly in the browser.
 */
export function useExportContent() {
  return useMutation({
    mutationFn: async ({ profileId, format, startDate, endDate }: ExportContentParams) => {
      // Build query params
      const params = new URLSearchParams();
      params.set('format', format);
      params.set('status', 'scheduled');
      if (startDate) params.set('startDate', startDate);
      if (endDate) params.set('endDate', endDate);

      const url = `/v1/tenants/${getTenantId()}/business-profiles/${profileId}/content/export?${params.toString()}`;

      // Fetch as blob for file download
      const response = await apiClient.get(url, {
        responseType: 'blob',
      });

      // Extract filename from Content-Disposition header or use default
      const contentDisposition = response.headers['content-disposition'];
      let filename = `content_${format}_${new Date().toISOString().split('T')[0]}.csv`;
      if (contentDisposition) {
        const match = contentDisposition.match(/filename="?([^"]+)"?/);
        if (match) {
          filename = match[1];
        }
      }

      // Create download link and trigger
      const blob = new Blob([response.data], { type: 'text/csv;charset=utf-8' });
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(downloadUrl);

      return { success: true, filename };
    },
  });
}
