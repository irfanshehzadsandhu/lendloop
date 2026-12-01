"use client";

import { ClerkProvider, useAuth } from "@clerk/nextjs";
import { ConvexProviderWithClerk } from "convex/react-clerk";
import { ConvexReactClient } from "convex/react";
import { ReactNode, useEffect, useState } from "react";
import { useMutation } from "convex/react";
import { api } from "../convex/_generated/api";

function EnsureUser() {
  const { isSignedIn } = useAuth();
  const ensureUser = useMutation(api.users.ensureUser);

  useEffect(() => {
    if (isSignedIn) {
      void ensureUser().catch(() => {
        // Profile sync may fail before Convex auth JWT is ready
      });
    }
  }, [isSignedIn, ensureUser]);

  return null;
}

function ConvexClerkTree({
  children,
  publishableKey,
  convexUrl,
}: {
  children: ReactNode;
  publishableKey: string;
  convexUrl: string;
}) {
  // Defer client construction to the browser to avoid prerender Math.random()
  const [convex, setConvex] = useState<ConvexReactClient | null>(null);

  useEffect(() => {
    setConvex(new ConvexReactClient(convexUrl));
  }, [convexUrl]);

  if (!convex) {
    return (
      <ClerkProvider
        publishableKey={publishableKey}
        afterSignOutUrl="/"
        signInFallbackRedirectUrl="/browse"
        signUpFallbackRedirectUrl="/browse"
      >
        <div className="page muted" style={{ paddingTop: "2rem" }}>
          Loading…
        </div>
      </ClerkProvider>
    );
  }

  return (
    <ClerkProvider
      publishableKey={publishableKey}
      afterSignOutUrl="/"
      signInFallbackRedirectUrl="/browse"
      signUpFallbackRedirectUrl="/browse"
    >
      <ConvexProviderWithClerk client={convex} useAuth={useAuth}>
        <EnsureUser />
        {children}
      </ConvexProviderWithClerk>
    </ClerkProvider>
  );
}

export function Providers({ children }: { children: ReactNode }) {
  const publishableKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;

  if (!publishableKey || !convexUrl) {
    return (
      <>
        <div
          style={{
            padding: "0.75rem 1.25rem",
            background: "#f3e2c8",
            color: "#5a3a10",
            fontSize: "0.95rem",
          }}
        >
          Configure Clerk + Convex in <code>.env.local</code> (see{" "}
          <code>.env.example</code> and README) to enable auth and data.
        </div>
        {children}
      </>
    );
  }

  return (
    <ConvexClerkTree publishableKey={publishableKey} convexUrl={convexUrl}>
      {children}
    </ConvexClerkTree>
  );
}
