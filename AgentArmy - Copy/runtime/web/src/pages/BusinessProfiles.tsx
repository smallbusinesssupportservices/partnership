import { useBusinessProfiles } from '@/hooks/useBusinessProfiles';
import { ProfileCard } from '@/components/profiles/ProfileCard';
import { CreateProfileDialog } from '@/components/profiles/CreateProfileDialog';

export function BusinessProfiles() {
  const { data: profiles, isLoading, error } = useBusinessProfiles();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-gray-500">Loading profiles...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-red-500">Error loading profiles: {error.message}</p>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-bold text-gray-900">Business Profiles</h1>
        <CreateProfileDialog />
      </div>

      {profiles && profiles.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {profiles.map((profile) => (
            <ProfileCard key={profile.id} profile={profile} />
          ))}
        </div>
      ) : (
        <p className="text-gray-500">No business profiles found.</p>
      )}
    </div>
  );
}
