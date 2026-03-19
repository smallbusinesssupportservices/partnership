import { useState, useRef } from 'react';
import { Loader2, ArrowRight, ArrowLeft, CheckCircle2, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { website } from '@/api/endpoints';
import { useCreateProfile } from '@/hooks/useCreateProfile';

// Normalize color to #RRGGBB format for <input type="color">
const normalizeColorForInput = (color: string | null | undefined): string => {
  if (!color || color === 'null' || color === 'undefined') return '#000000';
  let hex = color.trim();
  if (!hex.startsWith('#')) hex = '#' + hex;
  if (hex.length === 4) {
    hex = '#' + hex[1] + hex[1] + hex[2] + hex[2] + hex[3] + hex[3];
  }
  if (hex.length === 9) hex = hex.slice(0, 7);
  if (!/^#[0-9A-Fa-f]{6}$/.test(hex)) return '#000000';
  return hex.toUpperCase();
};

const cleanColorValue = (color: unknown): string => {
  if (!color || color === 'null' || color === 'undefined') return '';
  return String(color).trim();
};

interface OnboardingWizardProps {
  onComplete: () => void;
}

const STEP_STORAGE_KEY = 'onboarding-wizard-step';

function getStoredStep(): 1 | 2 | 3 | 4 {
  try {
    const v = parseInt(sessionStorage.getItem(STEP_STORAGE_KEY) ?? '', 10);
    if (v === 1 || v === 2 || v === 3 || v === 4) return v;
  } catch { /* sessionStorage unavailable */ }
  return 1;
}

export function OnboardingWizard({ onComplete }: OnboardingWizardProps) {
  // Persist step in sessionStorage so it survives component remounts
  // caused by auth context re-renders or token refreshes.
  const [step, setStepRaw] = useState<1 | 2 | 3 | 4>(getStoredStep);
  const setStep = (s: 1 | 2 | 3 | 4) => {
    setStepRaw(s);
    try { sessionStorage.setItem(STEP_STORAGE_KEY, String(s)); } catch { /* ignore */ }
  };

  // Step 1 fields
  const [businessName, setBusinessName] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');

  // Step 2 state
  const [, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);

  // Step 3 fields (pre-filled from website analysis or manual)
  const [industry, setIndustry] = useState('');
  const [description, setDescription] = useState('');
  const [tone, setTone] = useState('');
  const [traitsInput, setTraitsInput] = useState('');
  const [avoidInput, setAvoidInput] = useState('');
  const [audiences, setAudiences] = useState([{ name: '', description: '' }]);

  // Visual brand guidelines
  const [primaryColor, setPrimaryColor] = useState('');
  const [secondaryColor, setSecondaryColor] = useState('');
  const [accentColors, setAccentColors] = useState('');
  const [visualStyle, setVisualStyle] = useState('');
  const [photographyStyle, setPhotographyStyle] = useState('');
  const [mustInclude, setMustInclude] = useState('');
  const [mustAvoid, setMustAvoid] = useState('');

  const [createError, setCreateError] = useState<string | null>(null);

  const createMutation = useCreateProfile();
  const isSubmitting = useRef(false);

  const StepIndicator = () => (
    <div className="flex items-center justify-center gap-2 mb-6">
      {[1, 2, 3, 4].map((s) => (
        <div
          key={s}
          className={`h-2 w-8 rounded-full transition-colors ${
            s <= step ? 'bg-primary' : 'bg-muted'
          }`}
        />
      ))}
    </div>
  );

  const handleContinue = async () => {
    if (websiteUrl.trim()) {
      setStep(2);
      setAnalyzing(true);
      setAnalyzeError(null);
      try {
        const { data } = await website.analyze(websiteUrl.trim());
        console.log('[Onboarding] analyze response:', JSON.stringify(data, null, 2));
        if (data.ok && data.profile) {
          const p = data.profile;
          if (p.name) setBusinessName(p.name);
          if (p.industry) setIndustry(p.industry);
          if (p.description) setDescription(p.description);
          if (p.brandVoice?.tone) setTone(p.brandVoice.tone);
          if (p.brandVoice?.traits?.length) setTraitsInput(p.brandVoice.traits.join(', '));
          if (p.brandVoice?.avoid?.length) setAvoidInput(p.brandVoice.avoid.join(', '));
          if (p.targetAudiences?.length) setAudiences(p.targetAudiences);
          if (p.visualBrandGuidelines) {
            const vbg = p.visualBrandGuidelines;
            setPrimaryColor(cleanColorValue(vbg.primaryColor));
            setSecondaryColor(cleanColorValue(vbg.secondaryColor));
            setAccentColors(
              Array.isArray(vbg.accentColors)
                ? vbg.accentColors.map((c: unknown) => cleanColorValue(c)).filter(Boolean).join(', ')
                : cleanColorValue(vbg.accentColors)
            );
            if (vbg.visualStyle) setVisualStyle(vbg.visualStyle);
            if (vbg.photographyStyle) setPhotographyStyle(vbg.photographyStyle);
            if (Array.isArray(vbg.mustInclude)) setMustInclude(vbg.mustInclude.join(', '));
            if (Array.isArray(vbg.mustAvoid)) setMustAvoid(vbg.mustAvoid.join(', '));
          }
        } else {
          setAnalyzeError(data.error || 'Could not extract info from that website.');
        }
      } catch {
        setAnalyzeError('Failed to analyze website. You can enter details manually.');
      } finally {
        setAnalyzing(false);
        setStep(3);
      }
    } else {
      setStep(3);
    }
  };

  const handleCreateProfile = async () => {
    // Guard against double-submission (e.g. rapid double-click)
    if (isSubmitting.current) return;
    isSubmitting.current = true;
    setCreateError(null);
    try {
      const traits = traitsInput.split(',').map((t) => t.trim()).filter(Boolean);
      const avoid = avoidInput.split(',').map((t) => t.trim()).filter(Boolean);
      const validAudiences = audiences.filter((a) => a.name && a.description);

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

      await createMutation.mutateAsync({
        name: businessName.trim(),
        industry: industry.trim() || 'General',
        description: description.trim() || `${businessName.trim()} business profile`,
        brandVoice: {
          tone: tone.trim() || 'professional',
          traits,
          avoid,
        },
        targetAudiences: validAudiences,
        ...(Object.keys(visualBrandGuidelines).length > 0 && { visualBrandGuidelines }),
      });
      setStep(4);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to create profile';
      setCreateError(msg);
      isSubmitting.current = false;
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
      <Card className="w-full max-w-2xl">
        <CardHeader className="text-center">
          <StepIndicator />

          {step === 1 && (
            <>
              <CardTitle className="text-2xl">Welcome to Outreach Agentics</CardTitle>
              <CardDescription>
                Add your first client to start generating AI-powered marketing content.
                You'll be able to add more clients later.
              </CardDescription>
            </>
          )}

          {step === 2 && (
            <>
              <CardTitle className="text-2xl">Analyzing Their Website</CardTitle>
              <CardDescription>
                Extracting brand info, industry, and description...
              </CardDescription>
            </>
          )}

          {step === 3 && (
            <>
              <CardTitle className="text-2xl">Review Client Profile</CardTitle>
              <CardDescription>
                {analyzeError
                  ? 'We couldn\'t extract everything automatically. Please fill in the details below.'
                  : websiteUrl.trim()
                    ? 'Here\'s what we found. Feel free to edit anything.'
                    : 'Fill in your client\'s business details below.'}
              </CardDescription>
            </>
          )}

          {step === 4 && (
            <>
              <CardTitle className="text-2xl">You're All Set!</CardTitle>
              <CardDescription>
                Your client profile for "{businessName}" has been created.
                You can add more clients anytime from the dashboard.
              </CardDescription>
            </>
          )}
        </CardHeader>

        <CardContent>
          {/* Step 1: Welcome */}
          {step === 1 && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleContinue();
              }}
              className="space-y-4"
            >
              <div className="space-y-2">
                <Label htmlFor="businessName">Client / Business Name *</Label>
                <Input
                  id="businessName"
                  placeholder="Acme Corp"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  autoFocus
                />
                <p className="text-xs text-muted-foreground">
                  The name of the business you'll be creating marketing content for.
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="websiteUrl">Their Website URL (optional)</Label>
                <Input
                  id="websiteUrl"
                  placeholder="https://example.com"
                  type="url"
                  value={websiteUrl}
                  onChange={(e) => setWebsiteUrl(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  We'll extract their brand info and industry automatically.
                </p>
              </div>

              <Button
                type="submit"
                className="w-full"
                disabled={!businessName.trim()}
              >
                Continue
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </form>
          )}

          {/* Step 2: Analyzing */}
          {step === 2 && (
            <div className="py-8 text-center space-y-4">
              <Loader2 className="h-8 w-8 animate-spin mx-auto text-primary" />
              <p className="text-sm text-muted-foreground">
                This may take up to 60 seconds...
              </p>
            </div>
          )}

          {/* Step 3: Review & Edit */}
          {step === 3 && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleCreateProfile();
              }}
            >
              <div className="max-h-[60vh] overflow-y-auto space-y-4 pr-2">
                {analyzeError && (
                  <p className="text-sm text-yellow-600 bg-yellow-50 p-2 rounded">
                    {analyzeError}
                  </p>
                )}

                {/* Basic Info */}
                <div className="space-y-2">
                  <Label htmlFor="name">Business Name</Label>
                  <Input
                    id="name"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="Acme Corp"
                    autoFocus
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="industry">Industry</Label>
                  <Input
                    id="industry"
                    placeholder="e.g. Software, Healthcare, Retail"
                    value={industry}
                    onChange={(e) => setIndustry(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="description">Description</Label>
                  <Textarea
                    id="description"
                    placeholder="What does this business do?"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={3}
                  />
                </div>

                {/* Brand Voice */}
                <div className="border-t pt-4">
                  <h3 className="text-sm font-medium mb-3">Brand Voice</h3>
                  <div className="space-y-3">
                    <div>
                      <Label htmlFor="tone">Tone</Label>
                      <Input
                        id="tone"
                        placeholder="e.g. professional, friendly, authoritative"
                        value={tone}
                        onChange={(e) => setTone(e.target.value)}
                      />
                    </div>
                    <div>
                      <Label htmlFor="traits">Traits</Label>
                      <Input
                        id="traits"
                        value={traitsInput}
                        onChange={(e) => setTraitsInput(e.target.value)}
                        placeholder="e.g. approachable, expert, trustworthy (comma-separated)"
                      />
                    </div>
                    <div>
                      <Label htmlFor="avoidWords">Avoid</Label>
                      <Input
                        id="avoidWords"
                        value={avoidInput}
                        onChange={(e) => setAvoidInput(e.target.value)}
                        placeholder="e.g. jargon, pushy sales (comma-separated)"
                      />
                    </div>
                  </div>
                </div>

                {/* Target Audiences */}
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

                {/* Visual Brand Guidelines */}
                <div className="border-t pt-4">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-medium">Visual Brand Guidelines</h3>
                    <span className="text-xs text-muted-foreground">Optional</span>
                  </div>

                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-4">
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

                    <div>
                      <Label htmlFor="mustInclude">Must Include in Images</Label>
                      <Input
                        id="mustInclude"
                        value={mustInclude}
                        onChange={(e) => setMustInclude(e.target.value)}
                        placeholder="people, technology, workspace (comma-separated)"
                      />
                    </div>

                    <div>
                      <Label htmlFor="mustAvoidImages">Avoid in Images</Label>
                      <Input
                        id="mustAvoidImages"
                        value={mustAvoid}
                        onChange={(e) => setMustAvoid(e.target.value)}
                        placeholder="stock photos, clipart, generic (comma-separated)"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {createError && (
                <p className="text-sm text-red-600 mt-4">{createError}</p>
              )}

              <div className="flex gap-3 mt-4 pt-4 border-t">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setStep(1)}
                >
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Back
                </Button>
                <Button
                  type="submit"
                  className="flex-1"
                  disabled={createMutation.isPending}
                >
                  {createMutation.isPending ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Creating...
                    </>
                  ) : (
                    'Create Client Profile'
                  )}
                </Button>
              </div>
            </form>
          )}

          {/* Step 4: Success */}
          {step === 4 && (
            <div className="py-4 text-center space-y-6">
              <CheckCircle2 className="h-12 w-12 text-green-500 mx-auto" />
              <p className="text-sm text-muted-foreground">
                You can now start generating AI-powered marketing content for {businessName || 'your client'}.
              </p>
              <Button
                onClick={() => {
                  try { sessionStorage.removeItem(STEP_STORAGE_KEY); } catch { /* ignore */ }
                  onComplete();
                }}
                className="w-full"
                size="lg"
              >
                Go to Dashboard
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
