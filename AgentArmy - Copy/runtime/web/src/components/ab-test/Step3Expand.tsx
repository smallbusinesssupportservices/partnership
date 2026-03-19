import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Check, Instagram, Linkedin, Facebook } from 'lucide-react';
import type { UiVariant } from '@/api/types';
import { getImageDisplayUrl } from '@/lib/mappers';

interface Step3ExpandProps {
  selectedOption: 'A' | 'B';
  expandedVariants: UiVariant[];
  winningImageUrl?: string;
  onComplete: () => void;
  isSelecting: boolean;
}

function PlatformIcon({ platform }: { platform: string }) {
  switch (platform.toLowerCase()) {
    case 'instagram':
      return <Instagram className="w-5 h-5" />;
    case 'linkedin':
      return <Linkedin className="w-5 h-5" />;
    case 'facebook':
      return <Facebook className="w-5 h-5" />;
    default:
      return null;
  }
}

export function Step3Expand({
  selectedOption,
  expandedVariants,
  winningImageUrl,
  onComplete,
  isSelecting,
}: Step3ExpandProps) {
  const [imageUrl, setImageUrl] = useState<string | undefined>();
  const [imageLoading, setImageLoading] = useState(false);

  useEffect(() => {
    if (winningImageUrl) {
      setImageLoading(true);
      getImageDisplayUrl(winningImageUrl)
        .then(setImageUrl)
        .finally(() => setImageLoading(false));
    }
  }, [winningImageUrl]);

  return (
    <div className="space-y-6">
      <div className="text-center">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-green-100 mb-4">
          <Check className="w-8 h-8 text-green-600" />
        </div>
        <h2 className="text-2xl font-bold text-gray-900">
          Option {selectedOption} Expanded!
        </h2>
        <p className="text-gray-600 mt-2">
          Your content has been adapted for Instagram and LinkedIn
        </p>

        {winningImageUrl && (
          <div className="mt-6 mx-auto max-w-md">
            {imageLoading ? (
              <div className="aspect-video bg-gray-100 rounded-lg flex items-center justify-center">
                <p className="text-gray-500 text-sm">Loading image...</p>
              </div>
            ) : imageUrl ? (
              <img
                src={imageUrl}
                alt={`Winning Option ${selectedOption}`}
                className="w-full h-auto rounded-lg shadow-lg"
              />
            ) : null}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {expandedVariants.map((variant, index) => (
          <Card key={index}>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <PlatformIcon platform={variant.platform} />
                  <CardTitle className="text-base capitalize">
                    {variant.platform}
                  </CardTitle>
                </div>
                <Badge variant="outline">Option {variant.option}</Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="bg-gray-50 p-3 rounded-lg">
                <p className="text-sm text-gray-900 whitespace-pre-wrap">
                  {variant.postText}
                </p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="bg-blue-50 border-blue-200">
        <CardContent className="pt-6">
          <div className="text-center">
            <h3 className="font-semibold text-blue-900">Ready to Lock Winner?</h3>
            <p className="text-sm text-blue-700 mt-1">
              This will set Option {selectedOption} as the winning creative and
              start a 90-day lock period before the next A/B test.
            </p>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-center">
        <Button onClick={onComplete} disabled={isSelecting} size="lg">
          {isSelecting ? 'Locking Winner...' : 'Lock Winner & Complete'}
        </Button>
      </div>
    </div>
  );
}
