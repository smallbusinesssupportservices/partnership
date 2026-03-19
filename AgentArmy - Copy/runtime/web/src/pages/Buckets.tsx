import { useBuckets } from '@/hooks/useBuckets';
import { BucketCard } from '@/components/buckets/BucketCard';
import { CreateBucketDialog } from '@/components/buckets/CreateBucketDialog';

export function Buckets() {
  const { data: buckets, isLoading, error } = useBuckets();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-gray-500">Loading buckets...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-red-500">Error loading buckets: {error.message}</p>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-bold text-gray-900">Buckets</h1>
        <CreateBucketDialog />
      </div>

      {buckets && buckets.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {buckets.map((bucket) => (
            <BucketCard key={bucket.id} bucket={bucket} />
          ))}
        </div>
      ) : (
        <p className="text-gray-500">No buckets found.</p>
      )}
    </div>
  );
}
