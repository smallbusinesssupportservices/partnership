import { useDraggable } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { CalendarCard } from './CalendarCard';
import type { ContentItem } from '@/api/types';

interface DraggableCardProps {
  item: ContentItem;
  onClick?: () => void;
}

export function DraggableCard({ item, onClick }: DraggableCardProps) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: item.itemId,
    data: { item },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    opacity: isDragging ? 0.5 : 1,
    cursor: 'grab',
  };

  return (
    <div ref={setNodeRef} style={style} {...listeners} {...attributes}>
      <CalendarCard item={item} onClick={onClick} />
    </div>
  );
}
