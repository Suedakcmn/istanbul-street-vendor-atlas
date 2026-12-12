import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { currentUser } from "@/lib/firebase";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const user = await currentUser().catch(() => null);
    if (!user || user.isAnonymous) throw redirect({ to: "/auth" });
  },
  component: () => <Outlet />,
});
