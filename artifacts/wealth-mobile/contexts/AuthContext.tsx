import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Session, User } from "@supabase/supabase-js";
import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import { hasSupabaseConfig, supabase } from "@/lib/supabase";

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  loading: boolean;
  configured: boolean;
  isDemo: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signInDemo: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

// Local-only flag so the demo session survives a reload. Demo mode is a
// staging convenience for previewing the UI without a Supabase project; it
// never reaches a real backend (the API client sends no token, so protected
// data simply comes back empty).
const DEMO_FLAG_KEY = "wf-demo-session";

const DEMO_SESSION = {
  access_token: "demo",
  token_type: "bearer",
  expires_in: 3600,
  expires_at: Number.MAX_SAFE_INTEGER,
  refresh_token: "demo",
  user: {
    id: "demo-user",
    aud: "authenticated",
    role: "authenticated",
    email: "demo@wealthfolio.app",
    app_metadata: {},
    user_metadata: { name: "Demo" },
    created_at: new Date(0).toISOString(),
  },
} as unknown as Session;

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [isDemo, setIsDemo] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    if (!supabase) {
      // No Supabase configured — restore a demo session if one was started.
      AsyncStorage.getItem(DEMO_FLAG_KEY)
        .then((value) => {
          if (!mounted) return;
          if (value === "true") {
            setSession(DEMO_SESSION);
            setIsDemo(true);
          }
        })
        .finally(() => {
          if (mounted) setLoading(false);
        });
      return () => {
        mounted = false;
      };
    }

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      setLoading(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      loading,
      configured: hasSupabaseConfig,
      isDemo,
      signIn: async (email: string, password: string) => {
        if (!supabase) {
          throw new Error(
            "Supabase belum dikonfigurasi. Tambahkan EXPO_PUBLIC_SUPABASE_URL dan EXPO_PUBLIC_SUPABASE_ANON_KEY.",
          );
        }
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
      },
      signInDemo: async () => {
        await AsyncStorage.setItem(DEMO_FLAG_KEY, "true");
        setIsDemo(true);
        setSession(DEMO_SESSION);
      },
      signOut: async () => {
        if (supabase) await supabase.auth.signOut();
        await AsyncStorage.removeItem(DEMO_FLAG_KEY);
        setIsDemo(false);
        setSession(null);
      },
    }),
    [session, loading, isDemo],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
}
