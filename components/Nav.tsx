"use client";

import Link from "next/link";
import { Show, SignInButton, UserButton } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import { api } from "../convex/_generated/api";

function AuthenticatedNav() {
  const me = useQuery(api.users.me);

  return (
    <>
      <nav className="nav-links">
        <Link href="/browse">Browse</Link>
        <Link href="/my/listings">My listings</Link>
        <Link href="/my/requests">My requests</Link>
        <Link href="/incoming">Incoming</Link>
        {me?.role === "admin" && <Link href="/admin">Admin</Link>}
      </nav>
      <div className="nav-auth">
        <UserButton />
      </div>
    </>
  );
}

export function Nav() {
  const hasClerk = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);
  const hasConvex = Boolean(process.env.NEXT_PUBLIC_CONVEX_URL);

  if (!hasClerk || !hasConvex) {
    return (
      <header className="site-header">
        <div className="site-header-inner">
          <Link href="/" className="brand">
            LendLoop
          </Link>
        </div>
      </header>
    );
  }

  return (
    <header className="site-header">
      <div className="site-header-inner">
        <Link href="/" className="brand">
          LendLoop
        </Link>
        <Show when="signed-in">
          <AuthenticatedNav />
        </Show>
        <Show when="signed-out">
          <div className="nav-auth" style={{ marginLeft: "auto" }}>
            <SignInButton mode="modal">
              <button type="button" className="btn btn-primary">
                Sign in
              </button>
            </SignInButton>
          </div>
        </Show>
      </div>
    </header>
  );
}
