import { useState, useEffect, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { GenerateContentDialog } from './GenerateContentDialog';
import { useContentItems } from '@/hooks/useContentItems';
import { useUpdateContentStatus } from '@/hooks/useUpdateContentStatus';
import { assets } from '@/api/endpoints';
import { ChevronDown, ChevronUp, Check, X, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';

interface BucketItemsProps {
  bucketId: string;
  bucketName: string;
}

interface ContentItem {
  itemId: string;
  variantId: string;
  status: 'generated' | 'approved' | 'rejected' | 'exported';
  platformKey: string;
  postText: string;
  assets: Array<{
    id: string;
    kind: 'image' | 'video';
    uri: string;
    mimeType: string;
  }>;
  providerKey: string;
  model: string;
  inputPrompt: string;
  groupId: string | null;
  createdAt: string;
  updatedAt: string;
}

const platformNames: Record<string, string> = {
  facebook: 'Facebook',
  instagram: 'Instagram',
  linkedin: 'LinkedIn',
};

const platformIcons: Record<string, string> = {
  facebook: 'FB',
  instagram: 'IG',
  linkedin: 'LI',
};

export function BucketItems({ bucketId, bucketName }: BucketItemsProps) {
  const [showGenerateDialog, setShowGenerateDialog] = useState(false);
  const [expandedGroupKey, setExpandedGroupKey] = useState<string | null>(null);
  const [regeneratePrompt, setRegeneratePrompt] = useState<string | null>(null);

  const { data: items = [], isLoading, isError } = useContentItems(bucketId);
  const updateStatus = useUpdateContentStatus();

  // Group items by groupId (or itemId for legacy single items)
  const groupedItems = useMemo(() => {
    const groups = new Map<string, ContentItem[]>();

    items.forEach((item) => {
      const key = item.groupId || item.itemId;
      const existing = groups.get(key) || [];
      existing.push(item);
      groups.set(key, existing);
    });

    // Sort groups by newest first (based on first item's createdAt)
    // Also sort items within groups by platform order: facebook, instagram, linkedin
    const platformOrder = ['facebook', 'instagram', 'linkedin'];
    return Array.from(groups.entries())
      .map(([key, groupItems]) => ({
        key,
        items: groupItems.sort(
          (a, b) => platformOrder.indexOf(a.platformKey) - platformOrder.indexOf(b.platformKey)
        ),
      }))
      .sort((a, b) => {
        const dateA = new Date(a.items[0].createdAt).getTime();
        const dateB = new Date(b.items[0].createdAt).getTime();
        return dateB - dateA; // Newest first
      });
  }, [items]);

  const handleApprove = (itemId: string) => {
    updateStatus.mutate({ campaignId: bucketId, itemId, status: 'approved' });
  };

  const handleReject = (itemId: string) => {
    updateStatus.mutate({ campaignId: bucketId, itemId, status: 'rejected' });
  };

  const handleRegenerate = (originalPrompt: string) => {
    setRegeneratePrompt(originalPrompt);
    setShowGenerateDialog(true);
  };

  const toggleExpand = (groupKey: string) => {
    setExpandedGroupKey(expandedGroupKey === groupKey ? null : groupKey);
  };

  const formatDate = (isoDate: string) => {
    return new Date(isoDate).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  };

  // Get aggregate status for a group
  const getGroupStatus = (groupItems: ContentItem[]): string => {
    const statuses = new Set(groupItems.map((item) => item.status));
    if (statuses.has('generated')) return 'pending review';
    if (statuses.has('rejected') && !statuses.has('approved')) return 'rejected';
    if (statuses.size === 1 && statuses.has('approved')) return 'all approved';
    if (statuses.size === 1 && statuses.has('exported')) return 'exported';
    return 'mixed';
  };

  const getStatusBadgeStyle = (status: string) => {
    switch (status) {
      case 'generated':
      case 'pending review':
        return 'bg-yellow-100 text-yellow-800';
      case 'approved':
      case 'all approved':
        return 'bg-green-100 text-green-800';
      case 'rejected':
        return 'bg-red-100 text-red-800';
      case 'exported':
        return 'bg-blue-100 text-blue-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>{bucketName}</CardTitle>
            <Button
              size="sm"
              onClick={() => {
                setRegeneratePrompt(null);
                setShowGenerateDialog(true);
              }}
            >
              Generate Content
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading && (
            <div className="text-center py-8 text-gray-500">Loading...</div>
          )}

          {isError && (
            <div className="text-center py-12 text-red-500">
              <p>Failed to load content items</p>
            </div>
          )}

          {!isLoading && !isError && groupedItems.length === 0 && (
            <div className="text-center py-12 text-gray-500">
              <p>No content yet</p>
              <p className="text-sm mt-1">Click "Generate Content" to create posts</p>
            </div>
          )}

          {!isLoading && !isError && groupedItems.length > 0 && (
            <div className="space-y-2">
              {groupedItems.map(({ key: groupKey, items: groupItems }) => {
                const isExpanded = expandedGroupKey === groupKey;
                const isGroup = groupItems.length > 1;
                const firstItem = groupItems[0];
                const groupStatus = getGroupStatus(groupItems);

                return (
                  <div
                    key={groupKey}
                    className={`border rounded-lg transition-all ${
                      isExpanded ? 'ring-2 ring-blue-500' : 'hover:border-gray-400'
                    }`}
                  >
                    {/* Collapsed Header - Always Visible */}
                    <div
                      className="flex items-center gap-3 p-3 cursor-pointer"
                      onClick={() => toggleExpand(groupKey)}
                    >
                      {/* Platform badges */}
                      <div className="flex gap-1 shrink-0">
                        {groupItems.map((item) => (
                          <Badge
                            key={item.itemId}
                            variant="outline"
                            className="text-xs"
                          >
                            {platformIcons[item.platformKey] || item.platformKey}
                          </Badge>
                        ))}
                      </div>

                      {/* Status badge */}
                      <Badge
                        variant="secondary"
                        className={cn('shrink-0', getStatusBadgeStyle(groupStatus))}
                      >
                        {groupStatus}
                      </Badge>

                      {/* Text preview */}
                      <span className="text-sm text-gray-700 truncate flex-1">
                        {firstItem.postText.substring(0, 80)}...
                      </span>

                      {/* Date */}
                      <span className="text-xs text-gray-400 shrink-0">
                        {formatDate(firstItem.createdAt)}
                      </span>

                      {/* Expand icon */}
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4 text-gray-400" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-gray-400" />
                      )}
                    </div>

                    {/* Expanded Content */}
                    {isExpanded && (
                      <div className="border-t px-4 py-4 space-y-4 bg-gray-50">
                        {/* Shared Image (show once for group) */}
                        {firstItem.assets && firstItem.assets.length > 0 && (
                          <div>
                            <h4 className="text-xs font-medium text-gray-500 mb-2">
                              {isGroup ? 'Shared Image' : 'Image'}
                            </h4>
                            <ImagePreview uri={firstItem.assets[0].uri} />
                          </div>
                        )}

                        {/* Platform Sections */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          {groupItems.map((item) => (
                            <div
                              key={item.itemId}
                              className="border rounded-lg p-4 bg-white flex flex-col"
                            >
                              {/* Platform header */}
                              <div className="flex items-center justify-between mb-3">
                                <div className="flex items-center gap-2">
                                  <Badge variant="outline">
                                    {platformNames[item.platformKey] || item.platformKey}
                                  </Badge>
                                </div>
                                <Badge
                                  variant="secondary"
                                  className={cn(getStatusBadgeStyle(item.status))}
                                >
                                  {item.status}
                                </Badge>
                              </div>

                              {/* Post Text */}
                              <div className="mb-3 flex-1">
                                <p className="whitespace-pre-wrap text-sm leading-relaxed">
                                  {item.postText}
                                </p>
                              </div>

                              {/* Per-platform Review Actions */}
                              <div className="flex gap-2 pt-3 border-t">
                                {item.status === 'generated' && (
                                  <>
                                    <Button
                                      size="sm"
                                      className="flex-1"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleApprove(item.itemId);
                                      }}
                                      disabled={updateStatus.isPending}
                                    >
                                      <Check className="h-4 w-4 mr-1" /> Approve
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="flex-1"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleReject(item.itemId);
                                      }}
                                      disabled={updateStatus.isPending}
                                    >
                                      <X className="h-4 w-4 mr-1" /> Reject
                                    </Button>
                                  </>
                                )}
                                {item.status === 'approved' && (
                                  <span className="text-sm text-green-600 py-2">
                                    Ready for export
                                  </span>
                                )}
                                {item.status === 'rejected' && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleRegenerate(item.inputPrompt);
                                    }}
                                  >
                                    <RefreshCw className="h-4 w-4 mr-1" /> Regenerate
                                  </Button>
                                )}
                                {item.status === 'exported' && (
                                  <span className="text-sm text-blue-600 py-2">
                                    Exported
                                  </span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* Original Prompt (shared across group) */}
                        <div>
                          <h4 className="text-xs font-medium text-gray-500 mb-1">
                            Original Prompt
                          </h4>
                          <p className="text-sm text-gray-600 bg-white p-2 rounded border">
                            {firstItem.inputPrompt}
                          </p>
                        </div>

                        {/* Metadata */}
                        <div className="flex items-center justify-end text-xs text-gray-500">
                          <span>
                            {isGroup
                              ? `Group: ${groupKey.substring(0, 20)}...`
                              : `ID: ${firstItem.itemId.substring(0, 20)}...`}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <GenerateContentDialog
        campaignId={bucketId}
        campaignName={bucketName}
        open={showGenerateDialog}
        onClose={() => {
          setShowGenerateDialog(false);
          setRegeneratePrompt(null);
        }}
        initialPrompt={regeneratePrompt}
      />
    </>
  );
}

// Image Preview Component
function ImagePreview({ uri }: { uri: string }) {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function fetchSignedUrl() {
      try {
        const { data } = await assets.getSignedUrl(uri);
        if (cancelled) return;

        if (data.ok) {
          setImageUrl(data.url);
        } else {
          setError(data.error);
        }
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Failed to load image');
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    fetchSignedUrl();

    return () => {
      cancelled = true;
    };
  }, [uri]);

  if (loading) {
    return (
      <div className="w-full h-48 bg-gray-200 animate-pulse rounded flex items-center justify-center">
        <span className="text-gray-400">Loading image...</span>
      </div>
    );
  }

  if (error || !imageUrl) {
    return (
      <div className="w-full h-32 bg-gray-100 rounded flex items-center justify-center border">
        <span className="text-gray-400 text-sm">Image unavailable</span>
      </div>
    );
  }

  return (
    <img
      src={imageUrl}
      alt="Generated content"
      className="w-full max-h-80 object-contain rounded border"
    />
  );
}
