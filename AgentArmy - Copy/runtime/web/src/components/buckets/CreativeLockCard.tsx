import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { format, formatDistanceToNow } from 'date-fns';
import { Lock } from 'lucide-react';
import type { Bucket } from '@/api/types';

interface CreativeLockCardProps {
  bucket: Bucket;
}

export function CreativeLockCard({ bucket }: CreativeLockCardProps) {
  const hasLock = !!bucket.creativeModelLock;

  if (!hasLock) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center text-lg">
            <Lock className="w-5 h-5 mr-2" />
            Creative Status
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-gray-500">No creative variant selected yet</p>
          <p className="text-sm text-gray-400 mt-2">
            Start an A/B test to select a winning creative variant
          </p>
        </CardContent>
      </Card>
    );
  }

  const lock = bucket.creativeModelLock!;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center text-lg">
          <Lock className="w-5 h-5 mr-2" />
          Creative Lock
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-gray-700">Selected Variant:</span>
          <Badge variant="default">Option {lock.choice}</Badge>
        </div>

        <Separator />

        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-gray-600">Locked On:</span>
            <span className="font-medium">{format(new Date(lock.chosenAt), 'MMM d, yyyy')}</span>
          </div>

          {bucket.nextRetestAt && (
            <>
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Next Retest:</span>
                <span className="font-medium">{format(new Date(bucket.nextRetestAt), 'MMM d, yyyy')}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Time Until Retest:</span>
                <span className="font-medium text-blue-600">
                  {formatDistanceToNow(new Date(bucket.nextRetestAt), { addSuffix: true })}
                </span>
              </div>
            </>
          )}
        </div>

        <Separator />

        <p className="text-xs text-gray-400">
          The 90-day creative lock ensures consistent messaging. A new A/B test can be run after the retest date.
        </p>
      </CardContent>
    </Card>
  );
}
