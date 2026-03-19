import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { UiVariant } from '@/api/types';
import { getImageDisplayUrl } from '@/lib/mappers';

interface VariantComparisonCardProps {
  variant: UiVariant;
  selected?: boolean;
  onSelect?: () => void;
}

export function VariantComparisonCard({
  variant,
  selected,
  onSelect,
}: VariantComparisonCardProps) {
  const [imageUrl, setImageUrl] = useState<string | undefined>();
  const [imageLoading, setImageLoading] = useState(false);
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    if (variant.imageUrl) {
      setImageLoading(true);
      setImageError(false);
      getImageDisplayUrl(variant.imageUrl)
        .then((url) => {
          setImageUrl(url);
          if (!url) setImageError(true);
        })
        .catch(() => setImageError(true))
        .finally(() => setImageLoading(false));
    }
  }, [variant.imageUrl]);

  return (
    <Card
      className={cn(
        'cursor-pointer transition-all',
        selected ? 'ring-2 ring-blue-600' : 'hover:shadow-lg'
      )}
      onClick={onSelect}
    >
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg">Option {variant.option}</CardTitle>
          {selected && <Badge>Selected</Badge>}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {variant.imageUrl ? (
          <div className="bg-gray-100 rounded-lg flex items-center justify-center overflow-hidden min-h-48 max-h-80">
            {imageLoading ? (
              <p className="text-gray-500 text-sm">Loading image...</p>
            ) : imageError ? (
              <p className="text-gray-500 text-sm">Failed to load image</p>
            ) : imageUrl ? (
              <img
                src={imageUrl}
                alt={`Option ${variant.option}`}
                className="w-full h-auto max-h-80 object-contain"
              />
            ) : (
              <p className="text-gray-500 text-sm">No image available</p>
            )}
          </div>
        ) : (
          <div className="bg-gray-100 rounded-lg flex items-center justify-center min-h-48">
            <p className="text-gray-500 text-sm">No image</p>
          </div>
        )}

        <div className="bg-gray-50 p-4 rounded-lg">
          <p className="text-sm text-gray-900 whitespace-pre-wrap">
            {variant.postText}
          </p>
        </div>

        <Badge variant="outline" className="text-xs">
          {variant.platform}
        </Badge>
      </CardContent>
    </Card>
  );
}
