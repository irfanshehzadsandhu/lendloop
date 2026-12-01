"use client";

import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { CATEGORY_LABELS, STATUS_LABELS } from "../../lib/labels";
import { AutomationFeed } from "../../components/AutomationFeed";

export default function AdminPage() {
  const me = useQuery(api.users.me);
  const users = useQuery(
    api.users.listUsers,
    me?.role === "admin" ? {} : "skip",
  );
  const loans = useQuery(
    api.loans.listAllAdmin,
    me?.role === "admin" ? {} : "skip",
  );
  const tools = useQuery(
    api.tools.listAuthenticated,
    me?.role === "admin" ? {} : "skip",
  );
  const adminRemove = useMutation(api.tools.adminRemove);
  const setTrusted = useMutation(api.users.setTrustedLender);

  if (me === undefined) {
    return <p className="muted">Loading…</p>;
  }

  if (me === null || me.role !== "admin") {
    return (
      <section className="section" style={{ marginTop: 0 }}>
        <h2>Admin</h2>
        <p className="error">Forbidden. Admin role required.</p>
      </section>
    );
  }

  return (
    <section className="section" style={{ marginTop: 0 }}>
      <h2>Admin</h2>
      <p className="section-lead">
        Remove any listing, view all loans, and mark trusted lenders.
      </p>

      <h3 style={{ fontFamily: "var(--font-display)" }}>Users</h3>
      <ul className="tool-list">
        {users?.map((u) => (
          <li key={u._id}>
            <div>
              <strong>{u.name}</strong>
              <div className="meta">
                {u.email} · {u.role}
                {u.trustedLender && (
                  <span className="trusted"> · Trusted lender</span>
                )}
              </div>
            </div>
            <div className="btn-row">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() =>
                  void setTrusted({
                    userId: u._id,
                    trusted: !u.trustedLender,
                  })
                }
              >
                {u.trustedLender ? "Revoke trusted" : "Mark trusted"}
              </button>
            </div>
          </li>
        ))}
      </ul>

      <h3 style={{ fontFamily: "var(--font-display)", marginTop: "2rem" }}>
        Listings
      </h3>
      <ul className="tool-list">
        {tools?.map((t) => (
          <li key={t._id}>
            <div>
              <strong>{t.name}</strong>
              <div className="meta">
                {CATEGORY_LABELS[t.category]} · Owner: {t.ownerName} ·{" "}
                <span className={`pill pill-${t.status}`}>
                  {STATUS_LABELS[t.status]}
                </span>
              </div>
            </div>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => void adminRemove({ toolId: t._id })}
            >
              Remove
            </button>
          </li>
        ))}
      </ul>

      <h3 style={{ fontFamily: "var(--font-display)", marginTop: "2rem" }}>
        All loans
      </h3>
      <div>
        {loans?.map((loan) => (
          <article key={loan._id} className="loan-row" style={{ display: "block" }}>
            <div>
              <strong>{loan.toolName}</strong>
              <div className="meta">
                {loan.borrowerName} ← {loan.lenderName} · {loan.startDate} →{" "}
                {loan.endDate} ·{" "}
                <span className={`pill pill-${loan.status}`}>
                  {STATUS_LABELS[loan.status] ?? loan.status}
                </span>
              </div>
            </div>
            <div className="panel">
              <AutomationFeed loanId={loan._id} />
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
