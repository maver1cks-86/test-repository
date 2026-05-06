import {
  LayoutDashboard,
  BookOpen,
  GraduationCap,
  Banknote,
  FlaskConical,
  Trophy,
  Package,
  LogIn,
  LogOut,
  Crown,
  Search,
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { NavLink, useLocation } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useState } from "react";
import { ROUTES } from "@/lib/routeConstants";

const primaryNavItems = [
  { title: "Funded Research", url: ROUTES.FUNDED_PROJECTS, icon: FlaskConical },
  { title: "Consultancy Works", url: ROUTES.CONSULTANCY_WORKS, icon: Banknote },
  { title: "Academic Projects", url: ROUTES.ACADEMIC_PROJECTS, icon: GraduationCap },
  { title: "Publications", url: ROUTES.PUBLICATIONS, icon: BookOpen },
  { title: "IPR Repository", url: ROUTES.IPR_REPOSITORY, icon: ShieldCheck },
  { title: "Awards", url: ROUTES.AWARDS, icon: Trophy },
];

const secondaryNavItems = [
  { title: "Research Labs Soon", url: ROUTES.RESEARCH_LABS, icon: FlaskConical, placeholder: true },
  { title: "Materials Soon", url: ROUTES.MATERIALS, icon: Package, placeholder: true },
  { title: "Dashboard", url: ROUTES.DASHBOARD, icon: LayoutDashboard },
];

export function AppSidebar() {
  const { user, signOut } = useAuth();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);

  const isActive = (url: string) =>
    url === "/" ? location.pathname === "/" : location.pathname.startsWith(url);

  const isAdmin = user?.role === 'admin';

  return (
    <div
      className="relative overflow-visible flex flex-col h-screen sticky top-0 transition-all duration-300 shrink-0"
      style={{
        width: collapsed ? 64 : 280,
        backgroundColor: "#1E3A8A",
        borderRight: "1px solid rgba(255,255,255,0.1)",
      }}
    >
      {/* Header */}
      <div
        className="flex items-center gap-3 p-4 border-b"
        style={{ borderColor: "rgba(255,255,255,0.1)" }}
      >
        <button
          type="button"
          onClick={() => {
            if (collapsed) setCollapsed(false);
          }}
          className="flex items-center justify-center rounded-lg shrink-0"
          aria-label={collapsed ? "Expand sidebar" : "Sidebar logo"}
          title={collapsed ? "Expand menu" : "AcademicHub"}
          style={{ width: 36, height: 36, backgroundColor: "#2563EB" }}
        >
          <GraduationCap size={20} color="white" />
        </button>
        {!collapsed && (
          <div>
            <p className="font-bold text-white text-sm leading-tight">AcademicHub</p>
            <p className="text-xs" style={{ color: "rgba(255,255,255,0.6)" }}>
              Research Portal
            </p>
          </div>
        )}
      </div>

      {/* Floating edge toggle: visible even when collapsed to 64px */}
      <button
        type="button"
        onClick={() => setCollapsed(!collapsed)}
        className="absolute top-4 -right-3 z-20 text-white opacity-90 hover:opacity-100 p-1.5 rounded-full border shadow"
        style={{ borderColor: "rgba(255,255,255,0.25)", backgroundColor: "#1E40AF" }}
        aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        title={collapsed ? "Expand menu" : "Collapse menu"}
      >
        {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
      </button>

      {/* User role badge */}
      {user && !collapsed && (
        <div
          className="mx-3 mt-3 px-3 py-2 rounded-lg flex items-center gap-2"
          style={{ backgroundColor: isAdmin ? "rgba(234,179,8,0.15)" : "rgba(255,255,255,0.08)" }}
        >
          {isAdmin ? (
            <Crown size={14} style={{ color: "#EAB308" }} />
          ) : user.role === 'faculty' ? (
            <BookOpen size={14} style={{ color: "rgba(255,255,255,0.6)" }} />
          ) : (
            <GraduationCap size={14} style={{ color: "rgba(255,255,255,0.6)" }} />
          )}
          <div className="min-w-0">
            <p className="text-xs font-medium text-white truncate">{user.name || user.email}</p>
            <p
              className="text-xs capitalize"
              style={{ color: isAdmin ? "#EAB308" : "rgba(255,255,255,0.5)" }}
            >
              {isAdmin ? "Administrator" : user.role === 'faculty' ? "Faculty" : "Student"}
            </p>
          </div>
        </div>
      )}

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-4 px-2">
        {primaryNavItems.map((item) => {
          const active = isActive(item.url);
          return (
            <NavLink
              key={item.url}
              to={item.url}
              end={item.url === "/"}
              className="flex items-center gap-3 px-3 py-2.5 rounded-lg mb-1 transition-all duration-150 no-underline"
              style={{
                backgroundColor: active ? "#2563EB" : "transparent",
                color: active ? "#FFFFFF" : "rgba(255,255,255,0.75)",
                borderLeft: active ? "3px solid #DBEAFE" : "3px solid transparent",
              }}
              onMouseEnter={(e) => {
                if (!active) {
                  (e.currentTarget as HTMLElement).style.backgroundColor = "rgba(37,99,235,0.3)";
                  (e.currentTarget as HTMLElement).style.color = "#FFFFFF";
                }
              }}
              onMouseLeave={(e) => {
                if (!active) {
                  (e.currentTarget as HTMLElement).style.backgroundColor = "transparent";
                  (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.75)";
                }
              }}
            >
              <item.icon size={18} className="shrink-0" />
              {!collapsed && <span className="text-sm font-medium truncate">{item.title}</span>}
            </NavLink>
          );
        })}

        {/* Separator */}
        <div
          className="my-3 mx-2"
          style={{ height: 1, backgroundColor: "rgba(255,255,255,0.1)" }}
        />

        {/* Global Search shortcut */}
        {(() => {
          const active = isActive("/search");
          return (
            <NavLink
              to={ROUTES.GLOBAL_SEARCH}
              className="flex items-center gap-3 px-3 py-2.5 rounded-lg mb-1 transition-all duration-150 no-underline"
              style={{
                backgroundColor: active ? "#2563EB" : "transparent",
                color: active ? "#FFFFFF" : "rgba(255,255,255,0.75)",
                borderLeft: active ? "3px solid #DBEAFE" : "3px solid transparent",
              }}
              onMouseEnter={(e) => {
                if (!active) {
                  (e.currentTarget as HTMLElement).style.backgroundColor = "rgba(37,99,235,0.3)";
                  (e.currentTarget as HTMLElement).style.color = "#FFFFFF";
                }
              }}
              onMouseLeave={(e) => {
                if (!active) {
                  (e.currentTarget as HTMLElement).style.backgroundColor = "transparent";
                  (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.75)";
                }
              }}
            >
              <Search size={18} className="shrink-0" />
              {!collapsed && (
                <span className="flex-1 text-sm font-medium">Global Search</span>
              )}
              {!collapsed && (
                <kbd
                  className="text-[9px] px-1 py-0.5 rounded border font-mono"
                  style={{
                    borderColor: "rgba(255,255,255,0.2)",
                    backgroundColor: "rgba(255,255,255,0.08)",
                    color: "rgba(255,255,255,0.5)",
                  }}
                >
                  ⌘K
                </kbd>
              )}
            </NavLink>
          );
        })()}

        <div
          className="my-3 mx-2"
          style={{ height: 1, backgroundColor: "rgba(255,255,255,0.1)" }}
        />

        {secondaryNavItems.map((item) => {
          const active = isActive(item.url);
          return (
            <NavLink
              key={item.url}
              to={item.url}
              end={item.url === "/"}
              className="flex items-center gap-3 px-3 py-2.5 rounded-lg mb-1 transition-all duration-150 no-underline"
              style={{
                backgroundColor: active ? "#2563EB" : "transparent",
                color: active ? "#FFFFFF" : "rgba(255,255,255,0.75)",
                borderLeft: active ? "3px solid #DBEAFE" : "3px solid transparent",
              }}
              onMouseEnter={(e) => {
                if (!active) {
                  (e.currentTarget as HTMLElement).style.backgroundColor = "rgba(37,99,235,0.3)";
                  (e.currentTarget as HTMLElement).style.color = "#FFFFFF";
                }
              }}
              onMouseLeave={(e) => {
                if (!active) {
                  (e.currentTarget as HTMLElement).style.backgroundColor = "transparent";
                  (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.75)";
                }
              }}
            >
              <item.icon size={18} className="shrink-0" />
              {!collapsed && <span className="text-sm font-medium truncate">{item.title}</span>}
            </NavLink>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="p-3 border-t" style={{ borderColor: "rgba(255,255,255,0.1)" }}>
        {user ? (
          <button
            onClick={signOut}
            className="flex items-center gap-3 w-full px-3 py-2.5 rounded-lg transition-all"
            style={{ color: "rgba(255,255,255,0.75)" }}
            onMouseEnter={(e) => {
              (e.currentTarget as HTMLElement).style.backgroundColor = "rgba(37,99,235,0.3)";
              (e.currentTarget as HTMLElement).style.color = "#FFFFFF";
            }}
            onMouseLeave={(e) => {
              (e.currentTarget as HTMLElement).style.backgroundColor = "transparent";
              (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.75)";
            }}
          >
            <LogOut size={18} />
            {!collapsed && <span className="text-sm font-medium">Sign Out</span>}
          </button>
        ) : (
          <NavLink
            to="/login"
            className="flex items-center gap-3 px-3 py-2.5 rounded-lg no-underline"
            style={{ color: "rgba(255,255,255,0.75)" }}
          >
            <LogIn size={18} />
            {!collapsed && <span className="text-sm font-medium">Sign In</span>}
          </NavLink>
        )}
      </div>
    </div>
  );
}

