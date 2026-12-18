"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import styles from "./TopHeader.module.css";
import { useSidebar } from "../Sidebar/SidebarContext";
import { usePwaInstall } from "../PwaRegistrar";

const ROUTE_TITLES: Record<string, string> = {
  "/admin/applications": "Core Tenants Overview",
  "/admin/crm": "CRM Leads Management",
  "/admin/seo-audits": "SEO Audit Leads",
  "/admin/blogs": "Blog Studio",
  "/admin/templates": "Email Templates",
  "/admin/iam": "Identity & Entitlements",
  "/admin/profile": "User Settings & Security",
};

export default function TopHeader() {
  const pathname = usePathname();
  const { isCollapsed, toggleSidebar } = useSidebar();
  const { canInstall, triggerInstall } = usePwaInstall();
  const title = ROUTE_TITLES[pathname] || "Admin Dashboard";

  const [profileImageUrl, setProfileImageUrl] = useState<string | null>(null);
  const [avatarChar, setAvatarChar] = useState("A");

  useEffect(() => {
    const syncAvatar = () => {
      const storedImg = localStorage.getItem("profileImageUrl");
      const storedName = localStorage.getItem("userName") || localStorage.getItem("email") || "Admin";
      setProfileImageUrl(storedImg || null);
      setAvatarChar(storedName.charAt(0).toUpperCase());
    };
    syncAvatar();
    window.addEventListener("storage", syncAvatar);
    return () => window.removeEventListener("storage", syncAvatar);
  }, []);

  return (
    <div className={styles.header}>
      <div className={styles.titleWrap}>
        <Link href="/admin/applications" className={styles.mobileLogo} aria-label="Admin Home">
          <Image
            src="/Image_v1/Primary-Logo.png"
            alt="KodeToMates"
            width={28}
            height={28}
            style={{ height: "28px", width: "auto", objectFit: "contain" }}
          />
        </Link>
        <button
          type="button"
          className={styles.menuToggleBtn}
          onClick={toggleSidebar}
          title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          <i className={`fa-solid ${isCollapsed ? "fa-bars-staggered" : "fa-bars"}`}></i>
        </button>
        <h1 className={styles.title}>{title}</h1>
      </div>
      <div className={styles.rightActions}>
        {canInstall && (
          <button
            type="button"
            onClick={triggerInstall}
            className={styles.installBtn}
            title="Install Admin Portal App"
          >
            <i className="fa-solid fa-download"></i>
            <span>Install</span>
          </button>
        )}
        <Link
          href="/admin/profile"
          className={`${styles.mobileProfileBtn} ${pathname.startsWith("/admin/profile") ? styles.mobileProfileBtnActive : ""}`}
          aria-label="Open Profile & Settings"
          title="Profile & Settings"
        >
          {profileImageUrl ? (
            <img
              src={profileImageUrl}
              alt="Profile"
              className={styles.mobileProfileImg}
              onError={() => setProfileImageUrl(null)}
            />
          ) : (
            <span>{avatarChar}</span>
          )}
        </Link>
      </div>
    </div>
  );
}
