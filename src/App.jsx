import { useCallback, useState } from 'react';
import Loader from './components/Loader';
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import ArchitectureSection from './components/ArchitectureSection';
import BuildingExplorer from './components/BuildingExplorer';
import FloorExplorer from './components/FloorExplorer';
import InteriorTransition from './components/InteriorTransition';
import ResidenceCollection from './components/ResidenceCollection';
import Amenities from './components/Amenities';
import LocationSection from './components/LocationSection';
import ContactSection from './components/ContactSection';
import Footer from './components/Footer';

export default function App() {
  const [ready, setReady] = useState(false);
  const reveal = useCallback(() => setReady(true), []);

  return (
    <>
      <a href="#main" className="skip-link label">
        Skip to content
      </a>
      <Loader onReveal={reveal} />
      <Navbar ready={ready} />
      <main id="main">
        <Hero ready={ready} />
        <ArchitectureSection />
        <BuildingExplorer />
        <FloorExplorer />
        <InteriorTransition />
        <ResidenceCollection />
        <Amenities />
        <LocationSection />
        <ContactSection />
      </main>
      <Footer />
    </>
  );
}
