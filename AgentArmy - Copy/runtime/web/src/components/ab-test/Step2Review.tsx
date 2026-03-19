import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { VariantComparisonCard } from './VariantComparisonCard';
import type { UiVariant } from '@/api/types';

interface Step2ReviewProps {
  variantA: UiVariant;
  variantB: UiVariant;
  onNext: (selectedOption: 'A' | 'B') => void;
  onBack: () => void;
  isExpanding: boolean;
}

export function Step2Review({
  variantA,
  variantB,
  onNext,
  onBack,
  isExpanding,
}: Step2ReviewProps) {
  const [selected, setSelected] = useState<'A' | 'B' | null>(null);

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-2xl font-bold text-gray-900">Review A/B Variants</h2>
        <p className="text-gray-600 mt-2">
          Compare the two options and select the one you want to use
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <VariantComparisonCard
          variant={variantA}
          selected={selected === 'A'}
          onSelect={() => setSelected('A')}
        />
        <VariantComparisonCard
          variant={variantB}
          selected={selected === 'B'}
          onSelect={() => setSelected('B')}
        />
      </div>

      <div className="flex justify-between">
        <Button variant="outline" onClick={onBack} disabled={isExpanding}>
          Back
        </Button>
        <Button
          onClick={() => selected && onNext(selected)}
          disabled={!selected || isExpanding}
        >
          {isExpanding
            ? 'Expanding to Other Platforms...'
            : `Continue with Option ${selected || '?'}`}
        </Button>
      </div>
    </div>
  );
}
