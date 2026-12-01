"use client";

import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { CATEGORY_LABELS, STATUS_LABELS } from "../../lib/labels";
import { AutomationFeed } from "../../components/AutomationFeed";

export default function IncomingPage() {
  const incoming = useQuery(api.loans.incomingRequests);
  const approve = useMutation(api.loans.approve);
  const decline = useMutation(api.loans.decline);
  const markReturned = useMutation(api.loans.markReturned);

  return (
    <section className="section" style={{ marginTop: 0 }}>
      <h2>Incoming requests</h2>
      <p className="section-lead">
        Approve or decline borrow requests on your tools; mark loans returned.
      </p>

      {incoming === undefined && <p className="muted">Loading…</p>}
      {incoming?.length === 0 && (
        <p className="muted">No incoming requests yet.</p>
      )}

      <div>
        {incoming?.map((loan) => (
          <article key={loan._id} className="loan-row" style={{ display: "block" }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: "0.5rem" }}>
              <div>
                <strong>{loan.toolName}</strong>
                <div className="meta">
                  {CATEGORY_LABELS[loan.toolCategory] ?? loan.toolCategory} ·{" "}
                  {loan.startDate} → {loan.endDate} · Borrower: {loan.borrowerName}
                </div>
              </div>
              <span className={`pill pill-${loan.status}`}>
                {STATUS_LABELS[loan.status] ?? loan.status}
              </span>
            </div>
            <div className="btn-row" style={{ marginTop: "0.65rem" }}>
              {loan.status === "pending" && (
                <>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => void approve({ loanId: loan._id })}
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => void decline({ loanId: loan._id })}
                  >
                    Decline
                  </button>
                </>
              )}
              {(loan.status === "approved" || loan.status === "overdue") && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => void markReturned({ loanId: loan._id })}
                >
                  Mark returned
                </button>
              )}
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
