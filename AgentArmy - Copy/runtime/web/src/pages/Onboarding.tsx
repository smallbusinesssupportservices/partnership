import { useNavigate } from 'react-router-dom';
import { OnboardingWizard } from '@/components/onboarding/OnboardingWizard';

export function Onboarding() {
  const navigate = useNavigate();

  return <OnboardingWizard onComplete={() => navigate('/')} />;
}
