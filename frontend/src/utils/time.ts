export function formatTimeLabel(date: Date = new Date()): string {
  return date.toLocaleTimeString("en-PK", {
    hour: "2-digit",
    minute: "2-digit",
  });
}
