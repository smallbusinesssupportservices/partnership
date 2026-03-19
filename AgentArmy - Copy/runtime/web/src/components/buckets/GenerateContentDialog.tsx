import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useGenerateContent } from '@/hooks/useGenerateContent';

interface GenerateContentDialogProps {
  campaignId: string;
  campaignName: string;
  open: boolean;
  onClose: () => void;
  initialPrompt?: string | null;
}

type Platform = 'facebook' | 'instagram' | 'linkedin';
const ALL_PLATFORMS: Platform[] = ['facebook', 'instagram', 'linkedin'];

const platformLabels: Record<Platform, string> = {
  facebook: 'Facebook',
  instagram: 'Instagram',
  linkedin: 'LinkedIn',
};

export function GenerateContentDialog({
  campaignId,
  campaignName,
  open,
  onClose,
  initialPrompt = null,
}: GenerateContentDialogProps) {
  const [platforms, setPlatforms] = useState<Platform[]>([...ALL_PLATFORMS]);
  const [inputPrompt, setInputPrompt] = useState('');
  const [imagePrompt, setImagePrompt] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Pre-fill prompt when regenerating
  useEffect(() => {
    if (open && initialPrompt) {
      setInputPrompt(initialPrompt);
    }
  }, [open, initialPrompt]);

  // Reset platforms when dialog opens
  useEffect(() => {
    if (open) {
      setPlatforms([...ALL_PLATFORMS]);
    }
  }, [open]);

  const generateMutation = useGenerateContent();

  const togglePlatform = (platform: Platform) => {
    setPlatforms((prev) => {
      if (prev.includes(platform)) {
        // Don't allow unchecking if it's the last one
        if (prev.length === 1) return prev;
        return prev.filter((p) => p !== platform);
      }
      return [...prev, platform];
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMessage('');

    if (!inputPrompt.trim() || platforms.length === 0) return;

    try {
      const result = await generateMutation.mutateAsync({
        campaignId,
        data: {
          inputPrompt,
          imagePrompt: imagePrompt.trim() || undefined,
          // Only include platforms if not all 3 are selected
          platforms: platforms.length === ALL_PLATFORMS.length ? undefined : platforms,
        },
      });

      const platformCount = result.items.length;
      setSuccessMessage(
        `Generated ${platformCount} content item${platformCount > 1 ? 's' : ''}! Provider: ${result.lockedProvider.provider}`
      );

      setTimeout(() => {
        setInputPrompt('');
        setImagePrompt('');
        setSuccessMessage('');
        setPlatforms([...ALL_PLATFORMS]);
        onClose();
      }, 1500);
    } catch (error) {
      console.error('Generation failed:', error);
    }
  };

  const handleClose = () => {
    if (!generateMutation.isPending) {
      setInputPrompt('');
      setImagePrompt('');
      setSuccessMessage('');
      setPlatforms([...ALL_PLATFORMS]);
      generateMutation.reset();
      onClose();
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {initialPrompt ? 'Regenerate Content' : `Generate Content for ${campaignName}`}
          </DialogTitle>
          {initialPrompt && (
            <p className="text-sm text-muted-foreground">
              Edit the prompt below or generate as-is.
            </p>
          )}
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label>Platforms</Label>
            <div className="flex gap-6 mt-2">
              {ALL_PLATFORMS.map((platform) => (
                <label
                  key={platform}
                  className="flex items-center gap-2 cursor-pointer select-none"
                >
                  <input
                    type="checkbox"
                    checked={platforms.includes(platform)}
                    onChange={() => togglePlatform(platform)}
                    disabled={
                      generateMutation.isPending ||
                      (platforms.length === 1 && platforms.includes(platform))
                    }
                    className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  />
                  <span className="text-sm">{platformLabels[platform]}</span>
                </label>
              ))}
            </div>
            <p className="text-xs text-gray-500 mt-1">
              Content will be tailored for each selected platform
            </p>
          </div>

          <div>
            <Label htmlFor="inputPrompt">What should this post be about? *</Label>
            <Textarea
              id="inputPrompt"
              value={inputPrompt}
              onChange={(e) => setInputPrompt(e.target.value)}
              placeholder="E.g., Post about the importance of HVAC maintenance before summer"
              rows={4}
              required
              disabled={generateMutation.isPending}
            />
          </div>

          <div>
            <Label htmlFor="imagePrompt">Image Description (optional)</Label>
            <Input
              id="imagePrompt"
              value={imagePrompt}
              onChange={(e) => setImagePrompt(e.target.value)}
              placeholder="E.g., Professional HVAC technician working on AC unit"
              disabled={generateMutation.isPending}
            />
            <p className="text-xs text-gray-500 mt-1">
              One image will be generated and shared across all platforms
            </p>
          </div>

          {successMessage && (
            <div className="p-3 bg-green-50 border border-green-200 rounded text-sm text-green-700">
              {successMessage}
            </div>
          )}

          {generateMutation.isError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded text-sm text-red-700">
              <strong>Error:</strong>{' '}
              {generateMutation.error instanceof Error
                ? generateMutation.error.message
                : 'Generation failed'}
              <p className="text-xs mt-1 text-red-600">
                If this bucket hasn't had an A/B test yet, you need to run one first to lock a provider.
              </p>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={generateMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={generateMutation.isPending || !inputPrompt.trim() || platforms.length === 0}
            >
              {generateMutation.isPending
                ? 'Generating...'
                : `Generate ${platforms.length} Post${platforms.length > 1 ? 's' : ''}`}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
