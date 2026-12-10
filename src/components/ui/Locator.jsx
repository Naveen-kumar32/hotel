import { useProject } from '../../state/ProjectContext';
import { asset, facadeLocation, unitDetails } from '../../lib/project';
import { compassName, toSvgPoints } from '../../lib/geometry';
import { navigate } from '../../lib/router';
import ImageStage from '../stage/ImageStage';
import HotspotLayer, { Spotlight } from '../stage/HotspotLayer';
import './Locator.css';

/**
 * Small exterior thumbnail showing where a floor (and room) sits on the facade.
 * A room on the far side of the building is outlined (dashed) where it sits
 * behind the visible rooms, never by lighting up the whole floor.
 */
export default function Locator({ floor, unit, interactive = true }) {
  const p = useProject();
  const ext = asset(p, p.building.elevation.asset);
  const loc = facadeLocation(p, floor, unit);
  const side = compassName(p.building.facadeBearing ?? 180).toLowerCase();

  return (
    <figure className={`locator ${unit ? 'locator--room' : ''}`}>
      <div className="locator__img">
        <ImageStage
          asset={ext}
          mode="safe"
          safe={p.building.elevation.safeArea}
          overlay={({ W, H }) => (
            <>
              <Spotlight W={W} H={H} shapes={loc.shapes} visible />
              {interactive && (
                <HotspotLayer
                  className="hotspots--facade"
                  W={W}
                  H={H}
                  items={p.floors.map((f) => ({ id: f.id, shapes: f.hotspot, state: f.id === floor.id ? 'active' : 'idle' }))}
                  onSelect={(id) => id !== floor.id && navigate({ name: 'floor', params: { floor: p.floorById[id].slug } })}
                />
              )}
              {unit && loc.shapes.map((poly, i) => <polygon key={i} className={`locator__room ${loc.exact ? '' : 'is-behind'}`} points={toSvgPoints(poly, W, H)} vectorEffect="non-scaling-stroke" />)}
            </>
          )}
        />
      </div>
      <figcaption className="t-mono t-muted">
        {!unit
          ? `${floor.label} on the facade`
          : loc.exact
            ? `Room ${unit.code} on the ${side} facade`
            : loc.behind
              ? `Room ${unit.code} faces ${unitDetails(p, unit).aspect.toLowerCase()}: it sits behind room ${loc.behind.code} (dashed)`
              : `Room ${unit.code} faces ${unitDetails(p, unit).aspect.toLowerCase()}, not visible from this side`}
      </figcaption>
    </figure>
  );
}
