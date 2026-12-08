"use client";

import Link from "next/link";
import LogoutButton from "./LogoutButton";
import NobNobBrand, { NobNobMark } from "./NobNobBrand";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const sections = [
  {
    label: "Dashboard",
    icon: (
      <Icon>
        <path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z" />
      </Icon>
    ),
    href: "/dashboard",
  },
  {
    label: "Posts",
    href: "/dashboard/posts",
    icon: (
      <Icon>
        <path d="M6 3h9l4 4v14H6zM14 3v5h5M9 12h7m-7 4h5" />
      </Icon>
    ),
  },
  {
    label: "Calendar",
    href: "/dashboard/calendar",
    icon: (
      <Icon>
        <path d="M4 5h16v16H4zM8 3v4m8-4v4M4 10h16m-11 5h2m3 0h2" />
      </Icon>
    ),
  },
  {
    label: "Accounts",
    href: "/dashboard/accounts",
    icon: (
      <Icon>
        <path d="M10 13a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 11a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1" />
      </Icon>
    ),
  },
  {
    label: "Analytics",
    href: "/dashboard/analytics",
    icon: (
      <Icon>
        <path d="M4 4v16h16M8 16v-3m4 3V9m4 7V6" />
      </Icon>
    ),
  },
  {
    label: "AI Studio",
    href: "/dashboard/ai-studio",
    icon: (
      <Icon>
        <path d="M4 4h16v12H9l-5 4V4z" />
      </Icon>
    ),
  },
  {
    label: "Settings",
    href: "/dashboard/settings",
    icon: (
      <Icon>
        <path d="M10 3h4l.7 3 2 .9 2.8-.9 2 3.4-2.2 2v2.3l2.2 2-2 3.4-2.8-.9-2 .9-.7 3h-4l-.7-3-2-.9-2.8.9-2-3.4 2.2-2v-2.3l-2.2-2 2-3.4 2.8.9 2-.9L10 3zM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z" />
      </Icon>
    ),
  },
];

function Icon({ children, className = "size-[18px]" }) {
  return (
    <svg
      className={`shrink-0 ${className}`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

function Sidebar({ active, close, user, business, collapsed = false }) {
  const itemStyle =
    `flex h-12 ${collapsed ? "justify-center" : ""} items-center gap-[11px] rounded-control px-[11px] text-[15px]`;
  return (
    <>
      <div
        className={`mb-8 flex items-center justify-center gap-2`}
      >
        <Link
          href="/dashboard"
          onClick={close}
          aria-label="NobNob — Dashboard"
          className="flex min-h-11 items-center"
        >
          {collapsed ? <NobNobMark /> : <NobNobBrand className="text-[26px]" />}
        </Link>
        {close && (
          <button
            type="button"
            onClick={close}
            aria-label="Tutup navigasi"
            autoFocus
            className="grid size-11 shrink-0 place-items-center rounded-control hover:bg-sidebar-active"
          >
            <Icon>
              <path d="M6 6l12 12M18 6L6 18" />
            </Icon>
          </button>
        )}
      </div>
      <nav aria-label="Navigasi utama">
        <p
          aria-hidden={collapsed || undefined}
          className={`mb-[7px] h-4 truncate px-[11px] text-[11px] leading-4 font-bold text-muted ${collapsed ? "invisible" : ""}`}
        >
          Ruang kerja
        </p>
        <ul className="grid gap-[5px]">
          {sections.map(({ label, icon, href }) => (
            <li key={label}>
              {href ? (
                <Link
                  title={collapsed ? label : undefined}
                  href={href}
                  onClick={close}
                  aria-current={
                    active === href ||
                    (href !== "/dashboard" && active.startsWith(`${href}/`))
                      ? "page"
                      : undefined
                  }
                  className={`${itemStyle} text-sidebar-foreground hover:bg-accent aria-[current=page]:bg-sidebar-active aria-[current=page]:font-bold aria-[current=page]:text-sidebar-active-foreground`}
                >
                  {icon}
                  <span className={collapsed ? "sr-only" : undefined}>
                    {label}
                  </span>
                </Link>
              ) : (
                <span
                  title={collapsed ? label : undefined}
                  aria-disabled="true"
                  className={`${itemStyle} text-sidebar-foreground`}
                >
                  {icon}
                  <span className={collapsed ? "sr-only" : undefined}>
                    {label}
                  </span>
                </span>
              )}
            </li>
          ))}
        </ul>
      </nav>
      <div className="mt-auto pt-[15px]">
        {!collapsed && (
          <div className="mb-2 min-w-0 rounded-[9px] border border-sidebar-border bg-sidebar-surface p-[11px] wrap-break-word">
            <p className="text-xs font-bold">{business.name}</p>
            <p className="text-[11px] text-muted">{user.email}</p>
          </div>
        )}
        <LogoutButton className={`${itemStyle} w-full text-muted`}>
          <Icon>
            <path d="M10 4H4v16h6m1-8h10m-4-4l4 4-4 4" />
          </Icon>
          <span className={collapsed ? "sr-only" : undefined}>Keluar</span>
        </LogoutButton>
      </div>
    </>
  );
}

export function WorkspaceShell({ children, user, business }) {
  const pathname = usePathname();
  const isAiStudio =
    pathname === "/dashboard/ai-studio" ||
    pathname.startsWith("/dashboard/ai-studio/");
  const drawer = useRef(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const current = sections.find(
    ({ href }) =>
      href === pathname ||
      (href && href !== "/dashboard" && pathname.startsWith(`${href}/`)),
  );
  const closeDrawer = () => drawer.current?.close();

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 761px)");
    const onResize = () => {
      if (desktop.matches) drawer.current?.close();
    };
    desktop.addEventListener("change", onResize);
    return () => desktop.removeEventListener("change", onResize);
  }, []);

  return (
    <div
      className={`${isAiStudio ? "min-[761px]:grid-cols-[68px_minmax(0,1fr)]! min-[761px]:gap-3! min-[1061px]:gap-3!" : ""} mx-auto min-h-dvh max-w-[1600px] min-[761px]:grid min-[761px]:grid-cols-[clamp(190px,18vw,270px)_minmax(0,1fr)] min-[761px]:gap-[20px] min-[761px]:px-[17px] min-[761px]:py-5 min-[1061px]:gap-[clamp(22px,3vw,46px)] min-[1061px]:px-6`}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-10 focus:rounded-control focus:bg-surface focus:p-2"
      >
        Ke konten utama
      </a>
      <aside
        className={`${isAiStudio ? "min-[761px]:px-2!" : ""} sticky top-5 hidden h-[calc(100dvh-40px)] flex-col overflow-auto rounded-card bg-sidebar px-[13px] pt-[29px] pb-[15px] min-[761px]:flex min-[1061px]:px-[23px]`}
      >
        <Sidebar
          active={pathname}
          user={user}
          business={business}
          collapsed={isAiStudio}
        />
      </aside>
      <dialog
        id="workspace-navigation"
        ref={drawer}
        aria-label="Navigasi ruang kerja"
        onClose={() => setDrawerOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) closeDrawer();
        }}
        className="fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-[min(240px,100vw)] max-w-none bg-sidebar text-foreground backdrop:bg-foreground/45"
      >
        <div className="flex min-h-full flex-col px-[13px] py-5">
          <Sidebar
            active={pathname}
            close={closeDrawer}
            user={user}
            business={business}
          />
        </div>
      </dialog>
      <div className="min-w-0">
        <header
          className={`${isAiStudio ? "min-[761px]:hidden!" : ""} flex h-[54px] items-center border-b border-border px-3 min-[761px]:h-11 min-[761px]:border-0 min-[761px]:px-0`}
        >
          <div className="flex items-center gap-2 text-[13px]">
            <button
              type="button"
              aria-label="Buka navigasi"
              aria-controls="workspace-navigation"
              aria-expanded={drawerOpen}
              onClick={() => {
                drawer.current.showModal();
                setDrawerOpen(true);
              }}
              className="grid size-11 place-items-center rounded-control hover:bg-accent min-[761px]:hidden"
            >
              <Icon>
                <path d="M4 6h16M4 12h16M4 18h16" />
              </Icon>
            </button>
            <span className="hidden text-muted min-[761px]:inline">
              Ruang kerja
            </span>
            <Icon className="hidden size-4 text-muted min-[761px]:block">
              <path d="M9 6l6 6-6 6" />
            </Icon>
            <NobNobMark className="size-6 min-[761px]:hidden" />
            <strong>{current?.label ?? "NobNob"}</strong>
          </div>
        </header>
        <main
          id="main-content"
          tabIndex={-1}
          className={
            isAiStudio
              ? "min-w-0"
              : "px-[14px] pt-[15px] pb-7 min-[761px]:px-0 min-[761px]:pt-0"
          }
        >
          {children}
        </main>
      </div>
    </div>
  );
}
