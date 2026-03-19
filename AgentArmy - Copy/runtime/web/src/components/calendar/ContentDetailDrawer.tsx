import { useState, useEffect } from 'react';
import { Calendar, Clock } from 'lucide-react';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetFooter,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { useUpdateContentSchedule } from '@/hooks/useUpdateContentSchedule';
import { assets } from '@/api/endpoints';
import type { ContentItem } from '@/api/types';

interface ContentDetailDrawerProps {
  item: ContentItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const platformIcons: Record<string, string> = {
  facebook: '📘',
  instagram: '📸',
  linkedin: '💼',
};

const statusBadgeColors: Record<string, string> = {
  generated: 'bg-yellow-100 text-yellow-700',
  approved: 'bg-green-100 text-green-700',
  scheduled: 'bg-blue-100 text-blue-700',
  exported: 'bg-purple-100 text-purple-700',
  rejected: 'bg-red-100 text-red-700',
};

function ImagePreview({ uri }: { uri: string }) {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function fetchSignedUrl() {
      try {
        const { data } = await assets.getSignedUrl(uri);
        if (cancelled) return;

        if (data.ok) {
          setImageUrl(data.url);
        } else {
          setError(data.error);
        }
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Failed to load image');
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    fetchSignedUrl();

    return () => {
      cancelled = true;
    };
  }, [uri]);

  if (loading) {
    return (
      <div className="w-full h-48 bg-gray-200 animate-pulse rounded flex items-center justify-center">
        <span className="text-gray-400">Loading image...</span>
      </div>
    );
  }

  if (error || !imageUrl) {
    return (
      <div className="w-full h-32 bg-gray-100 rounded flex items-center justify-center border">
        <span className="text-gray-400 text-sm">Image unavailable</span>
      </div>
    );
  }

  return (
    <img
      src={imageUrl}
      alt="Content preview"
      className="w-full max-h-80 object-contain rounded border"
    />
  );
}

export function ContentDetailDrawer({ item, open, onOpenChange }: ContentDetailDrawerProps) {
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [selectedTime, setSelectedTime] = useState<string>('09:00');

  const updateSchedule = useUpdateContentSchedule();

  // Reset form when item changes
  useEffect(() => {
    if (item) {
      if (item.scheduledFor) {
        // Parse UTC ISO string and convert to local timezone for display
        const utcDate = new Date(item.scheduledFor);

        // Get local date string (YYYY-MM-DD format)
        const localDate = utcDate.toLocaleDateString('en-CA'); // 'en-CA' gives YYYY-MM-DD format

        // Get local time string (HH:MM format)
        const localTime = utcDate.toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: false
        });

        setSelectedDate(localDate);
        setSelectedTime(localTime);
      } else {
        // Default to today's local date and 9:00 AM local time
        const now = new Date();
        const localDate = now.toLocaleDateString('en-CA');
        setSelectedDate(localDate);
        setSelectedTime('09:00');
      }
    }
  }, [item]);

  if (!item) return null;

  const handleSchedule = () => {
    // Create date in local timezone, then convert to UTC for storage
    const localDate = new Date(`${selectedDate}T${selectedTime}:00`);
    const scheduledFor = localDate.toISOString();
    updateSchedule.mutate(
      {
        bucketId: item.bucketId,
        itemId: item.itemId,
        scheduledFor,
        status: 'scheduled',
      },
      { onSuccess: () => onOpenChange(false) }
    );
  };

  const handleUnschedule = () => {
    updateSchedule.mutate(
      {
        bucketId: item.bucketId,
        itemId: item.itemId,
        scheduledFor: null,
        status: 'approved',
      },
      { onSuccess: () => onOpenChange(false) }
    );
  };

  const imageUri = item.assets?.[0]?.uri;
  const isScheduled = item.status === 'scheduled' && item.scheduledFor;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-[500px] sm:max-w-[500px] flex flex-col">
        <SheetHeader className="pb-4 border-b">
          <div className="flex items-center gap-3">
            <span className="text-2xl">{platformIcons[item.platformKey]}</span>
            <div>
              <SheetTitle className="capitalize">{item.platformKey}</SheetTitle>
              <span className={`text-xs px-2 py-0.5 rounded ${statusBadgeColors[item.status]}`}>
                {item.status}
              </span>
            </div>
          </div>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto py-4 space-y-4">
          {/* Image Preview */}
          {imageUri && (
            <div className="rounded-lg overflow-hidden">
              <ImagePreview uri={imageUri} />
            </div>
          )}

          {/* Post Text */}
          <div>
            <h4 className="text-sm font-medium text-gray-500 mb-2">Post Content</h4>
            <div className="bg-gray-50 rounded-lg p-4 text-sm whitespace-pre-wrap">
              {item.postText || 'No content'}
            </div>
          </div>

          {/* Original Prompt */}
          {item.inputPrompt && (
            <div>
              <h4 className="text-sm font-medium text-gray-500 mb-2">Original Prompt</h4>
              <div className="bg-gray-50 rounded-lg p-3 text-sm text-gray-600">
                {item.inputPrompt}
              </div>
            </div>
          )}

          {/* Schedule Section */}
          <div>
            <h4 className="text-sm font-medium text-gray-500 mb-2 flex items-center gap-2">
              <Calendar className="h-4 w-4" />
              Schedule
            </h4>
            <div className="bg-gray-50 rounded-lg p-4 space-y-3">
              {isScheduled && (
                <p className="text-sm">
                  Currently scheduled for:{' '}
                  <span className="font-medium">
                    {new Date(item.scheduledFor!).toLocaleDateString('en-US', {
                      weekday: 'long',
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                      hour: 'numeric',
                      minute: '2-digit',
                    })}
                  </span>
                </p>
              )}

              <div className="flex gap-2">
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="flex-1 px-3 py-2 border rounded-md text-sm"
                />
                <input
                  type="time"
                  value={selectedTime}
                  onChange={(e) => setSelectedTime(e.target.value)}
                  className="w-28 px-3 py-2 border rounded-md text-sm"
                />
              </div>
            </div>
          </div>

          {/* Metadata */}
          <div className="text-xs text-gray-400 space-y-1">
            <p>Created: {new Date(item.createdAt).toLocaleString()}</p>
            {item.updatedAt !== item.createdAt && (
              <p>Updated: {new Date(item.updatedAt).toLocaleString()}</p>
            )}
          </div>
        </div>

        <SheetFooter className="pt-4 border-t flex gap-2 sm:flex-row">
          {isScheduled ? (
            <>
              <Button
                onClick={handleSchedule}
                disabled={updateSchedule.isPending}
                className="flex-1"
              >
                Reschedule
              </Button>
              <Button
                variant="outline"
                onClick={handleUnschedule}
                disabled={updateSchedule.isPending}
              >
                Unschedule
              </Button>
            </>
          ) : (
            <Button
              onClick={handleSchedule}
              disabled={updateSchedule.isPending || !selectedDate}
              className="flex-1"
            >
              <Clock className="h-4 w-4 mr-2" />
              Schedule for {selectedDate || 'Select date'}
            </Button>
          )}
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
