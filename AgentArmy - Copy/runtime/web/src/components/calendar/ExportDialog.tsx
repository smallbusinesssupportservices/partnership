import { useState } from 'react';
import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { useExportContent } from '@/hooks/useExportContent';

interface ExportDialogProps {
  profileId: string;
  profileName?: string;
}

type ExportFormat = 'socialpilot' | 'buffer';

export function ExportDialog({ profileId, profileName }: ExportDialogProps) {
  const [open, setOpen] = useState(false);
  const [format, setFormat] = useState<ExportFormat>('socialpilot');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const exportMutation = useExportContent();

  const handleExport = async () => {
    try {
      await exportMutation.mutateAsync({
        profileId,
        format,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      setOpen(false);
    } catch (error) {
      console.error('Export failed:', error);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Download className="h-4 w-4 mr-2" />
          Export CSV
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Export Scheduled Content</DialogTitle>
          <DialogDescription>
            Export your scheduled content as a CSV file for bulk upload to SocialPilot or Buffer.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          {/* Format Selection */}
          <div className="space-y-2">
            <Label htmlFor="format">Export Format</Label>
            <Select value={format} onValueChange={(v) => setFormat(v as ExportFormat)}>
              <SelectTrigger id="format">
                <SelectValue placeholder="Select format" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="socialpilot">
                  <div className="flex flex-col items-start">
                    <span>SocialPilot</span>
                    <span className="text-xs text-muted-foreground">
                      6 columns: Caption, Images, Date, Account ID, Comment, Tags
                    </span>
                  </div>
                </SelectItem>
                <SelectItem value="buffer">
                  <div className="flex flex-col items-start">
                    <span>Buffer</span>
                    <span className="text-xs text-muted-foreground">
                      4 columns: Text, Image URL, Tags, Posting Time
                    </span>
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Date Range (Optional) */}
          <div className="space-y-2">
            <Label>Date Range (optional)</Label>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label htmlFor="startDate" className="text-xs text-muted-foreground">
                  From
                </Label>
                <Input
                  id="startDate"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="endDate" className="text-xs text-muted-foreground">
                  To
                </Label>
                <Input
                  id="endDate"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Leave empty to export all scheduled content
            </p>
          </div>

          {/* Info about what's exported */}
          <div className="bg-muted p-3 rounded-lg">
            <p className="text-sm">
              <strong>What's exported:</strong> All content with "scheduled" status
              {profileName && ` for ${profileName}`}.
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              Images will be included as signed URLs valid for 7 days.
            </p>
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button onClick={handleExport} disabled={exportMutation.isPending}>
            {exportMutation.isPending ? (
              <>Exporting...</>
            ) : (
              <>
                <Download className="h-4 w-4 mr-2" />
                Download CSV
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
