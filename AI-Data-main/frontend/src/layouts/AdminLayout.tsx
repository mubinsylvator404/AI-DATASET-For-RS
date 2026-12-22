import { BarChart3, Download, LayoutDashboard, ListChecks, LogOut, Menu, MessageSquareText, Settings2, Users, X } from "lucide-react";
import { Suspense, createContext, use, useEffect, useState } from "react";
import { NavLink, Navigate, Outlet, useLocation, useNavigate } from "react-router";
import { Button, Loading, Logo, Notice, ThemeButton, cx } from "../components/ui";
import { ApiError, api, messageOf } from "../services/api";

const links = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/admin/questions", label: "Questions", icon: ListChecks },
  { to: "/admin/responses", label: "Responses", icon: MessageSquareText },
  { to: "/admin/participants", label: "Participants", icon: Users },
  { to: "/admin/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/admin/export", label: "Export data", icon: Download },
  { to: "/admin/settings", label: "Import and settings", icon: Settings2 },
];
const AdminContext = createContext<string>("");
export const useAdminEmail = () => use(AdminContext);

export default function AdminLayout() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [email, setEmail] = useState<string | null>(null);
  const [state, setState] = useState<"checking" | "in" | "out" | string>("checking");
  const [open, setOpen] = useState(false);
  // Checked again on every page change, so an expired sign-in leads to the login page.
  useEffect(() => {
    setOpen(false);
    api<{ email: string }>("/admin/me")
      .then((r) => { setEmail(r.email); setState("in"); })
      .catch((e) => setState(e instanceof ApiError && e.status === 401 ? "out" : messageOf(e)));
  }, [pathname]);
  if (state === "out") return <Navigate to="/admin/login" replace state={{ from: pathname }} />;
  if (state === "checking") return <Loading />;
  if (state !== "in") return <div className="mx-auto max-w-lg p-8"><Notice>{state}</Notice></div>;

  const signOut = async () => {
    await api("/admin/logout", { method: "POST" }).catch(() => {});
    navigate("/admin/login", { replace: true });
  };
  return (
    <AdminContext value={email ?? ""}>
      <div lang="en" className="min-h-dvh lg:grid lg:grid-cols-[250px_1fr]">
        <aside className={cx("border-line bg-surface lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:border-r", "border-b lg:border-b-0")}>
          <div className="flex items-center justify-between px-4 py-3 lg:py-5">
            <Logo to="/admin" />
            <button type="button" className="inline-flex size-11 items-center justify-center rounded-xl hover:bg-sunken lg:hidden" aria-expanded={open} aria-label="Menu" onClick={() => setOpen(!open)}>
              {open ? <X aria-hidden /> : <Menu aria-hidden />}
            </button>
          </div>
          <nav className={cx("space-y-1 px-3 pb-3 lg:block lg:flex-1", !open && "hidden")}>
            {links.map(({ to, label, icon: Icon, end }) => (
              <NavLink key={to} to={to} end={end} className={({ isActive }) => cx("flex min-h-11 items-center gap-3 rounded-xl px-3 font-medium", isActive ? "bg-tint text-primary" : "text-muted hover:bg-sunken hover:text-ink")}>
                <Icon className="size-5" aria-hidden />{label}
              </NavLink>
            ))}
          </nav>
          <div className={cx("border-t border-line p-3 lg:block", !open && "hidden")}>
            <p className="truncate px-3 text-sm text-muted" title={email ?? ""}>{email}</p>
            <div className="mt-1 flex items-center justify-between"><Button look="ghost" onClick={signOut} className="!px-3"><LogOut className="size-4" aria-hidden />Sign out</Button><ThemeButton /></div>
          </div>
        </aside>
        <main className="min-w-0 px-4 py-6 sm:px-8 sm:py-8"><Suspense fallback={<Loading />}><Outlet /></Suspense></main>
      </div>
    </AdminContext>
  );
}
