import { SignUp } from "@clerk/nextjs";

export default function SignUpPage() {
  return (
    <div style={{ display: "flex", justifyContent: "center", padding: "2rem 0" }}>
      <SignUp
        forceRedirectUrl="/browse"
        signInUrl="/sign-in"
      />
    </div>
  );
}
