import { createContext, use, useContext } from 'react';
import { fetchProject } from '../lib/project';

const ProjectContext = createContext(null);
let cache = { key: null, promise: null };

/** Reads the project with React 19 `use()`; suspends while loading, throws on error. */
export function ProjectProvider({ children }) {
  const key = 'sample';
  if (cache.key !== key) cache = { key, promise: fetchProject() };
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
