import { Navigate } from 'react-router-dom';
import { useBusinessProfiles } from '@/hooks/useBusinessProfiles';
import { useBuckets } from '@/hooks/useBuckets';
import { useContentSummary } from '@/hooks/useContentSummary';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Users, Megaphone, Inbox } from 'lucide-react';

export function Dashboard() {
  const { data: profiles, isLoading, isFetching } = useBusinessProfiles();
  const { data: buckets } = useBuckets();
  const { data: contentSummary } = useContentSummary();

  // Redirect first-time users to onboarding wizard.
  // Wait for any in-flight refetch to settle before deciding — otherwise
  // stale cached data ([]) causes a redirect loop after profile creation.
  if (isLoading || isFetching) {
    return null;
  }
  if (profiles && profiles.length === 0) {
    return <Navigate to="/onboarding" replace />;
  }

  return (
    <div>
      <h1 className="text-3xl font-bold text-gray-900 mb-6">Dashboard</h1>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Business Profiles</CardTitle>
            <Users className="h-4 w-4 text-gray-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{profiles?.length ?? 0}</div>
            <p className="text-xs text-gray-500">Active clients</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Buckets</CardTitle>
            <Megaphone className="h-4 w-4 text-gray-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{buckets?.length ?? 0}</div>
            <p className="text-xs text-gray-500">Active buckets</p>
          </CardContent>
        </Card>

        {/* Review Queue Card */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Review Queue</CardTitle>
            <Inbox className="h-4 w-4 text-gray-500" />
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="flex items-center justify-between p-2 bg-yellow-50 rounded border border-yellow-200">
                <div>
                  <p className="text-sm font-medium">Ready for Review</p>
                  <p className="text-xs text-gray-500">Content generated</p>
                </div>
                <span className="text-xl font-bold text-yellow-600">
                  {contentSummary?.generated ?? 0}
                </span>
              </div>

              <div className="flex items-center justify-between p-2 bg-green-50 rounded border border-green-200">
                <div>
                  <p className="text-sm font-medium">Approved</p>
                  <p className="text-xs text-gray-500">Ready for export</p>
                </div>
                <span className="text-xl font-bold text-green-600">
                  {contentSummary?.approved ?? 0}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
