import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "@tanstack/react-router";
import { onAuthStateChanged, signOut as firebaseSignOut } from "firebase/auth";
import { firebaseAuth, firebaseConfigured } from "@/lib/firebase";

export type AppUser = {
  id: string;
  email: string | null;
  displayName: string | null;
};

type AuthContextValue = {
  user: AppUser | null;
  loading: boolean;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    if (!firebaseConfigured) {
      setLoading(false);
      return;
    }
    let first = true;
    return onAuthStateChanged(firebaseAuth(), (next) => {
      // Anonim oturum (belediye paneli, örnek veri) hesap sayılmaz.
      setUser(next && !next.isAnonymous ? { id: next.uid, email: next.email, displayName: next.displayName } : null);
      setLoading(false);
      if (!first) void router.invalidate();
      first = false;
    });
  }, [router]);

  const value = useMemo<AuthContextValue>(() => ({
    user,
    loading,
    signOut: async () => {
      await firebaseSignOut(firebaseAuth());
      setUser(null);
    },
  }), [loading, user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}

