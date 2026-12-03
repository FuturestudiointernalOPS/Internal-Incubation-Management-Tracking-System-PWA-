import KnowledgeBankView from "@/spaces/admin/components/knowledge/KnowledgeBankView";

/**
 * The Knowledge Base screen lives in the admin space; this file stays a thin
 * entry point so the shell (sidebar + header) is provided by the section layout.
 */
export default function KnowledgeBankPage() {
  return <KnowledgeBankView />;
}
