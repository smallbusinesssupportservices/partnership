import { useState, useMemo } from 'react';
import { DndContext, DragOverlay, pointerWithin, MouseSensor, TouchSensor, useSensor, useSensors } from '@dnd-kit/core';
import type { DragEndEvent, DragStartEvent } from '@dnd-kit/core';
import { useProfileContent } from '@/hooks/useProfileContent';
import { useUpdateContentSchedule } from '@/hooks/useUpdateContentSchedule';
import { CalendarCard } from './CalendarCard';
import { DraggableCard } from './DraggableCard';
import { DroppableCell } from './DroppableCell';
import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { ContentItem } from '@/api/types';

interface CalendarWeekViewProps {
  profileId: string;
  onItemClick?: (item: ContentItem) => void;
}

const PLATFORMS = ['facebook', 'instagram', 'linkedin'] as const;
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function getWeekDates(date: Date): Date[] {
  const start = new Date(date);
  start.setDate(start.getDate() - start.getDay()); // Start of week (Sunday)

  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    return d;
  });
}

function formatDateKey(date: Date): string {
  return date.toISOString().split('T')[0]; // "2026-02-03"
}

function formatDateDisplay(date: Date): string {
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function CalendarWeekView({ profileId, onItemClick }: CalendarWeekViewProps) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [activeDragItem, setActiveDragItem] = useState<ContentItem | null>(null);
  const weekDates = useMemo(() => getWeekDates(currentDate), [currentDate]);

  const { data: allItems = [], isLoading } = useProfileContent(profileId);
  const updateSchedule = useUpdateContentSchedule();

  // Configure sensors with activation constraints
  // This allows clicks to pass through while still enabling drag
  const mouseSensor = useSensor(MouseSensor, {
    activationConstraint: {
      distance: 8, // 8px movement required to start drag
    },
  });

  const touchSensor = useSensor(TouchSensor, {
    activationConstraint: {
      delay: 200, // 200ms hold required on touch
      tolerance: 5, // 5px tolerance during delay
    },
  });

  const sensors = useSensors(mouseSensor, touchSensor);

  // Separate scheduled vs unscheduled approved items
  const { scheduledItems, readyToSchedule } = useMemo(() => {
    const scheduled: ContentItem[] = [];
    const ready: ContentItem[] = [];

    allItems.forEach((item) => {
      if (item.scheduledFor) {
        scheduled.push(item);
      } else if (item.status === 'approved') {
        ready.push(item);
      }
    });

    return { scheduledItems: scheduled, readyToSchedule: ready };
  }, [allItems]);

  // Group scheduled items by date + platform
  const gridItems = useMemo(() => {
    const grid: Record<string, ContentItem[]> = {};

    scheduledItems.forEach((item) => {
      if (!item.scheduledFor) return;
      const dateKey = item.scheduledFor.split('T')[0];
      const key = `${dateKey}-${item.platformKey}`;
      if (!grid[key]) grid[key] = [];
      grid[key].push(item);
    });

    return grid;
  }, [scheduledItems]);

  const goToPrevWeek = () => {
    const newDate = new Date(currentDate);
    newDate.setDate(newDate.getDate() - 7);
    setCurrentDate(newDate);
  };

  const goToNextWeek = () => {
    const newDate = new Date(currentDate);
    newDate.setDate(newDate.getDate() + 7);
    setCurrentDate(newDate);
  };

  const goToToday = () => {
    setCurrentDate(new Date());
  };

  const handleDragStart = (event: DragStartEvent) => {
    const item = event.active.data.current?.item as ContentItem | undefined;
    if (item) {
      setActiveDragItem(item);
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveDragItem(null);

    if (!over) return;

    const item = active.data.current?.item as ContentItem | undefined;
    if (!item) return;

    // Parse droppable ID: "2026-01-30-facebook"
    const overId = over.id as string;
    const parts = overId.split('-');
    const platform = parts.pop(); // last part is platform
    const dateKey = parts.join('-'); // rest is date

    // Validate same platform
    if (item.platformKey !== platform) {
      return;
    }

    // Schedule the item (default to 9 AM local time, converted to UTC)
    const localDate = new Date(`${dateKey}T09:00:00`);
    const scheduledFor = localDate.toISOString();

    updateSchedule.mutate({
      bucketId: item.bucketId,
      itemId: item.itemId,
      scheduledFor,
      status: 'scheduled',
    });
  };

  if (isLoading) {
    return <div className="p-4">Loading calendar...</div>;
  }

  const todayKey = formatDateKey(new Date());

  return (
    <DndContext
      sensors={sensors}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      collisionDetection={pointerWithin}
    >
      <div className="flex gap-4 h-full">
        {/* Main Calendar Grid */}
        <div className="flex-1">
          {/* Header with navigation */}
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold">
              {weekDates[0].toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
            </h2>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={goToPrevWeek}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button variant="outline" size="sm" onClick={goToToday}>
                Today
              </Button>
              <Button variant="outline" size="sm" onClick={goToNextWeek}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Calendar Grid */}
          <div className="border rounded-lg overflow-hidden">
            {/* Day Headers */}
            <div className="grid grid-cols-8 bg-gray-50 border-b">
              <div className="p-2 text-sm font-medium text-gray-500 border-r">Platform</div>
              {weekDates.map((date, i) => {
                const dateKey = formatDateKey(date);
                const isToday = dateKey === todayKey;
                return (
                  <div
                    key={i}
                    className={`p-2 text-center text-sm ${isToday ? 'bg-blue-50 font-semibold' : ''}`}
                  >
                    <div className="font-medium">{DAYS[date.getDay()]}</div>
                    <div className="text-gray-500">{formatDateDisplay(date)}</div>
                  </div>
                );
              })}
            </div>

            {/* Platform Rows */}
            {PLATFORMS.map((platform) => (
              <div key={platform} className="grid grid-cols-8 border-b last:border-b-0">
                {/* Platform Label */}
                <div className="p-2 bg-gray-50 border-r flex items-center gap-2">
                  <span>
                    {platform === 'facebook' && '📘'}
                    {platform === 'instagram' && '📸'}
                    {platform === 'linkedin' && '💼'}
                  </span>
                  <span className="text-sm font-medium capitalize">{platform}</span>
                </div>

                {/* Day Cells - Now Droppable */}
                {weekDates.map((date) => {
                  const dateKey = formatDateKey(date);
                  const cellKey = `${dateKey}-${platform}`;
                  const cellItems = gridItems[cellKey] || [];
                  const isToday = dateKey === todayKey;

                  return (
                    <DroppableCell
                      key={cellKey}
                      id={cellKey}
                      platform={platform}
                      isToday={isToday}
                    >
                      {cellItems.map((item) => (
                        <DraggableCard
                          key={item.itemId}
                          item={item}
                          onClick={() => onItemClick?.(item)}
                        />
                      ))}
                    </DroppableCell>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {/* Ready to Schedule Sidebar */}
        <div className="w-80 border rounded-lg p-3 bg-gray-50 flex-shrink-0">
          <h3 className="font-semibold mb-3 text-sm">Ready to Schedule</h3>
          <p className="text-xs text-gray-500 mb-3">
            Drag approved content to the calendar to schedule.
          </p>
          <div className="space-y-2 max-h-[500px] overflow-y-auto">
            {readyToSchedule.length === 0 ? (
              <p className="text-sm text-gray-400 italic">
                No approved content yet. Approve items from the Buckets tab.
              </p>
            ) : (
              readyToSchedule.map((item) => (
                <DraggableCard
                  key={item.itemId}
                  item={item}
                  onClick={() => onItemClick?.(item)}
                />
              ))
            )}
          </div>
        </div>
      </div>

      {/* Drag Overlay - shows card being dragged */}
      <DragOverlay>
        {activeDragItem ? (
          <div className="opacity-80 rotate-3 scale-105">
            <CalendarCard item={activeDragItem} />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
