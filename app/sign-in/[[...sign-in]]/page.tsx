import { SignIn } from "@clerk/nextjs";

export default function SignInPage() {
  return (
    <div style={{ display: "flex", justifyContent: "center", padding: "2rem 0" }}>
      <SignIn
        forceRedirectUrl="/browse"
        signUpUrl="/sign-up"
      />
    </div>
  );
}
