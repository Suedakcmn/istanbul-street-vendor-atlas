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

export function AppHeader() {
  const { user, loading } = useAuth();
  const profile = useProfile(user?.id);
  const navigate = useNavigate();
  return (
    <header className="relative z-40 border-b border-border/70 bg-background/95 backdrop-blur-md">
      <div className="mx-auto flex h-[76px] max-w-[1480px] items-center justify-between gap-4 px-5 md:px-8">
        <Logo />
        <nav className="hidden items-center gap-1 md:flex" aria-label="Ana menü">
          <Link to="/" className="button-ghost"><MapPin className="h-4 w-4" /> Keşfet</Link>
          <Link to="/account" className="button-ghost"><Heart className="h-4 w-4" /> Taleplerim</Link>
          <Link to="/vendor-dashboard" className="button-ghost"><Store className="h-4 w-4" /> Satıcı ol</Link>
          <Link to="/belediye" className="button-ghost"><Landmark className="h-4 w-4" /> Belediye paneli</Link>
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
    </header>
  );
}
