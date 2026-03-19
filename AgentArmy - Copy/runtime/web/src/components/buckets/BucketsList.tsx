import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { Campaign } from '@/api/types';

interface BucketsListProps {
  buckets: Campaign[];
  selectedBucketId?: string;
  onSelectBucket: (bucketId: string) => void;
}

export function BucketsList({ buckets, selectedBucketId, onSelectBucket }: BucketsListProps) {
  if (buckets.length === 0) {
    return (
      <div className="text-center py-8 text-gray-500">
        <p className="text-sm">No buckets yet</p>
        <p className="text-xs mt-1">Create your first bucket to get started</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {buckets.map((bucket) => (
        <Card
          key={bucket.id}
          className={`cursor-pointer transition-colors hover:bg-gray-50 ${
            selectedBucketId === bucket.id ? 'border-blue-500 bg-blue-50' : ''
          }`}
          onClick={() => onSelectBucket(bucket.id)}
        >
          <CardHeader className="pb-2 pt-3 px-3">
            <CardTitle className="text-sm font-medium">{bucket.name}</CardTitle>
          </CardHeader>
          <CardContent className="pb-3 px-3">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant={bucket.status === 'active' ? 'default' : 'secondary'} className="text-xs">
                {bucket.status}
              </Badge>
              {bucket.creativeModelLock && (
                <Badge variant="outline" className="text-xs">
                  {bucket.creativeModelLock.choice}
                </Badge>
              )}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
