import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
import { Plus, X, Globe, Loader2 } from 'lucide-react';
import { useCreateProfile } from '@/hooks/useCreateProfile';
import { useUpdateProfile } from '@/hooks/useUpdateProfile';
import { website } from '@/api/endpoints';
import type { BusinessProfile } from '@/api/types';

// Normalize color to #RRGGBB format for <input type="color">
const normalizeColorForInput = (color: string | null | undefined): string => {
  if (!color || color === 'null' || color === 'undefined') return '#000000';

  let hex = color.trim();

  // Add # if missing
  if (!hex.startsWith('#')) hex = '#' + hex;

  // Expand shorthand #RGB to #RRGGBB
  if (hex.length === 4) {
    hex = '#' + hex[1] + hex[1] + hex[2] + hex[2] + hex[3] + hex[3];
  }

  // Remove alpha channel if present (#RRGGBBAA -> #RRGGBB)
  if (hex.length === 9) {
    hex = hex.slice(0, 7);
  }

  // Validate it's a proper hex color
  if (!/^#[0-9A-Fa-f]{6}$/.test(hex)) {
    return '#000000'; // Fallback for invalid
  }

  return hex.toUpperCase();
};

// Clean color value for state (preserves original but cleans nullish)
const cleanColorValue = (color: unknown): string => {
  if (!color || color === 'null' || color === 'undefined') return '';
  const str = String(color).trim();
  return str;
};

interface CreateProfileDialogProps {
  profileToEdit?: BusinessProfile;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  trigger?: React.ReactNode;
}

export function CreateProfileDialog({
  profileToEdit,
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
  trigger,
}: CreateProfileDialogProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const createMutation = useCreateProfile();
  const updateMutation = useUpdateProfile();

  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : internalOpen;
  const setOpen = isControlled ? controlledOnOpenChange! : setInternalOpen;

  const isEditMode = !!profileToEdit;
  const mutation = isEditMode ? updateMutation : createMutation;

  // Tab state
  const [activeTab, setActiveTab] = useState<'manual' | 'import'>('manual');

  // Import state
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState('');

  // Form state
  const [name, setName] = useState('');
  const [industry, setIndustry] = useState('');
  const [description, setDescription] = useState('');
  const [tone, setTone] = useState('');
  const [traitsInput, setTraitsInput] = useState('');
  const [avoidInput, setAvoidInput] = useState('');
  const [audiences, setAudiences] = useState([{ name: '', description: '' }]);

  // Visual brand guidelines state
  const [primaryColor, setPrimaryColor] = useState('');
  const [secondaryColor, setSecondaryColor] = useState('');
  const [accentColors, setAccentColors] = useState('');
  const [visualStyle, setVisualStyle] = useState('');
  const [photographyStyle, setPhotographyStyle] = useState('');
  const [mustInclude, setMustInclude] = useState('');
  const [mustAvoid, setMustAvoid] = useState('');

  // Pre-fill form when editing
  useEffect(() => {
    if (profileToEdit && open) {
      setName(profileToEdit.name || '');
      setIndustry(profileToEdit.industry || '');
      setDescription(profileToEdit.description || '');
      setTone(profileToEdit.brandVoice?.tone || '');
      setTraitsInput(profileToEdit.brandVoice?.traits?.join(', ') || '');
      setAvoidInput(profileToEdit.brandVoice?.avoid?.join(', ') || '');
      setAudiences(
        profileToEdit.targetAudiences?.length
          ? profileToEdit.targetAudiences
          : [{ name: '', description: '' }]
      );
      // Pre-fill visual brand guidelines
      if (profileToEdit.visualBrandGuidelines) {
        const vbg = profileToEdit.visualBrandGuidelines;
        setPrimaryColor(cleanColorValue(vbg.primaryColor));
        setSecondaryColor(cleanColorValue(vbg.secondaryColor));
        setAccentColors(vbg.accentColors?.map(c => cleanColorValue(c)).filter(Boolean).join(', ') || '');
        setVisualStyle(vbg.visualStyle || '');
        setPhotographyStyle(vbg.photographyStyle || '');
        setMustInclude(vbg.mustInclude?.join(', ') || '');
        setMustAvoid(vbg.mustAvoid?.join(', ') || '');
      }
      setActiveTab('manual');
    }
  }, [profileToEdit, open]);

  const resetForm = () => {
    setName('');
    setIndustry('');
    setDescription('');
    setTone('');
    setTraitsInput('');
    setAvoidInput('');
    setAudiences([{ name: '', description: '' }]);
    setPrimaryColor('');
    setSecondaryColor('');
    setAccentColors('');
    setVisualStyle('');
    setPhotographyStyle('');
    setMustInclude('');
    setMustAvoid('');
    setWebsiteUrl('');
    setAnalyzeError('');
  };

  const handleAnalyze = async () => {
    setAnalyzing(true);
    setAnalyzeError('');
    try {
      const { data } = await website.analyze(websiteUrl);
      if (data.ok && data.profile) {
        const p = data.profile;
        setName(p.name || '');
        setIndustry(p.industry || '');
        setDescription(p.description || '');
        setTone(p.brandVoice?.tone || '');
        setTraitsInput(p.brandVoice?.traits?.join(', ') || '');
        setAvoidInput(p.brandVoice?.avoid?.join(', ') || '');
        setAudiences(
          p.targetAudiences?.length
            ? p.targetAudiences
            : [{ name: '', description: '' }]
        );
        // Pre-fill visual brand guidelines from website analysis
        if (p.visualBrandGuidelines) {
          const vbg = p.visualBrandGuidelines;
          setPrimaryColor(cleanColorValue(vbg.primaryColor));
          setSecondaryColor(cleanColorValue(vbg.secondaryColor));
          setAccentColors(Array.isArray(vbg.accentColors)
            ? vbg.accentColors.map((c: unknown) => cleanColorValue(c)).filter(Boolean).join(', ')
            : cleanColorValue(vbg.accentColors));
          setVisualStyle(vbg.visualStyle || '');
          setPhotographyStyle(vbg.photographyStyle || '');
          setMustInclude(Array.isArray(vbg.mustInclude) ? vbg.mustInclude.join(', ') : '');
          setMustAvoid(Array.isArray(vbg.mustAvoid) ? vbg.mustAvoid.join(', ') : '');
        }
        setActiveTab('manual');
      } else {
        setAnalyzeError(data.error || 'Analysis failed');
      }
    } catch (err: any) {
      setAnalyzeError(err.message || 'Analysis failed');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const traits = traitsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    const avoid = avoidInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    const validAudiences = audiences.filter((a) => a.name && a.description);

    // Build visual brand guidelines (only include non-empty fields)
    const visualBrandGuidelines: Record<string, unknown> = {};
    if (primaryColor) visualBrandGuidelines.primaryColor = primaryColor;
    if (secondaryColor) visualBrandGuidelines.secondaryColor = secondaryColor;
    if (accentColors) {
      visualBrandGuidelines.accentColors = accentColors.split(',').map(c => c.trim()).filter(Boolean);
    }
    if (visualStyle) visualBrandGuidelines.visualStyle = visualStyle;
    if (photographyStyle) visualBrandGuidelines.photographyStyle = photographyStyle;
    if (mustInclude) {
      visualBrandGuidelines.mustInclude = mustInclude.split(',').map(i => i.trim()).filter(Boolean);
    }
    if (mustAvoid) {
      visualBrandGuidelines.mustAvoid = mustAvoid.split(',').map(a => a.trim()).filter(Boolean);
    }

    const profileData = {
      name,
      industry,
      description,
      brandVoice: {
        tone,
        traits,
        avoid,
      },
      targetAudiences: validAudiences,
      ...(Object.keys(visualBrandGuidelines).length > 0 && { visualBrandGuidelines }),
    };

    if (isEditMode) {
      await updateMutation.mutateAsync({
        profileId: profileToEdit.id,
        data: profileData,
      });
    } else {
      await createMutation.mutateAsync(profileData);
    }

    setOpen(false);
    if (!isEditMode) {
      resetForm();
    }
  };

  const dialogContent = (
    <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
      <DialogHeader>
        <DialogTitle>
          {isEditMode ? 'Edit Business Profile' : 'Create Business Profile'}
        </DialogTitle>
      </DialogHeader>

      <Tabs
        value={activeTab}
        onValueChange={(v: string) => setActiveTab(v as 'manual' | 'import')}
      >
        {!isEditMode && (
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="manual">Manual Entry</TabsTrigger>
            <TabsTrigger value="import">
              <Globe className="w-4 h-4 mr-2" />
              Import from Website
            </TabsTrigger>
          </TabsList>
        )}

        {!isEditMode && (
          <TabsContent value="import" className="space-y-4 pt-4">
            <div>
              <Label htmlFor="websiteUrl">Website URL</Label>
              <Input
                id="websiteUrl"
                type="url"
                value={websiteUrl}
                onChange={(e) => setWebsiteUrl(e.target.value)}
                placeholder="https://www.example.com"
              />
              <p className="text-xs text-gray-500 mt-1">
                We'll analyze the homepage and key pages to extract business
                information
              </p>
            </div>

            {analyzeError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                <p className="text-sm text-red-700">{analyzeError}</p>
              </div>
            )}

            <Button
              type="button"
              onClick={handleAnalyze}
              disabled={analyzing || !websiteUrl}
              className="w-full"
            >
              {analyzing ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Analyzing website...
                </>
              ) : (
                <>
                  <Globe className="w-4 h-4 mr-2" />
                  Analyze Website
                </>
              )}
            </Button>

            {analyzing && (
              <p className="text-xs text-gray-500 text-center">
                This may take up to 60 seconds as we crawl multiple pages
              </p>
            )}
          </TabsContent>
        )}

        <TabsContent value="manual" className={isEditMode ? 'mt-0' : ''}>
          <form onSubmit={handleSubmit} className="space-y-4 pt-4">
            <div>
              <Label htmlFor="name">Business Name *</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Acme Corp"
                required
              />
            </div>

            <div>
              <Label htmlFor="industry">Industry *</Label>
              <Input
                id="industry"
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                placeholder="e.g., Technology, Retail, Healthcare"
                required
              />
            </div>

            <div>
              <Label htmlFor="description">Description *</Label>
              <Textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Brief description of the business..."
                rows={3}
                required
              />
            </div>

            <div className="border-t pt-4">
              <h3 className="text-sm font-medium mb-3">Brand Voice</h3>

              <div className="space-y-3">
                <div>
                  <Label htmlFor="tone">Tone *</Label>
                  <Input
                    id="tone"
                    value={tone}
                    onChange={(e) => setTone(e.target.value)}
                    placeholder="e.g., warm, professional, friendly"
                    required
                  />
                </div>

                <div>
                  <Label htmlFor="traits">Traits</Label>
                  <Input
                    id="traits"
                    value={traitsInput}
                    onChange={(e) => setTraitsInput(e.target.value)}
                    placeholder="e.g., approachable, expert, trustworthy (comma-separated)"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Separate multiple traits with commas
                  </p>
                </div>

                <div>
                  <Label htmlFor="avoid">Avoid</Label>
                  <Input
                    id="avoid"
                    value={avoidInput}
                    onChange={(e) => setAvoidInput(e.target.value)}
                    placeholder="e.g., jargon, pushy sales, negative language (comma-separated)"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Words or phrases to avoid in content
                  </p>
                </div>
              </div>
            </div>

            <div className="border-t pt-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-medium">Target Audiences</h3>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setAudiences([...audiences, { name: '', description: '' }])
                  }
                >
                  <Plus className="w-4 h-4 mr-1" />
                  Add
                </Button>
              </div>

              <div className="space-y-3">
                {audiences.map((audience, index) => (
                  <div key={index} className="border rounded-lg p-3 space-y-2">
                    <div className="flex items-center gap-2">
                      <Input
                        value={audience.name}
                        onChange={(e) => {
                          const newAudiences = [...audiences];
                          newAudiences[index].name = e.target.value;
                          setAudiences(newAudiences);
                        }}
                        placeholder="Audience name"
                        className="flex-1"
                      />
                      {audiences.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            setAudiences(audiences.filter((_, i) => i !== index))
                          }
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                    <Textarea
                      value={audience.description}
                      onChange={(e) => {
                        const newAudiences = [...audiences];
                        newAudiences[index].description = e.target.value;
                        setAudiences(newAudiences);
                      }}
                      placeholder="Describe this target audience..."
                      rows={2}
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Visual Brand Guidelines Section */}
            <div className="border-t pt-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-medium">Visual Brand Guidelines</h3>
                <span className="text-xs text-gray-500">Optional</span>
              </div>

              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-4">
                  {/* Primary Color */}
                  <div className="space-y-1">
                    <Label htmlFor="primaryColor">Primary Color</Label>
                    <div className="flex gap-2">
                      <input
                        type="color"
                        value={normalizeColorForInput(primaryColor)}
                        onChange={(e) => setPrimaryColor(e.target.value)}
                        className="h-10 w-14 p-1 cursor-pointer rounded border"
                      />
                      <Input
                        id="primaryColor"
                        type="text"
                        value={primaryColor}
                        onChange={(e) => setPrimaryColor(e.target.value)}
                        placeholder="#FF6B35"
                        className="flex-1"
                      />
                    </div>
                  </div>

                  {/* Secondary Color */}
                  <div className="space-y-1">
                    <Label htmlFor="secondaryColor">Secondary Color</Label>
                    <div className="flex gap-2">
                      <input
                        type="color"
                        value={normalizeColorForInput(secondaryColor)}
                        onChange={(e) => setSecondaryColor(e.target.value)}
                        className="h-10 w-14 p-1 cursor-pointer rounded border"
                      />
                      <Input
                        id="secondaryColor"
                        type="text"
                        value={secondaryColor}
                        onChange={(e) => setSecondaryColor(e.target.value)}
                        placeholder="#004E89"
                        className="flex-1"
                      />
                    </div>
                  </div>
                </div>

                {/* Accent Colors */}
                <div>
                  <Label htmlFor="accentColors">Accent Colors</Label>
                  <Input
                    id="accentColors"
                    value={accentColors}
                    onChange={(e) => setAccentColors(e.target.value)}
                    placeholder="#F77F00, #06A77D (comma-separated)"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  {/* Visual Style */}
                  <div className="space-y-1">
                    <Label>Visual Style</Label>
                    <Select value={visualStyle} onValueChange={setVisualStyle}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select style" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="professional">Professional</SelectItem>
                        <SelectItem value="playful">Playful</SelectItem>
                        <SelectItem value="modern">Modern</SelectItem>
                        <SelectItem value="classic">Classic</SelectItem>
                        <SelectItem value="edgy">Edgy</SelectItem>
                        <SelectItem value="elegant">Elegant</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Photography Style */}
                  <div className="space-y-1">
                    <Label>Photography Style</Label>
                    <Select value={photographyStyle} onValueChange={setPhotographyStyle}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select style" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="lifestyle">Lifestyle</SelectItem>
                        <SelectItem value="product">Product</SelectItem>
                        <SelectItem value="illustration">Illustration</SelectItem>
                        <SelectItem value="abstract">Abstract</SelectItem>
                        <SelectItem value="mixed">Mixed</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Must Include */}
                <div>
                  <Label htmlFor="mustInclude">Must Include in Images</Label>
                  <Textarea
                    id="mustInclude"
                    value={mustInclude}
                    onChange={(e) => setMustInclude(e.target.value)}
                    placeholder="people, technology, workspace (comma-separated)"
                    rows={2}
                  />
                </div>

                {/* Must Avoid */}
                <div>
                  <Label htmlFor="mustAvoid">Avoid in Images</Label>
                  <Textarea
                    id="mustAvoid"
                    value={mustAvoid}
                    onChange={(e) => setMustAvoid(e.target.value)}
                    placeholder="stock photos, clipart, generic (comma-separated)"
                    rows={2}
                  />
                </div>
              </div>
            </div>

            {mutation.isError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                <p className="text-sm text-red-700">
                  Error {isEditMode ? 'updating' : 'creating'} profile:{' '}
                  {mutation.error?.message || 'Unknown error'}
                </p>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-4 border-t">
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={mutation.isPending}>
                {mutation.isPending
                  ? isEditMode
                    ? 'Saving...'
                    : 'Creating...'
                  : isEditMode
                  ? 'Save Changes'
                  : 'Create Profile'}
              </Button>
            </div>
          </form>
        </TabsContent>
      </Tabs>
    </DialogContent>
  );

  // If controlled (no trigger), render dialog without trigger
  if (isControlled) {
    return (
      <Dialog open={open} onOpenChange={setOpen}>
        {dialogContent}
      </Dialog>
    );
  }

  // Default trigger for create mode
  const defaultTrigger = (
    <Button>
      <Plus className="w-4 h-4 mr-2" />
      New Profile
    </Button>
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger || defaultTrigger}</DialogTrigger>
      {dialogContent}
    </Dialog>
  );
}
