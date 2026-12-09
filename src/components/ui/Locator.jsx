import { useProject } from '../../state/ProjectContext';
import { asset, unitDetails } from '../../lib/project';
import { compassName } from '../../lib/geometry';
import { navigate } from '../../lib/router';
import ImageStage from '../stage/ImageStage';
import HotspotLayer, { Spotlight } from '../stage/HotspotLayer';
import './Locator.css';

/** Small exterior thumbnail showing where a floor (and room) sits on the facade. */
export default function Locator({ floor, unit, interactive = true }) {
  const p = useProject();
  const ext = asset(p, p.building.elevation.asset);
  const shapes = unit?.facade ? [unit.facade] : floor.hotspot;
  const onFacade = !unit || !!unit.facade;

  return (
    <figure className="locator">
      <div className="locator__img">
        <ImageStage
          asset={ext}
          mode="safe"
          safe={p.building.elevation.safeArea}
          overlay={({ W, H }) => (
            <>
              <Spotlight W={W} H={H} shapes={shapes} visible />
              {interactive && (
                <HotspotLayer
                  className="hotspots--facade"
                  W={W}
                  H={H}
                  items={p.floors.map((f) => ({ id: f.id, shapes: f.hotspot, state: f.id === floor.id ? 'active' : 'idle' }))}
                  onSelect={(id) => id !== floor.id && navigate({ name: 'floor', params: { floor: p.floorById[id].slug } })}
                />
              )}
            </>
          )}
        />
      </div>
      <figcaption className="t-mono t-muted">
        {unit
          ? onFacade
            ? `Room ${unit.code} on the ${compassName(p.building.facadeBearing ?? 180).toLowerCase()} facade`
            : `Room ${unit.code} faces ${unitDetails(p, unit).aspect.toLowerCase()} — not visible from this side`
          : `${floor.label} on the facade`}
      </figcaption>
    </figure>
  );
}
