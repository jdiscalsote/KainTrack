export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function getSurroundingDates(centerDateKey: string): Array<{
  dateKey: string;
  weekdayShort: string;
  dayNumber: number;
  isToday: boolean;
}> {
  const center = parseDateKey(centerDateKey);
  const todayKey = toDateKey(new Date());
  const days: Array<{
    dateKey: string;
    weekdayShort: string;
    dayNumber: number;
    isToday: boolean;
  }> = [];

  for (let offset = -5; offset <= 1; offset++) {
    const d = new Date(center);
    d.setDate(center.getDate() + offset);
    const key = toDateKey(d);
    days.push({
      dateKey: key,
      weekdayShort: d.toLocaleDateString("en-US", { weekday: "narrow" }),
      dayNumber: d.getDate(),
      isToday: key === todayKey,
    });
  }

  return days;
}

export function formatFriendlyDate(dateKey: string): string {
  const todayKey = toDateKey(new Date());
  if (dateKey === todayKey) {
    return "Today";
  }
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  if (dateKey === toDateKey(yesterday)) {
    return "Yesterday";
  }
  const parsed = parseDateKey(dateKey);
  return parsed.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

export function suggestMealTypeByTime(): "breakfast" | "lunch" | "dinner" | "snacks" {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 11) return "breakfast";
  if (hour >= 11 && hour < 15) return "lunch";
  if (hour >= 18 && hour < 23) return "dinner";
  return "snacks";
}
