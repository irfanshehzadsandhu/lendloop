"use client";

import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { Id } from "../../../convex/_generated/dataModel";
import { ToolForm, ToolFormValues } from "../../../components/ToolForm";
import {
  CATEGORY_LABELS,
  CONDITION_LABELS,
  STATUS_LABELS,
} from "../../../lib/labels";

export default function MyListingsPage() {
  const listings = useQuery(api.tools.myListings);
  const create = useMutation(api.tools.create);
  const update = useMutation(api.tools.update);
  const remove = useMutation(api.tools.remove);
  const [editing, setEditing] = useState<Id<"tools"> | null>(null);

  async function handleCreate(values: ToolFormValues) {
    await create(values);
  }

  async function handleUpdate(toolId: Id<"tools">, values: ToolFormValues) {
    await update({ toolId, ...values });
    setEditing(null);
  }

  return (
    <section className="section" style={{ marginTop: 0 }}>
      <h2>My listings</h2>
      <p className="section-lead">List tools you are willing to lend.</p>

      <ToolForm submitLabel="List tool" onSubmit={handleCreate} />

      <ul className="tool-list">
        {listings === undefined && <p className="muted">Loading…</p>}
        {listings?.length === 0 && (
          <p className="muted">You have not listed any tools yet.</p>
        )}
        {listings?.map((t) => (
          <li key={t._id}>
            <div>
              <strong>{t.name}</strong>
              <div className="meta">
                {CATEGORY_LABELS[t.category]} · {CONDITION_LABELS[t.condition]} ·{" "}
                <span className={`pill pill-${t.status}`}>
                  {STATUS_LABELS[t.status]}
                </span>
              </div>
              <p className="muted" style={{ margin: "0.35rem 0 0" }}>
                {t.description}
              </p>
              {editing === t._id && (
                <div style={{ marginTop: "0.75rem" }}>
                  <ToolForm
                    initial={t}
                    submitLabel="Save changes"
                    onSubmit={(values) => handleUpdate(t._id, values)}
                    onCancel={() => setEditing(null)}
                  />
                </div>
              )}
            </div>
            {editing !== t._id && (
              <div className="btn-row">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setEditing(t._id)}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => void remove({ toolId: t._id })}
                >
                  Delete
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
