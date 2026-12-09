import { createContext, use, useContext } from 'react';
import { fetchProject, prepareProject } from '../lib/project';
import { getActiveProject, getDraft, fileUrl } from '../lib/localStore';
import { compileDraft, resolveFiles } from '../lib/compile';

const ProjectContext = createContext(null);
let cache = { key: null, promise: null };

/** The sample project, or a builder draft being previewed (?project=<id> sets it for the session). */
async function loadActive(id) {
  if (!id) return fetchProject();
  const draft = await getDraft(id);
  if (!draft) throw new Error('This preview project no longer exists in this browser.');
  const doc = await resolveFiles(compileDraft(draft), fileUrl);
  const p = prepareProject(doc);
  p.previewOf = draft;
  return p;
}

/** Reads the project with React 19 `use()`; suspends while loading, throws on error. */
export function ProjectProvider({ children }) {
  const key = getActiveProject() || 'sample';
  if (cache.key !== key) cache = { key, promise: loadActive(key === 'sample' ? null : key) };
  const project = use(cache.promise);
  return <ProjectContext value={project}>{children}</ProjectContext>;
}

export function retryProject() {
  cache = { key: null, promise: null };
}

export function useProject() {
  const p = useContext(ProjectContext);
  if (!p) throw new Error('useProject must be used inside <ProjectProvider>');
  return p;
}
