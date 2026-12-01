import { describe, expect, it } from "vitest";
import {
  CATEGORY_LABELS,
  CONDITION_LABELS,
  STATUS_LABELS,
  relativeTime,
} from "./labels";

describe("labels", () => {
  it("maps all expected categories", () => {
    expect(CATEGORY_LABELS.power_tools).toBe("Power tools");
    expect(CATEGORY_LABELS.garden).toBe("Garden");
    expect(CATEGORY_LABELS.kitchen).toBe("Kitchen");
    expect(CATEGORY_LABELS.camping).toBe("Camping");
    expect(CATEGORY_LABELS.other).toBe("Other");
  });

  it("maps conditions and loan statuses", () => {
    expect(CONDITION_LABELS.good).toBe("Good");
    expect(STATUS_LABELS.pending).toBe("Pending");
    expect(STATUS_LABELS.overdue).toBe("Overdue");
  });

  it("formats relative time", () => {
    expect(relativeTime(Date.now())).toBe("just now");
    expect(relativeTime(Date.now() - 5 * 60_000)).toBe("5m ago");
    expect(relativeTime(Date.now() - 2 * 60 * 60_000)).toBe("2h ago");
    expect(relativeTime(Date.now() - 24 * 60 * 60_000)).toBe("1 day ago");
    expect(relativeTime(Date.now() - 3 * 24 * 60 * 60_000)).toBe("3 days ago");
  });
});
