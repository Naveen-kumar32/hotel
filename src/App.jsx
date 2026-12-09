import { Suspense, lazy } from 'react';
import { useRoute } from './lib/router';
import { ProjectProvider, retryProject, useProject } from './state/ProjectContext';
import { BootScreen, ErrorBoundary } from './components/shell/BootScreen';
import TopBar from './components/shell/TopBar';
import SceneStack from './components/shell/SceneStack';
import BuildingScene from './components/scenes/BuildingScene';
import FloorScene from './components/scenes/FloorScene';
import UnitScene from './components/scenes/UnitScene';
import ViewScene from './components/scenes/ViewScene';
import TourScene from './components/scenes/TourScene';
import EnquiryDialog from './components/enquiry/EnquiryDialog';
import './App.css';

const Calibrator = import.meta.env.DEV ? lazy(() => import('./dev/Calibrator')) : null;
const AdminApp = lazy(() => import('./admin/AdminApp'));

const SCENES = { building: BuildingScene, floor: FloorScene, unit: UnitScene, view: ViewScene, tour: TourScene };

function renderScene(route) {
  const Scene = SCENES[route.name] || BuildingScene;
  return (
    <ErrorBoundary title="This view could not be shown">
      <Scene route={route} />
    </ErrorBoundary>
  );
}

function Experience() {
  const route = useRoute();
  const p = useProject();
  // Sideways floor changes slide in the direction of travel
  const sideOf = (from, to) => {
    const a = p.floorBySlug[from.params.floor]?.level ?? 0;
    const b = p.floorBySlug[to.params.floor]?.level ?? 0;
    return b > a ? 1 : -1;
  };

  if (Calibrator && route.query.calibrate === '1') {
    return (
      <Suspense fallback={<BootScreen />}>
        <Calibrator />
      </Suspense>
    );
  }

  return (
    <>
      <TopBar route={route} />
      <main id="main" className="app__main" tabIndex={-1}>
        <SceneStack route={route} renderScene={renderScene} sideOf={sideOf} />
      </main>
      <EnquiryDialog route={route} />
    </>
  );
}

function Root() {
  const route = useRoute();
  // The builder doesn't need the visitor project loaded
  if (route.name === 'admin') {
    return (
      <Suspense fallback={<BootScreen />}>
        <AdminApp route={route} />
      </Suspense>
    );
  }
  return (
    <ErrorBoundary title="The project could not be loaded" onRetry={retryProject}>
      <Suspense fallback={<BootScreen />}>
        <ProjectProvider>
          <Experience />
        </ProjectProvider>
      </Suspense>
    </ErrorBoundary>
  );
}

export default function App() {
  return (
    <div className="app">
      <a
        href="#main"
        className="skip-link t-mono"
        onClick={(e) => {
          e.preventDefault(); // a fragment would be read as a route under hash routing
          (document.querySelector('#main [data-scene-title]') || document.getElementById('main'))?.focus();
        }}
      >
        Skip to content
      </a>
      <Root />
    </div>
  );
}
