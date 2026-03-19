import { Badge } from '@/components/ui/badge';
import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { Bucket } from '@/api/types';

interface BucketHeaderProps {
  bucket: Bucket;
}

export function BucketHeader({ bucket }: BucketHeaderProps) {
  const navigate = useNavigate();

  return (
    <div className="space-y-4">
      <button
        onClick={() => navigate('/buckets')}
        className="flex items-center text-sm text-gray-600 hover:text-gray-900"
      >
        <ArrowLeft className="w-4 h-4 mr-1" />
        Back to Buckets
      </button>

      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">{bucket.name}</h1>
          {bucket.objective && (
            <p className="mt-2 text-gray-600">{bucket.objective}</p>
          )}
        </div>
        <Badge variant={bucket.status === 'active' ? 'default' : 'secondary'}>
          {bucket.status}
        </Badge>
      </div>
    </div>
  );
}
