import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Plus, Loader2, ArrowLeft, ArrowRight } from 'lucide-react';
import { useCreateBucket } from '@/hooks/useCreateBucket';
import { useUpdateBucket } from '@/hooks/useUpdateBucket';
import { useGenerateCreative } from '@/hooks/useGenerateCreative';
import { useBusinessProfiles } from '@/hooks/useBusinessProfiles';
import { useAuth } from '@/contexts/AuthContext';
import type { Bucket } from '@/api/types';

interface CreateBucketDialogProps {
  bucketToEdit?: Bucket;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  trigger?: React.ReactNode;
  defaultProfileId?: string;
}

export function CreateBucketDialog({
  bucketToEdit,
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
  trigger,
  defaultProfileId,
}: CreateBucketDialogProps) {
  const navigate = useNavigate();
  const { tenantId } = useAuth();
  const [internalOpen, setInternalOpen] = useState(false);
  const createMutation = useCreateBucket();
  const updateMutation = useUpdateBucket();
  const generateMutation = useGenerateCreative();
  const { data: profiles, isLoading: profilesLoading } = useBusinessProfiles();

  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : internalOpen;
  const setOpen = isControlled ? controlledOnOpenChange! : setInternalOpen;

  const isEditMode = !!bucketToEdit;

  // Step navigation (only used in create mode)
  const [step, setStep] = useState<1 | 2>(1);

  // Step 1: Bucket details
  const [name, setName] = useState('');
  const [objective, setObjective] = useState('');
  const [businessProfileId, setBusinessProfileId] = useState(defaultProfileId || '');

  // Step 2: A/B test prompts
  const [inputPrompt, setInputPrompt] = useState('');
  const [imagePrompt, setImagePrompt] = useState('');

  // Generation state
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [createdBucketId, setCreatedBucketId] = useState<string | null>(null);

  // Pre-fill form when editing OR when defaultProfileId changes
  useEffect(() => {
    if (bucketToEdit && open) {
      setName(bucketToEdit.name || '');
      setObjective(bucketToEdit.objective || '');
      setBusinessProfileId(bucketToEdit.businessProfileId || '');
    } else if (!bucketToEdit && defaultProfileId && open) {
      setBusinessProfileId(defaultProfileId);
    }
  }, [bucketToEdit, open, defaultProfileId]);

  const resetForm = () => {
    setName('');
    setObjective('');
    setBusinessProfileId(defaultProfileId || '');
    setInputPrompt('');
    setImagePrompt('');
    setStep(1);
    setGenerationError(null);
    setCreatedBucketId(null);
    setIsGenerating(false);
  };

  // Handle dialog close - prevent closing while generating
  const handleOpenChange = (newOpen: boolean) => {
    if (!newOpen && isGenerating) {
      return; // Don't allow closing while generating
    }
    if (!newOpen) {
      resetForm();
    }
    setOpen(newOpen);
  };

  // Edit mode submit handler (unchanged behavior)
  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateMutation.mutateAsync({
      bucketId: bucketToEdit!.id,
      data: {
        name,
        objective,
        businessProfileId,
      },
    });
    setOpen(false);
  };

  // Create mode: Step 1 → Step 2
  const handleNext = (e: React.FormEvent) => {
    e.preventDefault();
    setStep(2);
  };

  // Create mode: Full creation with A/B generation
  const handleCreateAndGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerationError(null);
    setIsGenerating(true);

    try {
      // Create bucket (skip if retrying after partial success)
      let bucketId = createdBucketId;
      if (!bucketId) {
        bucketId = `b_${Date.now()}`;
        const now = new Date().toISOString();

        await createMutation.mutateAsync({
          id: bucketId,
          tenantId: tenantId!,
          name,
          objective,
          businessProfileId,
          status: 'active',
          createdAt: now,
          updatedAt: now,
        });
        setCreatedBucketId(bucketId);
      }

      // Generate A/B variants
      const retestId = `rt_${Date.now()}`;
      await generateMutation.mutateAsync({
        bucketId,
        retestId,
        data: {
          platformKey: 'facebook',
          inputPrompt,
          imagePrompt: imagePrompt || inputPrompt,
        },
      });

      // Success - navigate to review
      setOpen(false);
      resetForm();
      navigate(`/buckets/${bucketId}/ab-test/${retestId}`);
    } catch (error) {
      setGenerationError(
        error instanceof Error ? error.message : 'Failed to generate A/B variants'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  // Validation
  const isStep1Valid = name.trim() && businessProfileId;
  const isStep2Valid = inputPrompt.trim();

  // Step indicator for create mode
  const StepIndicator = () => (
    <div className="flex items-center gap-2 text-sm text-muted-foreground">
      <span>Step {step} of 2</span>
      <div className="flex gap-1">
        <div className={`h-1.5 w-6 rounded-full ${step >= 1 ? 'bg-primary' : 'bg-muted'}`} />
        <div className={`h-1.5 w-6 rounded-full ${step >= 2 ? 'bg-primary' : 'bg-muted'}`} />
      </div>
    </div>
  );

  const dialogContent = (
    <DialogContent className="max-w-lg">
      <DialogHeader>
        <DialogTitle>
          {isEditMode
            ? 'Edit Bucket'
            : step === 1
            ? 'Create Bucket'
            : 'Set Up A/B Test'}
        </DialogTitle>
        {!isEditMode && (
          <DialogDescription>
            {step === 1 ? (
              <StepIndicator />
            ) : (
              <StepIndicator />
            )}
          </DialogDescription>
        )}
      </DialogHeader>

      {/* Edit Mode - Single Step Form */}
      {isEditMode && (
        <form onSubmit={handleEditSubmit} className="space-y-4">
          <div>
            <Label htmlFor="name">Bucket Name *</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Summer Sale 2026"
              required
            />
          </div>

          <div>
            <Label htmlFor="objective">Objective</Label>
            <Textarea
              id="objective"
              value={objective}
              onChange={(e) => setObjective(e.target.value)}
              placeholder="What are you trying to achieve with this bucket?"
              rows={3}
            />
          </div>

          <div>
            <Label htmlFor="businessProfile">Business Profile *</Label>
            <Select
              value={businessProfileId}
              onValueChange={setBusinessProfileId}
            >
              <SelectTrigger id="businessProfile">
                <SelectValue placeholder="Select a business profile" />
              </SelectTrigger>
              <SelectContent>
                {profilesLoading && (
                  <SelectItem value="_loading" disabled>
                    Loading profiles...
                  </SelectItem>
                )}
                {profiles && profiles.length === 0 && (
                  <SelectItem value="_empty" disabled>
                    No profiles available
                  </SelectItem>
                )}
                {profiles?.map((profile) => (
                  <SelectItem key={profile.id} value={profile.id}>
                    {profile.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {updateMutation.isError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-sm text-red-700">
                Error updating bucket: {updateMutation.error?.message || 'Unknown error'}
              </p>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-4 border-t">
            <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={updateMutation.isPending || !businessProfileId}>
              {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </form>
      )}

      {/* Create Mode - Step 1: Bucket Details */}
      {!isEditMode && step === 1 && (
        <form onSubmit={handleNext} className="space-y-4">
          <div>
            <Label htmlFor="name">Bucket Name *</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Summer Sale 2026"
              required
            />
          </div>

          <div>
            <Label htmlFor="objective">Objective (optional)</Label>
            <Textarea
              id="objective"
              value={objective}
              onChange={(e) => setObjective(e.target.value)}
              placeholder="What are you trying to achieve with this bucket?"
              rows={2}
            />
          </div>

          <div>
            <Label htmlFor="businessProfile">Business Profile *</Label>
            <Select
              value={businessProfileId}
              onValueChange={setBusinessProfileId}
            >
              <SelectTrigger id="businessProfile">
                <SelectValue placeholder="Select a business profile" />
              </SelectTrigger>
              <SelectContent>
                {profilesLoading && (
                  <SelectItem value="_loading" disabled>
                    Loading profiles...
                  </SelectItem>
                )}
                {profiles && profiles.length === 0 && (
                  <SelectItem value="_empty" disabled>
                    No profiles available
                  </SelectItem>
                )}
                {profiles?.map((profile) => (
                  <SelectItem key={profile.id} value={profile.id}>
                    {profile.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {profiles && profiles.length === 0 && (
              <p className="text-xs text-amber-600 mt-1">
                Create a business profile first before creating a bucket.
              </p>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t">
            <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={!isStep1Valid || profilesLoading}>
              Next
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </div>
        </form>
      )}

      {/* Create Mode - Step 2: A/B Test Prompts */}
      {!isEditMode && step === 2 && !isGenerating && (
        <form onSubmit={handleCreateAndGenerate} className="space-y-4">
          <div>
            <Label htmlFor="inputPrompt">What do you want to promote? *</Label>
            <Textarea
              id="inputPrompt"
              value={inputPrompt}
              onChange={(e) => setInputPrompt(e.target.value)}
              placeholder="e.g., Summer AC maintenance special - 20% off tune-ups for new customers"
              rows={3}
              required
            />
            <p className="text-xs text-muted-foreground mt-1">
              This will be used to generate social media post text
            </p>
          </div>

          <div>
            <Label htmlFor="imagePrompt">Image description (optional)</Label>
            <Textarea
              id="imagePrompt"
              value={imagePrompt}
              onChange={(e) => setImagePrompt(e.target.value)}
              placeholder="e.g., HVAC technician working on outdoor AC unit on a sunny day"
              rows={2}
            />
            <p className="text-xs text-muted-foreground mt-1">
              Leave blank to auto-generate based on post content
            </p>
          </div>

          {generationError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-sm text-red-700 mb-2">{generationError}</p>
              {createdBucketId && (
                <p className="text-xs text-red-600">
                  Your bucket was created. You can retry generation or close this dialog and start an A/B test later from the bucket page.
                </p>
              )}
            </div>
          )}

          <div className="flex justify-between gap-2 pt-4 border-t">
            <Button type="button" variant="outline" onClick={() => setStep(1)}>
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back
            </Button>
            <Button type="submit" disabled={!isStep2Valid}>
              {generationError ? 'Retry Generation' : 'Create & Generate A/B Test'}
            </Button>
          </div>
        </form>
      )}

      {/* Create Mode - Step 2: Loading State */}
      {!isEditMode && step === 2 && isGenerating && (
        <div className="py-8 text-center space-y-4">
          <Loader2 className="h-8 w-8 animate-spin mx-auto text-primary" />
          <div>
            <p className="font-medium">Creating two creative variants...</p>
            <p className="text-sm text-muted-foreground mt-1">
              This may take 30-60 seconds. Please don't close this window.
            </p>
          </div>
        </div>
      )}
    </DialogContent>
  );

  // If controlled (no trigger), render dialog without trigger
  if (isControlled) {
    return (
      <Dialog open={open} onOpenChange={handleOpenChange}>
        {dialogContent}
      </Dialog>
    );
  }

  // Default trigger for create mode
  const defaultTrigger = (
    <Button>
      <Plus className="w-4 h-4 mr-2" />
      New Bucket
    </Button>
  );

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{trigger || defaultTrigger}</DialogTrigger>
      {dialogContent}
    </Dialog>
  );
}
