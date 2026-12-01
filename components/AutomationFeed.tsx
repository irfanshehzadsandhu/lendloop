"use client";

import { useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import { Id } from "../convex/_generated/dataModel";
import { relativeTime } from "../lib/labels";

export function AutomationFeed({ loanId }: { loanId: Id<"loans"> }) {
  const events = useQuery(api.automation.eventsForLoan, { loanId });

  if (events === undefined) {
    return <p className="muted">Loading activity…</p>;
  }

  if (events.length === 0) {
    return <p className="muted">No automation activity yet.</p>;
  }

  return (
    <ul className="activity-list">
      {events.map((e) => (
        <li key={e._id}>
          <span className={`pill pill-${e.status}`}>{e.type.replace(/_/g, " ")}</span>
          <span>{e.payloadSummary}</span>
          <time dateTime={new Date(e.createdAt).toISOString()}>
            {relativeTime(e.createdAt)}
          </time>
        </li>
      ))}
    </ul>
  );
}
