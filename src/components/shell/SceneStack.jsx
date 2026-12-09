import { useLayoutEffect, useRef, useState } from 'react';
import { pathOf, depthOf } from '../../lib/router';
import { originFor } from '../../motion/origin';
import { sceneTransition } from '../../motion/transitions';
import { useReducedMotion } from '../../lib/useMedia';
import gsap from 'gsap';
import './SceneStack.css';

/**
 * Keeps the outgoing scene mounted while the incoming one animates in, then
 * drops it. Query-only changes (tabs, day/night) re-render the current scene
 * without a transition.
 */
export default function SceneStack({ route, renderScene, sideOf }) {
  const key = pathOf(route);
  const [layers, setLayers] = useState(() => [{ key, route }]);
  const els = useRef(new Map());
  const box = useRef(null);
  const tl = useRef(null);
  const reduced = useReducedMotion();

  // A new path: queue a transition (finishing any that is still running)
  useLayoutEffect(() => {
    if (layers[layers.length - 1].key === key) return;
    tl.current?.progress(1);
    setLayers((ls) => [ls[ls.length - 1], { key, route }]);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  useLayoutEffect(() => {
    if (layers.length < 2) return;
    const [from, to] = layers;
    const fromEl = els.current.get(from.key);
    const toEl = els.current.get(to.key);
    if (!fromEl || !toEl) return setLayers([to]);

    const dir = depthOf(to.route) - depthOf(from.route);
    const rect = originFor(dir > 0 ? to.key : from.key);
    const bounds = box.current.getBoundingClientRect();
    const side = sideOf ? sideOf(from.route, to.route) : 1;

    const t = sceneTransition({ fromEl, toEl, dir, rect, bounds, reduced, side });
    t.eventCallback('onComplete', () => {
      gsap.set(toEl, { clearProps: 'transform,clipPath,opacity,visibility,transformOrigin' });
      setLayers([to]);
      toEl.querySelector('[data-scene-title]')?.focus({ preventScroll: true });
    });
    tl.current = t;
    return () => t.kill();
  }, [layers]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="scenes" ref={box}>
      {layers.map((l, i) => {
        const current = i === layers.length - 1;
        const deeper = layers.length > 1 && depthOf(l.route) > depthOf(layers[1 - i].route);
        return (
          <div
            key={l.key}
            className="scenes__layer"
            ref={(n) => (n ? els.current.set(l.key, n) : els.current.delete(l.key))}
            style={{ zIndex: deeper ? 2 : 1 }}
            inert={!current || undefined}
            aria-hidden={!current || undefined}
          >
            {renderScene(current ? route : l.route, current && layers.length === 1)}
          </div>
        );
      })}
    </div>
  );
}
