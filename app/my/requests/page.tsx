"use client";

import Link from "next/link";
import { useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { CATEGORY_LABELS, STATUS_LABELS } from "../../../lib/labels";
import { AutomationFeed } from "../../../components/AutomationFeed";

export default function MyRequestsPage() {
  const requests = useQuery(api.loans.myRequests);

  return (
    <section className="section" style={{ marginTop: 0 }}>
      <h2>My requests</h2>
      <p className="section-lead">Tools you have asked to borrow.</p>

      {requests === undefined && <p className="muted">Loading…</p>}
      {requests?.length === 0 && (
        <p className="muted">
          No requests yet. <Link href="/browse">Browse tools</Link>
        </p>
      )}

      <div>
        {requests?.map((loan) => (
          <article key={loan._id} className="loan-row" style={{ display: "block" }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: "0.5rem" }}>
              <div>
                <strong>{loan.toolName}</strong>
                <div className="meta">
                  {CATEGORY_LABELS[loan.toolCategory] ?? loan.toolCategory} ·{" "}
                  {loan.startDate} → {loan.endDate} · Lender: {loan.lenderName}{" "}
                  {loan.trustedLender && (
                    <span className="trusted">Trusted lender</span>
                  )}
                </div>
              </div>
              <span className={`pill pill-${loan.status}`}>
                {STATUS_LABELS[loan.status] ?? loan.status}
              </span>
            </div>
            <div className="panel">
              <h3 style={{ fontSize: "0.95rem", margin: 0 }}>Automation activity</h3>
              <AutomationFeed loanId={loan._id} />
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
