import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  ReactNode,
} from "react";

const AUTH_URL = import.meta.env.VITE_AUTH_URL as string | undefined;
if (!AUTH_URL) {
  throw new Error("VITE_AUTH_URL environment variable is required");
}

export interface User {
  email: string;
  name: string;
  picture: string;
  family_name?: string;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (googleToken: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  login: async () => {
    throw new Error("useAuth must be used within an AuthProvider");
  },
  logout: async () => {
    throw new Error("useAuth must be used within an AuthProvider");
  },
});

const SSO_CHANNEL = "vjstartup_sso";

type SSOMessage =
  | { type: "LOGIN"; user: User }
  | { type: "LOGOUT" };

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const channelRef = useRef<BroadcastChannel | null>(null);

  useEffect(() => {
    // Restore session from HttpOnly cookie
    fetch(`${AUTH_URL}/check-auth`, {
      method: "GET",
      credentials: "include",
    })
      .then((res) => res.json())
      .then((data: { logged_in: boolean; user?: User }) => {
        if (data.logged_in && data.user) {
          setUser(data.user);
        }
      })
      .catch((err) => {
        // Not logged in or network error – silently ignore to keep loading false
        if (import.meta.env.DEV) {
          console.error("Auth check failed:", err);
        }
      })
      .finally(() => {
        setLoading(false);
      });

    // BroadcastChannel for cross-tab / cross-app SSO sync
    const channel = new BroadcastChannel(SSO_CHANNEL);
    channelRef.current = channel;

    channel.onmessage = (event: MessageEvent<SSOMessage>) => {
      const msg = event.data;
      if (msg.type === "LOGIN") {
        setUser(msg.user);
      } else if (msg.type === "LOGOUT") {
        setUser(null);
      }
    };

    return () => {
      channel.close();
    };
  }, []);

  const login = async (googleToken: string): Promise<void> => {
    const res = await fetch(`${AUTH_URL}/auth/google`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: googleToken }),
    });

    if (!res.ok) {
      let message = `Login failed: ${res.status} ${res.statusText}`;
      try {
        const errData: { message?: string } = await res.json();
        if (errData.message) message = errData.message;
      } catch {
        // ignore JSON parse error on error response
      }
      throw new Error(message);
    }

    let data: { user: User };
    try {
      data = await res.json();
    } catch {
      throw new Error("Login failed: invalid response from auth server");
    }
    setUser(data.user);
    channelRef.current?.postMessage({ type: "LOGIN", user: data.user } satisfies SSOMessage);
  };

  const logout = async (): Promise<void> => {
    const res = await fetch(`${AUTH_URL}/logout`, {
      method: "POST",
      credentials: "include",
    });

    if (!res.ok) {
      throw new Error(`Logout failed: ${res.status} ${res.statusText}`);
    }

    setUser(null);
    channelRef.current?.postMessage({ type: "LOGOUT" } satisfies SSOMessage);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = (): AuthContextType => useContext(AuthContext);
