import { Link, useNavigate } from "@tanstack/react-router";
import { Heart, Landmark, MapPin, Store, UserRound } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useProfile } from "@/hooks/use-tabla";

export function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2.5" aria-label="Tabla ana sayfa">
      <span className="grid h-9 w-9 place-items-center rounded-full bg-primary font-display text-lg font-bold text-primary-foreground">t</span>
      <span className="font-display text-2xl font-bold tracking-tight">tabla<span className="text-primary">.</span></span>
    </Link>
  );
}

const NAV = [
  { to: "/", label: "Keşfet", icon: MapPin },
  { to: "/account", label: "Taleplerim", icon: Heart },
  { to: "/vendor-dashboard", label: "Satıcı ol", icon: Store },
  { to: "/belediye", label: "Belediye paneli", icon: Landmark },
] as const;

export function AppHeader() {
  const { user, loading } = useAuth();
  const profile = useProfile(user?.id);
  const navigate = useNavigate();
  return (
    <header className="relative z-40 border-b border-border/70 bg-background/95 backdrop-blur-md">
      <div className="mx-auto flex h-[76px] max-w-[1480px] items-center justify-between gap-4 px-5 md:px-8">
        <Logo />
        <nav className="hidden items-center gap-1 md:flex" aria-label="Ana menü">
          {NAV.map(({ to, label, icon: Icon }) => (
            <Link key={to} to={to} className="button-ghost"><Icon className="h-4 w-4" /> {label}</Link>
          ))}
        </nav>
        <button
          type="button"
          className="button-dark !min-h-10 !px-4"
          disabled={loading}
          onClick={() => void navigate({ to: user ? "/account" : "/auth" })}
        >
          <UserRound className="h-4 w-4" />
          <span className="max-w-32 truncate">{user ? profile?.ad ?? user.displayName ?? "Hesabım" : "Giriş yap"}</span>
        </button>
      </div>
      {/* Mobil: aynı sekmeler, yatay kaydırılabilir çip satırı */}
      <nav className="-mt-2 flex gap-2 overflow-x-auto px-5 pb-3 md:hidden" aria-label="Ana menü">
        {NAV.map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className="chip shrink-0"
            activeOptions={{ exact: to === "/" }}
            activeProps={{ "data-active": "true" } as Record<string, string>}
          >
            <Icon className="h-3.5 w-3.5" /> {label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
