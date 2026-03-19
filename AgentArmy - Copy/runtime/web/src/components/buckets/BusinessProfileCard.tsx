import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Building2 } from 'lucide-react';
import type { BusinessProfile } from '@/api/types';

interface BusinessProfileCardProps {
  profile: BusinessProfile;
}

export function BusinessProfileCard({ profile }: BusinessProfileCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center text-lg">
          <Building2 className="w-5 h-5 mr-2" />
          Business Profile
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="font-semibold text-gray-900">{profile.name}</h3>
            <Badge variant="outline">{profile.industry}</Badge>
          </div>
          <p className="text-sm text-gray-600">{profile.description}</p>
        </div>

        <div className="space-y-2">
          <div>
            <span className="text-sm font-medium text-gray-700">Brand Voice:</span>
            <p className="text-sm text-gray-600 capitalize">{profile.brandVoice.tone}</p>
          </div>

          {profile.brandVoice.traits && profile.brandVoice.traits.length > 0 && (
            <div>
              <span className="text-sm font-medium text-gray-700">Traits:</span>
              <div className="flex flex-wrap gap-1 mt-1">
                {profile.brandVoice.traits.map((trait) => (
                  <Badge key={trait} variant="secondary" className="text-xs">
                    {trait}
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
