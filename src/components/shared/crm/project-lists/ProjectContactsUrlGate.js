"use client";

import { Suspense, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import ProjectContactsTab from "./ProjectContactsTab";

function ProjectContactsFromUrl({ projectId, activeTab, onTabChange }) {
  const searchParams = useSearchParams();
  const fromUrl = searchParams.get("tab") === "contacts";

  useEffect(() => {
    if (fromUrl) onTabChange("contacts");
  }, [fromUrl, onTabChange]);

  // The URL only selects the tab on arrival; afterwards the tab bar decides.
  if (activeTab !== "contacts") return null;

  const initialListId = searchParams.get("list");

  return (
    <ProjectContactsTab
      key={`${projectId}:${initialListId || "default"}`}
      projectId={projectId}
      initialListId={initialListId}
    />
  );
}

export default function ProjectContactsUrlGate({ projectId, activeTab, onTabChange }) {
  return (
    <Suspense fallback={null}>
      <ProjectContactsFromUrl
        projectId={projectId}
        activeTab={activeTab}
        onTabChange={onTabChange}
      />
    </Suspense>
  );
}
