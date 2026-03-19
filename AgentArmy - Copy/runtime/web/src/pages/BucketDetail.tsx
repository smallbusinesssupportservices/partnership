import { useParams, useNavigate } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { useBucket } from '@/hooks/useBucket';
import { useBusinessProfile } from '@/hooks/useBusinessProfile';
import { BucketHeader } from '@/components/buckets/BucketHeader';
import { CreativeLockCard } from '@/components/buckets/CreativeLockCard';
import { BusinessProfileCard } from '@/components/buckets/BusinessProfileCard';
import { Button } from '@/components/ui/button';

export function BucketDetail() {
  const { bucketId } = useParams<{ bucketId: string }>();
  const navigate = useNavigate();
  const { data: bucket, isLoading: bucketLoading, error: bucketError } = useBucket(bucketId!);
  const { data: profile, isLoading: profileLoading } = useBusinessProfile(bucket?.businessProfileId || '');

  // Can start A/B test if no lock exists, or if the retest date has passed
  const canStartTest =
    !bucket?.creativeModelLock ||
    (bucket?.nextRetestAt && new Date(bucket.nextRetestAt) < new Date());

  if (bucketLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-gray-500">Loading bucket...</p>
      </div>
    );
  }

  if (bucketError || !bucket) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-red-500">Error loading bucket</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <BucketHeader bucket={bucket} />

      {canStartTest && (
        <Button
          onClick={() => {
            const retestId = `rt_${Date.now()}`;
            navigate(`/buckets/${bucketId}/ab-test/${retestId}`);
          }}
        >
          <Sparkles className="w-4 h-4 mr-2" />
          Start A/B Test
        </Button>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <CreativeLockCard bucket={bucket} />

        {profileLoading ? (
          <div className="flex items-center justify-center">
            <p className="text-gray-500">Loading profile...</p>
          </div>
        ) : profile ? (
          <BusinessProfileCard profile={profile} />
        ) : null}
      </div>
    </div>
  );
}
