export const dynamic = "force-dynamic";

// Each page checks the login itself (see requireAdmin), so there is deliberately no check here.
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return children;
}
