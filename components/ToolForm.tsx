"use client";

import { FormEvent, useState } from "react";
import { CATEGORIES, CONDITIONS, CATEGORY_LABELS, CONDITION_LABELS } from "../lib/labels";

export type ToolFormValues = {
  name: string;
  category: (typeof CATEGORIES)[number];
  condition: (typeof CONDITIONS)[number];
  description: string;
};

type Props = {
  initial?: Partial<ToolFormValues>;
  submitLabel: string;
  onSubmit: (values: ToolFormValues) => Promise<void>;
  onCancel?: () => void;
};

export function ToolForm({ initial, submitLabel, onSubmit, onCancel }: Props) {
  const [name, setName] = useState(initial?.name ?? "");
  const [category, setCategory] = useState<ToolFormValues["category"]>(
    initial?.category ?? "garden",
  );
  const [condition, setCondition] = useState<ToolFormValues["condition"]>(
    initial?.condition ?? "good",
  );
  const [description, setDescription] = useState(initial?.description ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await onSubmit({ name, category, condition, description });
      setName("");
      setDescription("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="stack-form" onSubmit={handleSubmit}>
      <label>
        Name
        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Cordless drill"
        />
      </label>
      <label>
        Category
        <select
          value={category}
          onChange={(e) =>
            setCategory(e.target.value as ToolFormValues["category"])
          }
        >
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {CATEGORY_LABELS[c]}
            </option>
          ))}
        </select>
      </label>
      <label>
        Condition
        <select
          value={condition}
          onChange={(e) =>
            setCondition(e.target.value as ToolFormValues["condition"])
          }
        >
          {CONDITIONS.map((c) => (
            <option key={c} value={c}>
              {CONDITION_LABELS[c]}
            </option>
          ))}
        </select>
      </label>
      <label>
        Description
        <textarea
          required
          rows={3}
          maxLength={500}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Short note for neighbors"
        />
      </label>
      {error && <p className="error">{error}</p>}
      <div className="btn-row">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? "Saving…" : submitLabel}
        </button>
        {onCancel && (
          <button type="button" className="btn btn-ghost" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
