import ProjectEditorModal from "@/spaces/admin/components/projects/list/ProjectEditorModal";

export default function ProjectsModals({
  showMemberModal,
  editProject,
  onEditFieldChange,
  onToggleEditLead,
  allStaff,
  editConceptFile,
  onEditConceptFileChange,
  uploadingEditConcept,
  onUploadEditConcept,
  savingEdit,
  onSaveProject,
  onCloseEditor,
  projectMembers,
  onRemoveMember,
  onAddCollaborator,
}) {
  return (
    <>
      {/* PROJECT EDITOR + COLLABORATORS MODAL */}
      {showMemberModal && (
        <ProjectEditorModal
          projectId={showMemberModal}
          editProject={editProject}
          onFieldChange={onEditFieldChange}
          onToggleLead={onToggleEditLead}
          allStaff={allStaff}
          editConceptFile={editConceptFile}
          onConceptFileChange={onEditConceptFileChange}
          uploadingEditConcept={uploadingEditConcept}
          onUploadConcept={onUploadEditConcept}
          savingEdit={savingEdit}
          onSave={onSaveProject}
          onClose={onCloseEditor}
          projectMembers={projectMembers}
          onRemoveMember={(userCid) => onRemoveMember(showMemberModal, userCid)}
          onAddCollaborator={onAddCollaborator}
        />
      )}

    </>
  );
}
