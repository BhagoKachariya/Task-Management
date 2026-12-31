import { FolderKanban } from 'lucide-react';

export default function ProjectBadge({
  name,
  projectKey,
  compact = false,
}: {
  name?: string;
  projectKey?: string;
  compact?: boolean;
}) {
  if (!name && !projectKey) return null;
  return (
    <span className="project-chip" title={name ? `Project: ${name}` : `Project: ${projectKey}`}>
      <FolderKanban size={12} aria-hidden="true" />
      {projectKey && <span className="project-chip__key mono">{projectKey}</span>}
      {!compact && name && <span className="project-chip__name">{name}</span>}
    </span>
  );
}
