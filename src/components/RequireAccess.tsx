// Wraps a staff or admin page. Shows the page only to a signed-in person with
// the right role; otherwise sends them to sign in, to choose a new password,
// or explains why they cannot see it. Renders a plain "Loading" on the server
// and first paint, so there is no hydration mismatch.

import { useEffect, type ReactNode } from "react";
import { createContext, useContext } from "react";
import { Button } from "@/components/ui/button";
import { readRunnerName, signOut, useAccount, type Account } from "@/lib/account";

type Ready = { account: Account; isAdmin: boolean; isStaff: boolean };
const AccountContext = createContext<Ready | null>(null);

/** The signed-in person inside a RequireAccess page. */
export function useSignedIn(): Ready {
  const v = useContext(AccountContext);
  if (!v) throw new Error("useSignedIn must be used inside RequireAccess");
  return v;
}

function currentPath() {
  return window.location.pathname + window.location.search;
}

export function RequireAccess({ role, children, allowFileRunner }: {
  role: "staff" | "admin";
  children: ReactNode;
  /**
   * Also let in a tutor who opened a lesson file without an account (/load).
   * Only the Host and preview pages: the database lets them drive only the
   * sessions they started from the file.
   */
  allowFileRunner?: boolean;
}) {
  const state = useAccount();

  // A file runner on any other page is treated as signed out (sent to sign in).
  const signedOut = state.status === "signed_out" || (state.status === "file_runner" && !allowFileRunner);
  const mustChange = state.status === "ready" && state.account.active && state.account.must_change_password;
  useEffect(() => {
    if (signedOut) window.location.replace(`/sign-in?next=${encodeURIComponent(currentPath())}`);
    else if (mustChange) window.location.replace(`/change-password?next=${encodeURIComponent(currentPath())}`);
  }, [signedOut, mustChange]);

  if (state.status === "loading" || signedOut || mustChange) return <Notice title="Loading…" />;

  if (state.status === "file_runner") {
    const account: Account = {
      id: state.id,
      email: "",
      display_name: readRunnerName() || null,
      active: true,
      must_change_password: false,
      roles: [],
    };
    return <AccountContext.Provider value={{ account, isAdmin: false, isStaff: false }}>{children}</AccountContext.Provider>;
  }

  if (state.status === "error")
    return (
      <Notice title="Sign-in is not ready yet">
        <p>The accounts part of the database has not been set up. An admin needs to run the package 2 SQL.</p>
        <p className="text-xs opacity-60 mt-2">{state.message}</p>
      </Notice>
    );

  const { account, isAdmin, isStaff } = state;
  if (!account.active)
    return (
      <Notice title="Your account is switched off">
        <p>Ask an admin if you think this is a mistake.</p>
        <SignOut />
      </Notice>
    );

  const allowed = role === "admin" ? isAdmin : isStaff;
  if (!allowed)
    return (
      <Notice title={role === "admin" ? "Admins only" : "No access yet"}>
        <p>
          {role === "admin"
            ? "This page is for the admin team."
            : "Your account has not been given access. Ask an admin to add you as staff."}
        </p>
        <div className="flex gap-3 justify-center mt-6">
          {role === "admin" && isStaff && (
            <a href="/staff">
              <Button>My lessons</Button>
            </a>
          )}
          <SignOut />
        </div>
      </Notice>
    );

  return <AccountContext.Provider value={{ account, isAdmin, isStaff }}>{children}</AccountContext.Provider>;
}

function SignOut() {
  return (
    <Button variant="outline" onClick={() => void signOut()}>
      Sign out
    </Button>
  );
}

export function Notice({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="min-h-screen bg-immersive bg-grid flex items-center justify-center p-6">
      <div className="max-w-md text-center space-y-3">
        <h1 className="text-3xl font-extrabold text-glow">{title}</h1>
        {children && <div className="text-muted-foreground">{children}</div>}
      </div>
    </div>
  );
}
