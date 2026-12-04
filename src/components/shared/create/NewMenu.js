"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Briefcase, CalendarPlus, ChevronDown, ListChecks, Plus, Rocket, UserPlus } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { usePermissions } from "@/lib/PermissionProvider";
import { CREATION_ACTIONS } from "@/lib/creationActions";

const ICONS = { briefcase: Briefcase, rocket: Rocket, userPlus: UserPlus };

/**
 * NEW — the dashboard's one creation button.
 *
 * It always offers a task and a meeting. After them come the creation doors the
 * person holds (a program, a venture, an investor application): each appears
 * only when its capability is granted, the same rule that puts the matching
 * door in the sidebar, so the menu follows the person's own features. The server
 * still re-authorizes every creation route.
 */
export default function NewMenu({ onTask, onMeeting }) {
  const { t } = useI18n();
  const { can } = usePermissions();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (!wrapRef.current?.contains(event.target)) setOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const doors = CREATION_ACTIONS.filter((action) => can(action.module, action.capability));
  const choose = (action) => {
    setOpen(false);
    action();
  };

  return (
    <div className="stf-newwrap" ref={wrapRef}>
      <button type="button" className="stf-btn pr" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Plus size={15} />
        {t("staffMisc.front.dashboard.newMenu")}
        <ChevronDown size={14} />
      </button>
      {open && (
        <div className="stf-newmenu" role="menu">
          <button type="button" role="menuitem" onClick={() => choose(onTask)}>
            <ListChecks size={15} />
            {t("staffMisc.front.dashboard.newTaskItem")}
          </button>
          <button type="button" role="menuitem" onClick={() => choose(onMeeting)}>
            <CalendarPlus size={15} />
            {t("staffMisc.front.dashboard.newMeetingItem")}
          </button>
          {doors.length > 0 && <div className="sep" role="separator" />}
          {doors.map((action) => {
            const Icon = ICONS[action.icon] || Plus;
            return (
              <Link key={action.id} href={action.href} role="menuitem" onClick={() => setOpen(false)}>
                <Icon size={15} />
                {t(action.actionKey)}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
