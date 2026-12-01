"use client";

import { Show, SignInButton } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import Link from "next/link";
import { api } from "../convex/_generated/api";
import { CATEGORY_LABELS } from "../lib/labels";

function PublicToolList() {
  const tools = useQuery(api.tools.listAvailablePublic);

  return (
    <section className="section">
      <h2>Available nearby</h2>
      <p className="section-lead">
        Name and category only — sign in to request a loan.
      </p>
      {tools === undefined && <p className="muted">Loading tools…</p>}
      {tools && tools.length === 0 && (
        <p className="muted">No tools listed yet. Be the first to lend.</p>
      )}
      {tools && tools.length > 0 && (
        <ul className="tool-list">
          {tools.map((t) => (
            <li key={t._id}>
              <div>
                <strong>{t.name}</strong>
                <div className="meta">
                  {CATEGORY_LABELS[t.category] ?? t.category}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function HomePage() {
  const configured =
    Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) &&
    Boolean(process.env.NEXT_PUBLIC_CONVEX_URL);

  return (
    <>
      <section className="hero">
        <h1>LendLoop</h1>
        <p className="tagline">Borrow what you need. Lend what you don’t.</p>
        <div className="hero-actions">
          {configured ? (
            <>
              <Show when="signed-out">
                <SignInButton mode="modal">
                  <button type="button" className="btn btn-primary">
                    Sign in to lend or borrow
                  </button>
                </SignInButton>
              </Show>
              <Show when="signed-in">
                <Link href="/browse" className="btn btn-primary">
                  Browse tools
                </Link>
                <Link href="/my/listings" className="btn btn-ghost">
                  List a tool
                </Link>
              </Show>
            </>
          ) : (
            <button type="button" className="btn btn-primary" disabled>
              Sign in to lend or borrow
            </button>
          )}
        </div>
      </section>

      {configured ? (
        <PublicToolList />
      ) : (
        <section className="section">
          <h2>Available nearby</h2>
          <p className="muted">Connect Convex to load the public tool list.</p>
        </section>
      )}
    </>
  );
}
