"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Image from "next/image";
import styles from "./Sidebar.module.css";
import { useSidebar } from "./SidebarContext";
import { useTheme } from "../Theme/ThemeContext";
import { usePwaInstall } from "../PwaRegistrar";
import { API_ENDPOINTS } from "@/lib/apiConfig";
import { apiClient } from "@/lib/apiClient";

const NAV_ITEMS = [
  { id: "applications", label: "Core Tenants", shortLabel: "Tenants", icon: "fa-cubes", path: "/admin/applications" },
  { id: "crm", label: "Tenant Leads", shortLabel: "Leads", icon: "fa-users", path: "/admin/crm" },
  { id: "seo-audits", label: "SEO Audit Leads", shortLabel: "SEO", icon: "fa-magnifying-glass-chart", path: "/admin/seo-audits" },
  { id: "blogs", label: "Blog Studio", shortLabel: "Blogs", icon: "fa-newspaper", path: "/admin/blogs" },
  { id: "templates", label: "Email Templates", shortLabel: "Templates", icon: "fa-envelope-open-text", path: "/admin/templates" },
  { id: "iam", label: "Users", shortLabel: "Users", icon: "fa-shield-halved", path: "/admin/iam" },
];

export default function Sidebar() {
  const pathname = usePathname();
  const { isCollapsed, toggleSidebar } = useSidebar();
  const { theme, toggleTheme } = useTheme();
  const { canInstall, triggerInstall } = usePwaInstall();
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);

  const [userName, setUserName] = useState("Admin User");
  const [userEmail, setUserEmail] = useState("");
  const [profileImageUrl, setProfileImageUrl] = useState<string | null>(null);
  const [userRole, setUserRole] = useState("");
  const [avatarChar, setAvatarChar] = useState("A");

  const isSuperAdmin = (role: string) => {
    const norm = (role || "").toLowerCase().replace(/[\s_-]/g, "");
    return norm === "superadmin";
  };

  useEffect(() => {
    const syncProfileFromStorage = () => {
      const storedName = localStorage.getItem("userName");
      const storedRole = localStorage.getItem("userRole");
      const storedEmail = localStorage.getItem("email");
      const storedImg = localStorage.getItem("profileImageUrl");

      if (storedName) {
        setUserName(storedName);
        setAvatarChar(storedName.charAt(0).toUpperCase());
      } else if (storedEmail) {
        const emailName = storedEmail.split("@")[0];
        setUserName(emailName);
        setAvatarChar(emailName.charAt(0).toUpperCase());
      }

      if (storedEmail) {
        setUserEmail(storedEmail);
      }

      if (storedRole) {
        setUserRole(storedRole);
      }

      if (storedImg) {
        setProfileImageUrl(storedImg);
      }
    };

    syncProfileFromStorage();
    window.addEventListener("storage", syncProfileFromStorage);

    // Sync latest profile from /api/v1/auth/me
    const token = localStorage.getItem("token");
    if (token) {
      apiClient.get(API_ENDPOINTS.auth.me)
        .then(async (res) => {
          if (res.ok) {
            const data = await res.json();
            const fullName = ((data.firstName || "") + (data.lastName ? " " + data.lastName : "")).trim();
            const nameToUse = fullName || data.email || "Admin User";
            const emailToUse = data.email || localStorage.getItem("email") || "";
            const rawRole = (data.accessProfiles && data.accessProfiles.length > 0)
              ? data.accessProfiles[0]
              : "SUPERADMIN";
            const roleToUse = rawRole === "SUPERADMIN" ? "Super Admin" : rawRole;

            setUserName(nameToUse);
            setUserEmail(emailToUse);
            setUserRole(roleToUse);
            setAvatarChar(nameToUse.charAt(0).toUpperCase());

            if (data.profileImageUrl) {
              setProfileImageUrl(data.profileImageUrl);
              localStorage.setItem("profileImageUrl", data.profileImageUrl);
            }

            localStorage.setItem("userName", nameToUse);
            if (emailToUse) localStorage.setItem("email", emailToUse);
            localStorage.setItem("userRole", roleToUse);
          }
        })
        .catch(() => { });
    }

    return () => {
      window.removeEventListener("storage", syncProfileFromStorage);
    };
  }, []);

  const visibleNavItems = NAV_ITEMS.filter((item) => {
    if (item.id === "iam") {
      return isSuperAdmin(userRole);
    }
    return true;
  });

  const mobilePrimaryIds = isSuperAdmin(userRole)
    ? ["applications", "crm", "blogs", "iam"]
    : ["applications", "crm", "blogs", "seo-audits"];
  const mobilePrimaryItems = mobilePrimaryIds
    .map((id) => visibleNavItems.find((item) => item.id === id))
    .filter((item): item is (typeof NAV_ITEMS)[number] => Boolean(item));
  const mobileOverflowItems = visibleNavItems.filter(
    (item) => !mobilePrimaryIds.includes(item.id)
  );
  const isMoreActive = mobileOverflowItems.some((item) =>
    pathname.startsWith(item.path)
  );

  const activeTabIndex = mobileMoreOpen || isMoreActive
    ? mobilePrimaryItems.length
    : mobilePrimaryItems.findIndex((item) => pathname.startsWith(item.path));
  const totalMobileTabs = mobilePrimaryItems.length + 1;

  return (
    <>
    <aside className={`${styles.sidebar} ${isCollapsed ? styles.sidebarCollapsed : ""}`}>
      <div className={styles.brand}>
        <div className={styles.brandLogoWrap}>
          <Image
            src="/Image_v1/Primary-Logo.png"
            alt="KodeToMates Logo"
            width={32}
            height={32}
            priority
            style={{ height: "32px", width: "auto", objectFit: "contain" }}
          />
          {!isCollapsed && <span className={styles.brandText}>Admin Portal</span>}
        </div>
        <button
          type="button"
          className={styles.collapseToggleBtn}
          onClick={toggleSidebar}
          title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          <i className={`fa-solid ${isCollapsed ? "fa-angles-right" : "fa-angles-left"}`}></i>
        </button>
      </div>

      <nav style={{ display: "flex", flexDirection: "column" }}>
        {NAV_ITEMS.filter((item) => {
          if (item.id === "iam") {
            return isSuperAdmin(userRole);
          }
          return true;
        }).map((item) => {
          const isActive = pathname.startsWith(item.path);
          return (
            <Link
              key={item.id}
              href={item.path}
              className={`${styles.navItem} ${isActive ? styles.navItemActive : ""}`}
              title={isCollapsed ? item.label : undefined}
            >
              <i className={`fa-solid ${item.icon}`}></i>
              {!isCollapsed && <span className={styles.navLabel}>{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      <div className={styles.spacer}></div>

      <div className={styles.footerSection}>
        {/* Theme Toggle (Light / Dark mode) */}
        <button
          type="button"
          onClick={toggleTheme}
          className={styles.themeToggleBtn}
          title={isCollapsed ? `Switch to ${theme === "dark" ? "Light" : "Dark"} Mode` : undefined}
          aria-label={`Switch to ${theme === "dark" ? "Light" : "Dark"} Mode`}
        >
          <div className={styles.themeIconWrap}>
            <i className={`fa-solid ${theme === "dark" ? "fa-moon" : "fa-sun"}`}></i>
          </div>
          {!isCollapsed && (
            <>
              <span className={styles.themeLabel}>
                {theme === "dark" ? "Dark Mode" : "Light Mode"}
              </span>
              <div className={`${styles.themeSwitchTrack} ${theme === "light" ? styles.themeSwitchTrackLight : ""}`}>
                <div className={styles.themeSwitchThumb}></div>
              </div>
            </>
          )}
        </button>

        {/* User Profile Card (Shadcn style) - opens /admin/profile */}
        <Link
          href="/admin/profile"
          className={`${styles.userProfile} ${pathname.startsWith("/admin/profile") ? styles.userProfileActive : ""}`}
          title={isCollapsed ? `${userName} (${userEmail || userRole})` : "View User Settings & Profile"}
        >
          <div className={styles.avatar}>
            {profileImageUrl ? (
              <img
                src={profileImageUrl}
                alt={userName}
                className={styles.avatarImg}
                onError={() => setProfileImageUrl(null)}
              />
            ) : (
              <span>{avatarChar}</span>
            )}
          </div>
          {!isCollapsed && (
            <div className={styles.userInfo}>
              <div className={styles.userName}>{userName}</div>
              <div className={styles.userEmail}>{userEmail || userRole || "admin@kodetomates.in"}</div>
            </div>
          )}
        </Link>

        {/* Logout Button */}
        <Link
          href="/login"
          onClick={() => {
            localStorage.removeItem("token");
          }}
          className={`${styles.navItem} ${styles.logout}`}
          title={isCollapsed ? "Logout" : undefined}
        >
          <i className="fa-solid fa-arrow-right-from-bracket"></i>
          {!isCollapsed && <span className={styles.navLabel}>Logout</span>}
        </Link>
      </div>
    </aside>

    {/* Mobile Bottom Navigation Bar (Curved Notch + Smooth Spring Animation) */}
    <nav
      className={styles.mobileBottomNav}
      aria-label="Mobile Navigation"
      style={{ "--tab-count": totalMobileTabs } as React.CSSProperties}
    >
      {/* Clipped Curved-Notch Background */}
      <div className={styles.mobileNotchClip} aria-hidden="true">
        {activeTabIndex >= 0 ? (
          <div
            className={styles.mobileNotchTrack}
            style={{
              width: `${100 / totalMobileTabs}%`,
              transform: `translateX(${activeTabIndex * 100}%)`,
            }}
          >
            <div className={styles.mobileNotchWingLeft} />
            <svg
              className={styles.mobileNotchSvg}
              viewBox="0 0 96 62"
              preserveAspectRatio="none"
            >
              <path d="M 0 0 C 16 0, 20 35, 48 35 C 76 35, 80 0, 96 0 L 96 62 L 0 62 Z" />
            </svg>
            <div className={styles.mobileNotchWingRight} />
          </div>
        ) : (
          <div className={styles.mobileNotchSolid} />
        )}
      </div>

      {/* Floating Glowing Orange Circle */}
      {activeTabIndex >= 0 && (
        <div
          className={styles.mobileFloatingOrbWrap}
          aria-hidden="true"
          style={{
            width: `${100 / totalMobileTabs}%`,
            transform: `translateX(${activeTabIndex * 100}%)`,
          }}
        >
          <div className={styles.mobileFloatingOrb} />
        </div>
      )}

      {mobilePrimaryItems.map((item) => {
        const isActive = !mobileMoreOpen && pathname.startsWith(item.path);
        return (
          <Link
            key={item.id}
            href={item.path}
            onClick={() => setMobileMoreOpen(false)}
            className={`${styles.mobileNavItem} ${isActive ? styles.mobileNavItemActive : ""}`}
          >
            <i className={`fa-solid ${item.icon}`}></i>
            <span>{item.shortLabel}</span>
          </Link>
        );
      })}
      <button
        type="button"
        onClick={() => setMobileMoreOpen((prev) => !prev)}
        className={`${styles.mobileNavItem} ${isMoreActive || mobileMoreOpen ? styles.mobileNavItemActive : ""}`}
        aria-expanded={mobileMoreOpen}
        aria-label="More options"
      >
        <i className="fa-solid fa-grip"></i>
        <span>More</span>
      </button>
    </nav>

    {/* Mobile Slide-Up More Sheet */}
    {mobileMoreOpen && (
      <div
        className={styles.mobileSheetOverlay}
        onClick={() => setMobileMoreOpen(false)}
      >
        <div
          className={styles.mobileSheet}
          onClick={(e) => e.stopPropagation()}
        >
          <div className={styles.mobileSheetHandle} />

          <div className={styles.mobileSheetList}>
            {mobileOverflowItems.map((item) => {
              const isActive = pathname.startsWith(item.path);
              return (
                <Link
                  key={item.id}
                  href={item.path}
                  onClick={() => setMobileMoreOpen(false)}
                  className={`${styles.navItem} ${isActive ? styles.navItemActive : ""}`}
                >
                  <i className={`fa-solid ${item.icon}`}></i>
                  <span className={styles.navLabel}>{item.label}</span>
                </Link>
              );
            })}

            <button
              type="button"
              onClick={toggleTheme}
              className={styles.themeToggleBtn}
              style={{ marginTop: "4px" }}
            >
              <div className={styles.themeIconWrap}>
                <i className={`fa-solid ${theme === "dark" ? "fa-moon" : "fa-sun"}`}></i>
              </div>
              <span className={styles.themeLabel}>
                {theme === "dark" ? "Dark Mode" : "Light Mode"}
              </span>
              <div className={`${styles.themeSwitchTrack} ${theme === "light" ? styles.themeSwitchTrackLight : ""}`}>
                <div className={styles.themeSwitchThumb}></div>
              </div>
            </button>

            {canInstall && (
              <button
                type="button"
                onClick={() => {
                  setMobileMoreOpen(false);
                  triggerInstall();
                }}
                className={styles.navItem}
                style={{ width: "100%", textAlign: "left", background: "rgba(228, 82, 27, 0.1)", color: "#FF7A30", borderColor: "rgba(228, 82, 27, 0.25)", marginTop: "6px" }}
              >
                <i className="fa-solid fa-download"></i>
                <span className={styles.navLabel}>Install App</span>
              </button>
            )}

            <Link
              href="/login"
              onClick={() => {
                localStorage.removeItem("token");
                setMobileMoreOpen(false);
              }}
              className={`${styles.navItem} ${styles.logout}`}
              style={{ marginTop: "6px" }}
            >
              <i className="fa-solid fa-arrow-right-from-bracket"></i>
              <span className={styles.navLabel}>Logout</span>
            </Link>
          </div>
        </div>
      </div>
    )}
    </>
  );
}
