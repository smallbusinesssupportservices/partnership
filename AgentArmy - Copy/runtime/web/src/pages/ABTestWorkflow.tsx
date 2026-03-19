import { useEffect, useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { StepIndicator } from '@/components/ab-test/StepIndicator';
import { Step1Input } from '@/components/ab-test/Step1Input';
import { Step2Review } from '@/components/ab-test/Step2Review';
import { Step3Expand } from '@/components/ab-test/Step3Expand';
import { useGenerateCreative } from '@/hooks/useGenerateCreative';
import { useCreativeVariants } from '@/hooks/useCreativeVariants';
import { useExpandCreative } from '@/hooks/useExpandCreative';
import { useSelectWinner } from '@/hooks/useSelectWinner';
import { toUiVariant } from '@/lib/mappers';

const STEPS = ['Input', 'Review', 'Expand', 'Complete'];

export function ABTestWorkflow() {
  const { bucketId, retestId } = useParams<{ bucketId: string; retestId: string }>();
  const navigate = useNavigate();

  const [currentStep, setCurrentStep] = useState(1);
  const [selectedOption, setSelectedOption] = useState<'A' | 'B' | null>(null);

  const generateMutation = useGenerateCreative();
  const { data: variants, refetch: refetchVariants } = useCreativeVariants(
    bucketId!,
    retestId!
  );
  const expandMutation = useExpandCreative();
  const selectMutation = useSelectWinner();

  // Auto-detect which step we should be on based on existing data
  useEffect(() => {
    if (!variants || variants.length === 0) {
      setCurrentStep(1); // No variants = start at input
      return;
    }

    const fbVariants = variants.filter((v) => v.platformKey === 'facebook');
    const expandedVariants = variants.filter((v) => v.platformKey !== 'facebook');

    if (expandedVariants.length > 0) {
      setCurrentStep(3); // Expanded to other platforms
      // Restore selectedOption from expanded variants (they all share the same option)
      if (!selectedOption && expandedVariants[0]) {
        setSelectedOption(expandedVariants[0].option);
      }
    } else if (fbVariants.length >= 2) {
      setCurrentStep(2); // Has A/B variants ready to review
    } else {
      setCurrentStep(1); // Incomplete, start over
    }
  }, [variants, selectedOption]);

  // Convert variants to UI-safe versions
  const uiVariants = useMemo(() => {
    if (!variants) return { variantA: null, variantB: null, expanded: [] };

    const variantA = variants.find((v) => v.option === 'A' && v.platformKey === 'facebook');
    const variantB = variants.find((v) => v.option === 'B' && v.platformKey === 'facebook');
    const expanded = variants
      .filter((v) => v.option === selectedOption)
      .map(toUiVariant);

    return {
      variantA: variantA ? toUiVariant(variantA) : null,
      variantB: variantB ? toUiVariant(variantB) : null,
      expanded,
    };
  }, [variants, selectedOption]);

  const handleGenerate = async (data: {
    inputPrompt: string;
    imagePrompt: string;
  }) => {
    await generateMutation.mutateAsync({
      bucketId: bucketId!,
      retestId: retestId!,
      data: {
        platformKey: 'facebook',
        ...data,
      },
    });
    await refetchVariants();
    setCurrentStep(2);
  };

  const handleSelectVariant = async (option: 'A' | 'B') => {
    setSelectedOption(option);
    await expandMutation.mutateAsync({
      bucketId: bucketId!,
      retestId: retestId!,
      data: {
        winningOption: option,
        platforms: ['instagram', 'linkedin'],
      },
    });
    await refetchVariants();
    setCurrentStep(3);
  };

  const handleComplete = async () => {
    if (selectedOption) {
      await selectMutation.mutateAsync({
        bucketId: bucketId!,
        retestId: retestId!,
        data: { option: selectedOption },
      });
      navigate(`/buckets/${bucketId}`);
    }
  };

  return (
    <div className="space-y-6">
      <button
        onClick={() => navigate(`/buckets/${bucketId}`)}
        className="flex items-center text-sm text-gray-600 hover:text-gray-900"
      >
        <ArrowLeft className="w-4 h-4 mr-1" />
        Back to Bucket
      </button>

      <h1 className="text-3xl font-bold text-gray-900">A/B Test Workflow</h1>

      <StepIndicator currentStep={currentStep} steps={STEPS} />

      {currentStep === 1 && (
        <Step1Input
          onNext={handleGenerate}
          isGenerating={generateMutation.isPending}
        />
      )}

      {currentStep === 2 && uiVariants.variantA && uiVariants.variantB && (
        <Step2Review
          variantA={uiVariants.variantA}
          variantB={uiVariants.variantB}
          onNext={handleSelectVariant}
          onBack={() => setCurrentStep(1)}
          isExpanding={expandMutation.isPending}
        />
      )}

      {currentStep === 2 && (!uiVariants.variantA || !uiVariants.variantB) && (
        <div className="flex items-center justify-center h-64">
          <p className="text-gray-500">Loading variants...</p>
        </div>
      )}

      {currentStep === 3 && selectedOption && (
        <Step3Expand
          selectedOption={selectedOption}
          expandedVariants={uiVariants.expanded}
          winningImageUrl={
            variants?.find(
              (v) => v.option === selectedOption && v.platformKey === 'facebook'
            )?.assets[0]?.uri
          }
          onComplete={handleComplete}
          isSelecting={selectMutation.isPending}
        />
      )}

      {generateMutation.isError && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
          <p className="text-red-700">
            Error generating variants: {generateMutation.error?.message}
          </p>
        </div>
      )}

      {expandMutation.isError && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
          <p className="text-red-700">
            Error expanding to platforms: {expandMutation.error?.message}
          </p>
        </div>
      )}

      {selectMutation.isError && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
          <p className="text-red-700">
            Error locking winner: {selectMutation.error?.message}
          </p>
        </div>
      )}
    </div>
  );
}
