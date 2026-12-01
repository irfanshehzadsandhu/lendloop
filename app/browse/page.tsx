"use client";

import { FormEvent, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { Id } from "../../convex/_generated/dataModel";
import {
  CATEGORIES,
  CATEGORY_LABELS,
  CONDITION_LABELS,
  STATUS_LABELS,
} from "../../lib/labels";

export default function BrowsePage() {
  const [category, setCategory] = useState<string>("");
  const tools = useQuery(api.tools.listAuthenticated, {
    category: category
      ? (category as (typeof CATEGORIES)[number])
      : undefined,
  });
  const createRequest = useMutation(api.loans.createRequest);
  const [requesting, setRequesting] = useState<Id<"tools"> | null>(null);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  async function submitRequest(e: FormEvent, toolId: Id<"tools">) {
    e.preventDefault();
    setMessage(null);
    try {
      await createRequest({ toolId, startDate, endDate });
      setMessage("Request sent.");
      setRequesting(null);
      setStartDate("");
      setEndDate("");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Request failed");
    }
  }

  return (
    <section className="section" style={{ marginTop: 0 }}>
      <h2>Browse tools</h2>
      <p className="section-lead">
        Filter by category and request a date range from the owner.
      </p>

      <div className="toolbar">
        <label>
          Category
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">All</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABELS[c]}
              </option>
            ))}
          </select>
        </label>
      </div>

      {message && <p className="muted">{message}</p>}
      {tools === undefined && <p className="muted">Loading…</p>}

      <ul className="tool-list">
        {tools?.map((t) => (
          <li key={t._id}>
            <div>
              <strong>{t.name}</strong>
              <div className="meta">
                {CATEGORY_LABELS[t.category]} · {CONDITION_LABELS[t.condition]} ·{" "}
                <span className={`pill pill-${t.status}`}>
                  {STATUS_LABELS[t.status]}
                </span>
                {t.trustedLender && <span className="trusted">Trusted lender</span>}
              </div>
              <p className="muted" style={{ margin: "0.35rem 0 0" }}>
                {t.description}
              </p>
              <p className="muted" style={{ margin: "0.2rem 0 0" }}>
                Lender: {t.ownerName}
              </p>
              {requesting === t._id && (
                <form
                  className="stack-form"
                  style={{ marginTop: "0.75rem" }}
                  onSubmit={(e) => submitRequest(e, t._id)}
                >
                  <label>
                    Start
                    <input
                      type="date"
                      required
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                    />
                  </label>
                  <label>
                    End
                    <input
                      type="date"
                      required
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                    />
                  </label>
                  <div className="btn-row">
                    <button type="submit" className="btn btn-primary">
                      Send request
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={() => setRequesting(null)}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>
            <div className="btn-row">
              {t.status === "available" && requesting !== t._id && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setRequesting(t._id)}
                >
                  Request
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
