import { useDroppable } from '@dnd-kit/core';
import type { ReactNode } from 'react';
import type { ContentItem } from '@/api/types';

interface DroppableCellProps {
  id: string; // Format: "2026-01-30-facebook"
  platform: string;
  children: ReactNode;
  isToday?: boolean;
}

export function DroppableCell({ id, platform, children, isToday }: DroppableCellProps) {
  const { setNodeRef, isOver, active } = useDroppable({ id });

  // Only allow drop if dragged item is same platform
  const draggedItem = active?.data?.current?.item as ContentItem | undefined;
  const canDrop = draggedItem?.platformKey === platform;
  const showHighlight = isOver && canDrop;
  const showInvalid = isOver && !canDrop;

  return (
    <div
      ref={setNodeRef}
      className={`
        p-1 min-h-[80px] border-r last:border-r-0 transition-colors
        ${isToday ? 'bg-blue-50/30' : ''}
        ${showHighlight ? 'bg-green-100 border-2 border-green-400 border-dashed' : ''}
        ${showInvalid ? 'bg-red-50 border-2 border-red-300 border-dashed' : ''}
      `}
    >
      <div className="space-y-1">
        {children}
      </div>
    </div>
  );
}
