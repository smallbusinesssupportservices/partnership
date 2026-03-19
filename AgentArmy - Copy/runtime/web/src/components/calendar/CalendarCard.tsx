import type { ContentItem } from '@/api/types';

interface CalendarCardProps {
  item: ContentItem;
  onClick?: () => void;
}

const platformIcons: Record<string, string> = {
  facebook: '📘',
  instagram: '📸',
  linkedin: '💼',
};

const statusColors: Record<string, string> = {
  generated: 'border-l-yellow-500',
  approved: 'border-l-green-500',
  scheduled: 'border-l-blue-500',
  exported: 'border-l-purple-500',
  rejected: 'border-l-red-500',
};

const statusBadgeColors: Record<string, string> = {
  generated: 'bg-yellow-100 text-yellow-700',
  approved: 'bg-green-100 text-green-700',
  scheduled: 'bg-blue-100 text-blue-700',
  exported: 'bg-purple-100 text-purple-700',
  rejected: 'bg-red-100 text-red-700',
};

export function CalendarCard({ item, onClick }: CalendarCardProps) {
  // Show more text - up to 80 chars, fallback to inputPrompt
  const truncatedText = item.postText
    ? item.postText.slice(0, 80) + (item.postText.length > 80 ? '...' : '')
    : item.inputPrompt
      ? `Prompt: ${item.inputPrompt.slice(0, 60)}...`
      : 'No content preview';

  return (
    <div
      onClick={onClick}
      className={`
        bg-white rounded shadow-sm p-3 cursor-pointer
        border-l-4 ${statusColors[item.status] || 'border-l-gray-300'}
        hover:shadow-md transition-shadow
      `}
    >
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-1">
          <span>{platformIcons[item.platformKey]}</span>
          <span className="text-sm font-medium capitalize">{item.platformKey}</span>
        </div>
        <span className={`text-xs px-1.5 py-0.5 rounded ${statusBadgeColors[item.status] || 'bg-gray-100 text-gray-600'}`}>
          {item.status}
        </span>
      </div>
      <p className="text-sm text-gray-600 line-clamp-3">{truncatedText}</p>
    </div>
  );
}
