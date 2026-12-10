"use client";


import { Sun, Moon, Monitor, Bell, ChevronRight, ChevronDown, Menu } from "lucide-react";
import Link from "next/link";
import { tnav, navCrumb, profileHrefFor } from "./navigation";
import {
  carriesContextualValue,
  isInternalStaffRole,
  isLegacyProgramManagerRole,
  isMemberSurfaceRole,
  isPlatformOwnerRole,
} from "@/lib/identity";
import ContextSwitcher from "@/components/layout/ContextSwitcher";
import { notificationText } from "@/lib/notificationText";
import { useGoogleCalendar } from "@/components/shared/integrations/useGoogleCalendar";
import GoogleCalendarConnect from "@/components/shared/integrations/GoogleCalendarConnect";
import UserAvatar from "@/components/ui/UserAvatar";
import { useDialogs } from "@/components/ui/DialogProvider";
import { askDeclineReason } from "@/components/shared/tasks/askDeclineReason";


export default function ShellHeader({
  pathname,
  t,
  setThemeMenuOpen,
  themeMenuOpen,
  theme,
  setTheme,
  switchLang,
  lang,
  setShowAllNotifications,
  showNotifications,
  fetchNotifications,
  setShowNotifications,
  unreadCount,
  notifications,
  showAllNotifications,
  NOTIFICATIONS_PREVIEW,
  router,
  user,
  role,
  profiles,
  setPendingInvites,
  setPendingAssignments,
  setMobileMenuOpen,
}) {
  const { prompt: dialogPrompt } = useDialogs();
  // Every role can connect its own Google Calendar from here (one place, all users).
  const googleCalendar = useGoogleCalendar({ t });
  return (
<header className="h-20 flex items-center px-4 lg:px-6 border-b border-[var(--border-primary)] bg-secondary/80 backdrop-blur-xl sticky top-0 z-[100]">
            <div className="absolute inset-0 bg-gradient-to-r from-brand-orange/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
            <div className="flex items-center gap-2 text-xs font-bold text-[var(--text-secondary)] uppercase relative z-10 min-w-0">
              <span className="hidden sm:inline">ImpactOS</span>
              <ChevronRight className="w-3 h-3 opacity-30 hidden sm:inline" />
              <span className="text-[var(--text-primary)] truncate">
                {pathname ? t(navCrumb(pathname)) : t("navigation.dashboard")}
              </span>
            </div>

            <div className="flex items-center gap-2 sm:gap-4 ml-auto relative z-10">
              {/* Google Calendar — connect / sync / disconnect, for every role */}
              {/* On the staff dashboard it sits next to "Open calendar" instead. */}
              {pathname !== "/staff" && (
                <GoogleCalendarConnect
                  status={googleCalendar.status}
                  syncing={googleCalendar.syncing}
                  onConnect={googleCalendar.connect}
                  onSync={googleCalendar.syncNow}
                  onDisconnect={googleCalendar.disconnect}
                />
              )}
              {/* Context Switcher — navigate between legitimate contexts (Phase 2C) */}
              {!pathname?.startsWith("/member/participant") && <ContextSwitcher />}
              {/* Theme Selector */}
              <div className="relative hidden sm:block">
                <button
                  onClick={() => setThemeMenuOpen(!themeMenuOpen)}
                  className="p-2 rounded-md flex items-center gap-1"
                  style={{ color: "var(--text-secondary)" }}
                  title={
                    theme === "system"
                      ? t("common.theme.system")
                      : theme === "dark"
                        ? t("common.theme.dark")
                        : t("common.theme.light")
                  }
                >
                  {theme === "system" ? (
                    <Monitor className="w-4 h-4" />
                  ) : theme === "dark" ? (
                    <Moon className="w-4 h-4" />
                  ) : (
                    <Sun className="w-4 h-4" />
                  )}
                  <ChevronDown className="w-3 h-3 opacity-50" />
                </button>
                {themeMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-[210]"
                      onClick={() => setThemeMenuOpen(false)}
                    />
                    <div className="absolute right-0 top-10 w-36 bg-[var(--bg-secondary)] border border-[var(--border-primary)] rounded-lg shadow-2xl z-[220] overflow-hidden">
                      {[
                        { value: "dark", label: t("common.theme.dark"), icon: Moon },
                        { value: "light", label: t("common.theme.light"), icon: Sun },
                        { value: "system", label: t("common.theme.system"), icon: Monitor },
                      ].map((option) => (
                        <button
                          key={option.value}
                          onClick={() => {
                            setTheme(option.value);
                            setThemeMenuOpen(false);
                          }}
                          className={`w-full flex items-center gap-2 px-3 py-2 text-xs font-bold transition-colors ${
                            theme === option.value
                              ? "text-[var(--brand-orange)] bg-brand-orange/10"
                              : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-primary)]"
                          }`}
                        >
                          <option.icon className="w-3.5 h-3.5" />
                          {option.label}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
              <button
                onClick={() => switchLang(lang === "en" ? "fr" : "en")}
                className="px-2 py-1 text-[10px] font-bold border border-[var(--border-primary)] rounded uppercase"
              >
                {lang}
              </button>

              <div className="relative">
                <button
                  onClick={() => {
                    // The bell leads to the Announcements page, where the
                    // notifications are read in full.
                    router.push(isMemberSurfaceRole(user?.role) ? "/member/participant/announcements" : "/admin/communication/announcements");
                  }}
                  aria-label={
                    unreadCount > 0
                      ? `${t("navigation.notifications")} (${unreadCount})`
                      : t("navigation.notifications")
                  }
                  className={pathname?.startsWith("/member/participant") ? "p-2 rounded-lg border border-[var(--border-primary)] bg-surface-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]" : "p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"}
                >
                  <Bell className="w-4 h-4" aria-hidden="true" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 bg-[var(--brand-orange)] text-black text-[10px] font-black rounded-full flex items-center justify-center">
                      {unreadCount > 99 ? "99+" : unreadCount}
                    </span>
                  )}
                </button>
                {showNotifications && (
                  <>
                    <div className="fixed inset-0 z-[190]" onClick={() => setShowNotifications(false)} />
                    <div className="absolute right-0 top-10 w-80 bg-secondary border border-[var(--border-primary)] rounded-xl shadow-2xl p-4 z-[200]">
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="text-[10px] font-bold uppercase text-[var(--text-secondary)]">
                        {t(tnav("intel_feed"))}
                      </h4>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={async (e) => {
                            e.stopPropagation();
                            try {
                              await fetch("/api/notifications", {
                                method: "PATCH",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ action: "read_all" }),
                              });
                              fetchNotifications({ force: true });
                            } catch (_) {}
                          }}
                          className="text-[10px] font-bold text-[var(--brand-orange)] hover:underline cursor-pointer"
                        >
                          {t("common.markAllAsRead") || "Mark all as read"}
                        </button>
                      )}
                    </div>
                    <div className="max-h-48 overflow-y-auto space-y-2">
                      {notifications.length > 0 ? (
                        (showAllNotifications
                          ? notifications
                          : notifications.slice(0, NOTIFICATIONS_PREVIEW)
                        ).map((notification) => (
                          <div
                            key={notification.id}
                            onClick={async () => {
                              // Mark as read
                              try {
                                await fetch("/api/notifications", {
                                  method: "PATCH",
                                  headers: {
                                    "Content-Type": "application/json",
                                  },
                                  body: JSON.stringify({
                                    id: notification.id,
                                    action: "read",
                                  }),
                                });
                                fetchNotifications({ force: true });
                              } catch (_) {}

                              if (
                                notification.type === "verification" ||
                                notification.title.includes("ACCESS")
                              ) {
                                router.push("/staff/crm/contacts");
                                setShowNotifications(false);
                              }
                              if (notification.type === "announcement" && isMemberSurfaceRole(user?.role)) {
                                router.push("/member/participant/announcements");
                                setShowNotifications(false);
                              }
                              if (notification.type === "message") {
                                const role = user?.role || "";
                                if (isPlatformOwnerRole(role))
                                  router.push("/admin/communication/messages");
                                else if (isLegacyProgramManagerRole(role))
                                  router.push("/staff/program-manager/messages");
                                else if (isInternalStaffRole(role))
                                  router.push("/staff/messages");
                                else if (carriesContextualValue(role, "participant"))
                                  router.push("/member/participant/messages");
                                setShowNotifications(false);
                              }
                              if (
                                notification.type === "comment" ||
                                notification.type === "mention"
                              ) {
                                router.push("/staff/op-report");
                                setShowNotifications(false);
                              }
                              if (notification.type === "blocker_discussion") {
                                const role = user?.role || "";
                                if (isPlatformOwnerRole(role))
                                  router.push("/admin/operations/blockers");
                                else router.push("/staff/op-report");
                                setShowNotifications(false);
                              }
                              if (notification.type === "investor" && notification.link) {
                                router.push(notification.link);
                                setShowNotifications(false);
                              }
                              if (
                                notification.type === "venture_invite" &&
                                notification.link
                              ) {
                                router.push(notification.link);
                                setShowNotifications(false);
                              }
                              if (
                                typeof notification.type === "string" &&
                                notification.type.startsWith("crm_") &&
                                notification.link
                              ) {
                                router.push(notification.link);
                                setShowNotifications(false);
                              }
                            }}
                            className={`p-3 rounded-xl hover:bg-primary transition-all cursor-pointer border border-transparent hover:border-[var(--border-primary)] group ${!notification.is_read ? "bg-brand-orange/5" : ""}`}
                          >
                            <div className="flex items-center justify-between mb-1">
                              <p className="font-black text-[10px] uppercase tracking-tight text-[var(--text-primary)]">
                                {notificationText(notification, t).title}
                              </p>
                              {!notification.is_read && (
                                <div className="w-1.5 h-1.5 rounded-full bg-[var(--brand-orange)]" />
                              )}
                            </div>
                            <p className="text-[10px] text-[var(--text-secondary)] leading-relaxed group-hover:text-[var(--text-primary)] transition-colors">
                              {notificationText(notification, t).message}
                            </p>
                            {/* Accept/Decline buttons for project invitations */}
                            {notification.type === "project_invite" && (
                              <div
                                className="flex gap-2 mt-2"
                                onClick={(event) => event.stopPropagation()}
                              >
                                <button
                                  onClick={async () => {
                                    setPendingInvites([]);
                                    try {
                                      const saved = JSON.parse(
                                        localStorage.getItem("user") || "{}",
                                      );
                                      const userCid = saved.cid || saved.id;
                                      const invRes = await fetch(
                                        `/api/projects/invitations?invitee_id=${userCid}&status=pending`,
                                      );
                                      const invData = await invRes.json();
                                      const pendingInvite =
                                        invData.invitations?.[0];
                                      if (pendingInvite) {
                                        await fetch(
                                          "/api/projects/invitations/respond",
                                          {
                                            method: "POST",
                                            headers: {
                                              "Content-Type":
                                                "application/json",
                                            },
                                            body: JSON.stringify({
                                              invitation_id: pendingInvite.id,
                                              action: "accept",
                                            }),
                                          },
                                        );
                                      }
                                      await fetch("/api/notifications", {
                                        method: "PATCH",
                                        headers: {
                                          "Content-Type":
                                            "application/json",
                                        },
                                        body: JSON.stringify({
                                          id: notification.id,
                                          action: "read",
                                        }),
                                      });
                                      fetchNotifications({ force: true });
                                    } catch (_) {}
                                  }}
                                  className="flex-1 py-1 px-2 bg-emerald-500 text-white rounded text-[10px] font-bold uppercase"
                                >
                                  {t("common.accept")}
                                </button>
                                <button
                                  onClick={async () => {
                                    setPendingInvites([]);
                                    try {
                                      const saved = JSON.parse(
                                        localStorage.getItem("user") || "{}",
                                      );
                                      const userCid = saved.cid || saved.id;
                                      const invRes = await fetch(
                                        `/api/projects/invitations?invitee_id=${userCid}&status=pending`,
                                      );
                                      const invData = await invRes.json();
                                      const pendingInvite =
                                        invData.invitations?.[0];
                                      if (pendingInvite) {
                                        await fetch(
                                          "/api/projects/invitations/respond",
                                          {
                                            method: "POST",
                                            headers: {
                                              "Content-Type":
                                                "application/json",
                                            },
                                            body: JSON.stringify({
                                              invitation_id: pendingInvite.id,
                                              action: "decline",
                                            }),
                                          },
                                        );
                                      }
                                      await fetch("/api/notifications", {
                                        method: "PATCH",
                                        headers: {
                                          "Content-Type":
                                            "application/json",
                                        },
                                        body: JSON.stringify({
                                          id: notification.id,
                                          action: "read",
                                        }),
                                      });
                                      fetchNotifications({ force: true });
                                    } catch (_) {}
                                  }}
                                  className="flex-1 py-1 px-2 bg-surface-3 text-[var(--text-primary)] rounded text-[10px] font-bold uppercase"
                                >
                                  {t("common.decline")}
                                </button>
                              </div>
                            )}
                            {/* Accept/Decline for task assignments */}
                            {notification.type === "task_assignment" && (
                              <div
                                className="flex gap-2 mt-2"
                                onClick={(event) => event.stopPropagation()}
                              >
                                <button
                                  onClick={async () => {
                                    setPendingAssignments([]);
                                    try {
                                      const saved = JSON.parse(
                                        localStorage.getItem("user") || "{}",
                                      );
                                      const userCid = saved.cid || saved.id;
                                      const assRes = await fetch(
                                        `/api/tasks/assignments?assignee_id=${userCid}&status=pending`,
                                      );
                                      const assData = await assRes.json();
                                      const pendingAss =
                                        assData.assignments?.[0];
                                      if (pendingAss) {
                                        await fetch("/api/tasks/assignments", {
                                          method: "POST",
                                          headers: {
                                            "Content-Type": "application/json",
                                          },
                                          body: JSON.stringify({
                                            assignment_id: pendingAss.id,
                                            action: "accept",
                                          }),
                                        });
                                      }
                                      await fetch("/api/notifications", {
                                        method: "PATCH",
                                        headers: {
                                          "Content-Type": "application/json",
                                        },
                                        body: JSON.stringify({
                                          id: notification.id,
                                          action: "read",
                                        }),
                                      });
                                      fetchNotifications({ force: true });
                                    } catch (_) {}
                                  }}
                                  className="flex-1 py-1 px-2 bg-emerald-500 text-white rounded text-[10px] font-bold uppercase"
                                >
                                  {t("common.accept")}
                                </button>
                                <button
                                  onClick={async () => {
                                    // A decline needs its reason; cancelling changes nothing.
                                    const reason = await askDeclineReason(dialogPrompt, t);
                                    if (!reason) return;
                                    setPendingAssignments([]);
                                    try {
                                      const saved = JSON.parse(
                                        localStorage.getItem("user") || "{}",
                                      );
                                      const userCid = saved.cid || saved.id;
                                      const assRes = await fetch(
                                        `/api/tasks/assignments?assignee_id=${userCid}&status=pending`,
                                      );
                                      const assData = await assRes.json();
                                      const pendingAss =
                                        assData.assignments?.[0];
                                      if (pendingAss) {
                                        await fetch("/api/tasks/assignments", {
                                          method: "POST",
                                          headers: {
                                            "Content-Type": "application/json",
                                          },
                                          body: JSON.stringify({
                                            assignment_id: pendingAss.id,
                                            action: "decline",
                                            reason,
                                          }),
                                        });
                                      }
                                      await fetch("/api/notifications", {
                                        method: "PATCH",
                                        headers: {
                                          "Content-Type": "application/json",
                                        },
                                        body: JSON.stringify({
                                          id: notification.id,
                                          action: "read",
                                        }),
                                      });
                                      fetchNotifications({ force: true });
                                    } catch (_) {}
                                  }}
                                  className="flex-1 py-1 px-2 bg-surface-3 text-[var(--text-primary)] rounded text-[10px] font-bold uppercase"
                                >
                                  {t("common.decline")}
                                </button>
                              </div>
                            )}
                          </div>
                        ))
                      ) : (
                        <p className="text-[10px] opacity-40 py-4 text-center">
                          {t(tnav("no_new_intel"))}
                        </p>
                      )}
                    </div>
                    {notifications.length > NOTIFICATIONS_PREVIEW && (
                      <button
                        onClick={() => setShowAllNotifications((previousValue) => !previousValue)}
                        className="mt-3 w-full text-[10px] font-bold uppercase tracking-widest text-[var(--text-secondary)] hover:text-[var(--brand-orange)] transition-colors"
                      >
                        {t(showAllNotifications ? "common.showLess" : "common.showMore")}
                      </button>
                    )}
                  </div>
                  </>
                )}
              </div>

              <div className="pl-4 border-l border-[var(--border-primary)]">
                <Link
                  href={profileHrefFor(role, profiles)}
                  title={t(tnav("profile"))}
                  aria-label={t(tnav("profile"))}
                  className="flex items-center gap-3 rounded hover:opacity-80 transition-opacity"
                >
                  <div className="text-right hidden sm:block">
                    <p className="text-[11px] font-bold leading-none">
                      {user?.name || t("common.user")}
                    </p>
                  </div>
                  <UserAvatar name={user?.name} image={user?.image} />
                </Link>
              </div>
              <button
                onClick={() => setMobileMenuOpen(true)}
                className="md:hidden p-2 bg-[var(--brand-orange)] rounded-md"
                aria-label={t("common.menu")}
              >
                <Menu className="w-5 h-5 text-white" />
              </button>
            </div>
          </header>
  );
}
