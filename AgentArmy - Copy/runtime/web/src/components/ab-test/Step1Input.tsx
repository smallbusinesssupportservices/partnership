import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

interface Step1InputProps {
  onNext: (data: { inputPrompt: string; imagePrompt: string }) => void;
  isGenerating: boolean;
}

export function Step1Input({ onNext, isGenerating }: Step1InputProps) {
  const [inputPrompt, setInputPrompt] = useState('');
  const [imagePrompt, setImagePrompt] = useState('');

  const handleSubmit = () => {
    if (inputPrompt.trim() && imagePrompt.trim()) {
      onNext({
        inputPrompt: inputPrompt.trim(),
        imagePrompt: imagePrompt.trim(),
      });
    }
  };

  const isValid = inputPrompt.trim() && imagePrompt.trim();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Step 1: Input Your Content Brief</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-2">
          <Label htmlFor="inputPrompt">Post Copy Prompt</Label>
          <Textarea
            id="inputPrompt"
            placeholder="Describe the post you want to create (e.g., 'Promote our summer AC tune-up special with a focus on energy savings')"
            value={inputPrompt}
            onChange={(e) => setInputPrompt(e.target.value)}
            rows={4}
          />
          <p className="text-xs text-gray-500">
            This will be used to generate the social media post text
          </p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="imagePrompt">Image Prompt</Label>
          <Textarea
            id="imagePrompt"
            placeholder="Describe the image you want (e.g., 'A happy family enjoying cool air at home on a hot summer day')"
            value={imagePrompt}
            onChange={(e) => setImagePrompt(e.target.value)}
            rows={4}
          />
          <p className="text-xs text-gray-500">
            This will be used to generate the accompanying image
          </p>
        </div>

        <Button
          onClick={handleSubmit}
          disabled={!isValid || isGenerating}
          className="w-full"
        >
          {isGenerating ? 'Generating A/B Variants...' : 'Generate A/B Variants'}
        </Button>

        {isGenerating && (
          <p className="text-center text-sm text-gray-500">
            This may take a minute as we generate two creative variants...
          </p>
        )}
      </CardContent>
    </Card>
  );
}
