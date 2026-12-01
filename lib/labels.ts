export const CATEGORY_LABELS: Record<string, string> = {
  power_tools: "Power tools",
  garden: "Garden",
  kitchen: "Kitchen",
  camping: "Camping",
  other: "Other",
};

export const CONDITION_LABELS: Record<string, string> = {
  new: "New",
  good: "Good",
  fair: "Fair",
  worn: "Worn",
};

export const STATUS_LABELS: Record<string, string> = {
  available: "Available",
  lent: "On loan",
  removed: "Removed",
  pending: "Pending",
  approved: "Approved",
  declined: "Declined",
  returned: "Returned",
  overdue: "Overdue",
};

export const CATEGORIES = [
  "power_tools",
  "garden",
  "kitchen",
  "camping",
  "other",
] as const;

export const CONDITIONS = ["new", "good", "fair", "worn"] as const;

export function relativeTime(ts: number): string {
  const seconds = Math.floor((Date.now() - ts) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "1 day ago";
  return `${days} days ago`;
}
