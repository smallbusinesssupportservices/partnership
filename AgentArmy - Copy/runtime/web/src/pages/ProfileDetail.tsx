import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Pencil, Trash2, Plus, DollarSign } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useBusinessProfile } from '@/hooks/useBusinessProfile';
import { useDeleteProfile } from '@/hooks/useDeleteProfile';
import { useBuckets } from '@/hooks/useBuckets';
import { CreateProfileDialog } from '@/components/profiles/CreateProfileDialog';
import { BucketsList } from '@/components/buckets/BucketsList';
import { BucketItems } from '@/components/buckets/BucketItems';
import { CreateBucketDialog } from '@/components/buckets/CreateBucketDialog';
import { CalendarWeekView } from '@/components/calendar/CalendarWeekView';
import { ContentDetailDrawer } from '@/components/calendar/ContentDetailDrawer';
import { ExportDialog } from '@/components/calendar/ExportDialog';
import { useState } from 'react';
import type { ContentItem } from '@/api/types';
import { useContentSummary } from '@/hooks/useContentSummary';
import { useProfileUsage } from '@/hooks/useProfileUsage';

export function ProfileDetail() {
  const { profileId } = useParams<{ profileId: string }>();
  const navigate = useNavigate();
  const { data: profile, isLoading, error } = useBusinessProfile(profileId!);
  const deleteMutation = useDeleteProfile();
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedBucketId, setSelectedBucketId] = useState<string | undefined>();
  const [selectedContentItem, setSelectedContentItem] = useState<ContentItem | null>(null);
  const [createBucketOpen, setCreateBucketOpen] = useState(false);
  const { data: allBuckets = [] } = useBuckets();
  const profileBuckets = allBuckets.filter((b) => b.businessProfileId === profileId);
  const { data: contentSummary } = useContentSummary();
  const { data: usageData, isLoading: usageLoading } = useProfileUsage(profileId!);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-gray-500">Loading profile...</p>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-red-500">Error loading profile</p>
      </div>
    );
  }

  const handleDelete = async () => {
    await deleteMutation.mutateAsync(profile.id);
    navigate('/profiles');
  };

  // Check if profile has visual brand guidelines
  const hasVisualGuidelines = profile.visualBrandGuidelines && (
    profile.visualBrandGuidelines.primaryColor ||
    profile.visualBrandGuidelines.secondaryColor ||
    profile.visualBrandGuidelines.accentColors?.length ||
    profile.visualBrandGuidelines.visualStyle ||
    profile.visualBrandGuidelines.photographyStyle ||
    profile.visualBrandGuidelines.mustInclude?.length ||
    profile.visualBrandGuidelines.mustAvoid?.length
  );

  return (
    <div className="space-y-6">
      {/* Header - Outside Tabs */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="sm" onClick={() => navigate('/profiles')}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Button>
          <div>
            <h1 className="text-2xl font-bold">{profile.name}</h1>
            <div className="flex items-center gap-2 mt-1">
              <Badge variant="outline">{profile.industry}</Badge>
              <Badge variant={profile.status === 'active' ? 'default' : 'secondary'}>
                {profile.status}
              </Badge>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => setEditDialogOpen(true)}>
            <Pencil className="w-4 h-4 mr-2" />
            Edit
          </Button>
          <Button variant="destructive" onClick={() => setDeleteDialogOpen(true)}>
            <Trash2 className="w-4 h-4 mr-2" />
            Delete
          </Button>
        </div>
      </div>

      {/* Tabbed Content */}
      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="buckets">Buckets</TabsTrigger>
          <TabsTrigger value="calendar">Calendar</TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-6">
          {/* Content Review Summary */}
          <div className="grid grid-cols-3 gap-4">
            <Card>
              <CardContent className="pt-6">
                <div className="text-2xl font-bold text-yellow-600">
                  {contentSummary?.generated || 0}
                </div>
                <p className="text-sm text-muted-foreground">Ready for Review</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="text-2xl font-bold text-green-600">
                  {contentSummary?.approved || 0}
                </div>
                <p className="text-sm text-muted-foreground">Approved</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="text-2xl font-bold text-red-600">
                  {contentSummary?.rejected || 0}
                </div>
                <p className="text-sm text-muted-foreground">Rejected</p>
              </CardContent>
            </Card>
          </div>

          {/* AI Usage This Month */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <DollarSign className="h-4 w-4" />
                AI Usage This Month
              </CardTitle>
              {usageData?.lastUpdated && (
                <p className="text-xs text-muted-foreground">
                  Last updated: {new Date(usageData.lastUpdated).toLocaleString()}
                </p>
              )}
            </CardHeader>
            <CardContent>
              {usageLoading ? (
                <p className="text-gray-500">Loading usage data...</p>
              ) : usageData ? (
                <div className="space-y-4">
                  {/* Summary Stats */}
                  <div className="grid grid-cols-4 gap-4">
                    <div className="text-center p-3 bg-gray-50 rounded-lg">
                      <div className="text-2xl font-bold text-blue-600">
                        {usageData.textInputTokens.toLocaleString()}
                      </div>
                      <p className="text-xs text-muted-foreground">Input Tokens</p>
                    </div>
                    <div className="text-center p-3 bg-gray-50 rounded-lg">
                      <div className="text-2xl font-bold text-green-600">
                        {usageData.textOutputTokens.toLocaleString()}
                      </div>
                      <p className="text-xs text-muted-foreground">Output Tokens</p>
                    </div>
                    <div className="text-center p-3 bg-gray-50 rounded-lg">
                      <div className="text-2xl font-bold text-purple-600">
                        {usageData.imagesGenerated}
                      </div>
                      <p className="text-xs text-muted-foreground">Images</p>
                    </div>
                    <div className="text-center p-3 bg-gray-50 rounded-lg">
                      <div className="text-2xl font-bold text-amber-600">
                        ${usageData.estimatedCostUsd.toFixed(2)}
                      </div>
                      <p className="text-xs text-muted-foreground">Est. Cost</p>
                    </div>
                  </div>

                  {/* Provider Breakdown */}
                  {Object.keys(usageData.providers).length > 0 && (
                    <div>
                      <h4 className="text-sm font-medium text-gray-500 mb-2">By Provider</h4>
                      <div className="space-y-2">
                        {Object.entries(usageData.providers).map(([provider, data]) => (
                          <div
                            key={provider}
                            className="flex items-center justify-between text-sm border-b pb-2"
                          >
                            <span className="capitalize font-medium">{provider}</span>
                            <div className="flex gap-4 text-muted-foreground">
                              <span>{data.textInputTokens.toLocaleString()} in</span>
                              <span>{data.textOutputTokens.toLocaleString()} out</span>
                              <span>{data.images} img</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Disclaimer */}
                  <p className="text-xs text-muted-foreground italic">
                    * Estimated based on standard API pricing. Actual costs may vary.
                  </p>
                </div>
              ) : (
                <p className="text-gray-500">No usage data yet</p>
              )}
            </CardContent>
          </Card>

          {/* Description */}
          <Card>
            <CardHeader>
              <CardTitle>Description</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-gray-700">{profile.description || 'No description'}</p>
            </CardContent>
          </Card>

          {/* Brand Voice - Horizontal Layout */}
          <Card>
            <CardHeader>
              <CardTitle>Brand Voice</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <h4 className="text-sm font-medium text-gray-500 mb-2">Tone</h4>
                  <p className="text-gray-900">{profile.brandVoice?.tone || 'Not specified'}</p>
                </div>
                <div>
                  <h4 className="text-sm font-medium text-gray-500 mb-2">Traits</h4>
                  {profile.brandVoice?.traits && profile.brandVoice.traits.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {profile.brandVoice.traits.map((trait, i) => (
                        <Badge key={i} variant="secondary">{trait}</Badge>
                      ))}
                    </div>
                  ) : (
                    <p className="text-gray-400">None specified</p>
                  )}
                </div>
                <div>
                  <h4 className="text-sm font-medium text-gray-500 mb-2">Avoid</h4>
                  {profile.brandVoice?.avoid && profile.brandVoice.avoid.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {profile.brandVoice.avoid.map((item, i) => (
                        <Badge key={i} variant="outline" className="text-red-600 border-red-200">
                          {item}
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <p className="text-gray-400">None specified</p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Visual Brand Guidelines */}
          {hasVisualGuidelines && (
            <Card>
              <CardHeader>
                <CardTitle>Visual Brand Guidelines</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Colors Row */}
                {(profile.visualBrandGuidelines?.primaryColor ||
                  profile.visualBrandGuidelines?.secondaryColor ||
                  profile.visualBrandGuidelines?.accentColors?.length) && (
                  <div>
                    <h4 className="text-sm font-medium text-gray-500 mb-3">Brand Colors</h4>
                    <div className="flex flex-wrap gap-4">
                      {profile.visualBrandGuidelines?.primaryColor && (
                        <div className="flex items-center gap-2">
                          <div
                            className="w-8 h-8 rounded border shadow-sm"
                            style={{ backgroundColor: profile.visualBrandGuidelines.primaryColor }}
                          />
                          <div>
                            <p className="text-xs text-gray-500">Primary</p>
                            <p className="text-sm font-mono">{profile.visualBrandGuidelines.primaryColor}</p>
                          </div>
                        </div>
                      )}
                      {profile.visualBrandGuidelines?.secondaryColor && (
                        <div className="flex items-center gap-2">
                          <div
                            className="w-8 h-8 rounded border shadow-sm"
                            style={{ backgroundColor: profile.visualBrandGuidelines.secondaryColor }}
                          />
                          <div>
                            <p className="text-xs text-gray-500">Secondary</p>
                            <p className="text-sm font-mono">{profile.visualBrandGuidelines.secondaryColor}</p>
                          </div>
                        </div>
                      )}
                      {profile.visualBrandGuidelines?.accentColors?.map((color, i) => (
                        <div key={i} className="flex items-center gap-2">
                          <div
                            className="w-8 h-8 rounded border shadow-sm"
                            style={{ backgroundColor: color }}
                          />
                          <div>
                            <p className="text-xs text-gray-500">Accent {i + 1}</p>
                            <p className="text-sm font-mono">{color}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Styles Row */}
                {(profile.visualBrandGuidelines?.visualStyle || profile.visualBrandGuidelines?.photographyStyle) && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {profile.visualBrandGuidelines?.visualStyle && (
                      <div>
                        <h4 className="text-sm font-medium text-gray-500 mb-2">Visual Style</h4>
                        <Badge variant="outline" className="capitalize">
                          {profile.visualBrandGuidelines.visualStyle}
                        </Badge>
                      </div>
                    )}
                    {profile.visualBrandGuidelines?.photographyStyle && (
                      <div>
                        <h4 className="text-sm font-medium text-gray-500 mb-2">Photography Style</h4>
                        <Badge variant="outline" className="capitalize">
                          {profile.visualBrandGuidelines.photographyStyle}
                        </Badge>
                      </div>
                    )}
                  </div>
                )}

                {/* Content Guidelines Row */}
                {(profile.visualBrandGuidelines?.mustInclude?.length || profile.visualBrandGuidelines?.mustAvoid?.length) && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {profile.visualBrandGuidelines?.mustInclude && profile.visualBrandGuidelines.mustInclude.length > 0 && (
                      <div>
                        <h4 className="text-sm font-medium text-gray-500 mb-2">Must Include</h4>
                        <div className="flex flex-wrap gap-2">
                          {profile.visualBrandGuidelines.mustInclude.map((item, i) => (
                            <Badge key={i} variant="secondary" className="text-green-700 bg-green-50">
                              {item}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}
                    {profile.visualBrandGuidelines?.mustAvoid && profile.visualBrandGuidelines.mustAvoid.length > 0 && (
                      <div>
                        <h4 className="text-sm font-medium text-gray-500 mb-2">Must Avoid</h4>
                        <div className="flex flex-wrap gap-2">
                          {profile.visualBrandGuidelines.mustAvoid.map((item, i) => (
                            <Badge key={i} variant="outline" className="text-red-600 border-red-200">
                              {item}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Target Audiences */}
          {profile.targetAudiences && profile.targetAudiences.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Target Audiences</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {profile.targetAudiences.map((audience, i) => (
                    <div key={i} className="border-l-2 border-blue-500 pl-4">
                      <h4 className="font-medium">{audience.name}</h4>
                      <p className="text-sm text-gray-600">{audience.description}</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Buckets Tab - Split Layout */}
        <TabsContent value="buckets">
          <div className="grid grid-cols-12 gap-6">
            {/* Left Panel - Bucket List */}
            <div className="col-span-3">
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm font-medium">Buckets</CardTitle>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCreateBucketOpen(true)}
                    >
                      <Plus className="h-4 w-4 mr-1" />
                      New
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="pt-0">
                  <BucketsList
                    buckets={profileBuckets}
                    selectedBucketId={selectedBucketId}
                    onSelectBucket={setSelectedBucketId}
                  />
                </CardContent>
              </Card>
            </div>

            {/* Center Panel - Items Table */}
            <div className="col-span-9">
              {selectedBucketId ? (
                <BucketItems
                  bucketId={selectedBucketId}
                  bucketName={profileBuckets.find(b => b.id === selectedBucketId)?.name || ''}
                />
              ) : (
                <Card>
                  <CardContent className="text-center py-12 text-gray-500">
                    <p>Select a bucket to view items</p>
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        </TabsContent>

        {/* Calendar Tab */}
        <TabsContent value="calendar" className="space-y-4">
          {/* Calendar Header with Export Button */}
          <div className="flex items-center justify-between px-4">
            <h3 className="text-lg font-medium">Content Calendar</h3>
            <ExportDialog profileId={profileId!} profileName={profile.name} />
          </div>
          <div className="p-4">
            <CalendarWeekView
              profileId={profileId!}
              onItemClick={(item) => setSelectedContentItem(item)}
            />
          </div>
          <ContentDetailDrawer
            item={selectedContentItem}
            open={selectedContentItem !== null}
            onOpenChange={(open) => {
              if (!open) setSelectedContentItem(null);
            }}
          />
        </TabsContent>
      </Tabs>

      {/* Edit Dialog */}
      <CreateProfileDialog
        profileToEdit={profile}
        open={editDialogOpen}
        onOpenChange={setEditDialogOpen}
      />

      {/* Create Bucket Dialog */}
      <CreateBucketDialog
        open={createBucketOpen}
        onOpenChange={setCreateBucketOpen}
        defaultProfileId={profileId}
      />

      {/* Delete Confirmation */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Business Profile</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{profile.name}"? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-red-600 hover:bg-red-700"
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? 'Deleting...' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
