"use client";

import { useState } from "react";
import { ListChecks, Plus } from "lucide-react";
import AppButton from "@/components/ui/AppButton";
import AppEmptyState from "@/components/ui/AppEmptyState";
import SectionHead from "@/components/ui/SectionHead";
import { useCrmCapabilities } from "@/components/shared/crm/useCrmCapabilities";
import { useApi } from "@/lib/hooks/useApi";
import { useI18n } from "@/lib/i18n";
import ListDetail from "./ListDetail";
import ListFormModal from "./ListFormModal";
import ListPicker from "./ListPicker";
import { pickLists } from "./projectListOptions";

export default function ProjectContactsTab({ projectId, initialListId = null }) {
  const { t } = useI18n();
  const { can } = useCrmCapabilities();
  const [selectedId, setSelectedId] = useState(initialListId ? String(initialListId) : null);
  const [showArchived, setShowArchived] = useState(false);
  const [formOpen, setFormOpen] = useState(false);

  const {
    data: lists,
    loading,
    error,
    refresh,
  } = useApi(projectId ? `/api/crm/projects/${projectId}/lists` : null, {
    defaultValue: [],
    transform: pickLists,
    deps: [projectId],
  });

  const matchedId = selectedId && lists.some((list) => String(list.id) === selectedId)
    ? selectedId
    : null;
  const fallbackList = matchedId ? null : lists.find((list) => list.status !== "archived") || lists[0];
  const activeListId = matchedId || (fallbackList ? String(fallbackList.id) : null);

  const newListAction = can("create") ? (
    <AppButton size="sm" icon={Plus} onClick={() => setFormOpen(true)}>
      {t("crm.projectLists.ui.newList")}
    </AppButton>
  ) : null;

  return (
    <section className="space-y-5">
      <SectionHead
        letter="A"
        icon={ListChecks}
        title={t("crm.projectLists.ui.title")}
        subtitle={t("crm.projectLists.ui.subtitle")}
        action={newListAction}
      />
      {loading ? (
        <AppEmptyState size="sm" title={t("crm.projectLists.ui.loading")} />
      ) : error ? (
        <AppEmptyState size="sm" title={t("crm.projectLists.ui.loadError")} />
      ) : lists.length === 0 ? (
        <AppEmptyState
          size="sm"
          icon={ListChecks}
          title={t("crm.projectLists.ui.noLists")}
          description={t("crm.projectLists.ui.noListsHint")}
          action={newListAction}
        />
      ) : (
        <>
          <ListPicker
            lists={lists}
            selectedId={activeListId}
            onSelect={setSelectedId}
            showArchived={showArchived}
            onToggleArchived={() => setShowArchived((current) => !current)}
          />
          {activeListId ? (
            <ListDetail
              key={activeListId}
              listId={activeListId}
              canCreate={can("create")}
              canEdit={can("edit")}
              canDelete={can("delete")}
              onChanged={refresh}
              onDeleted={() => {
                setSelectedId(null);
                refresh();
              }}
            />
          ) : (
            <AppEmptyState size="sm" title={t("crm.projectLists.ui.noSelection")} />
          )}
        </>
      )}
      {formOpen && (
        <ListFormModal
          projectId={projectId}
          onClose={() => setFormOpen(false)}
          onCreated={(list) => {
            if (list?.id) setSelectedId(String(list.id));
            refresh();
          }}
        />
      )}
    </section>
  );
}
