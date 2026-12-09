import { useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { fitStage, boxToRect } from '../../lib/geometry';
import './ImageStage.css';

/**
 * Shows an image at its exact aspect ratio inside a box the same shape, with
 * an SVG overlay sharing the image's natural-pixel viewBox. Because the box
 * always matches the image, hotspot polygons stay aligned at any size.
 *
 * Props
 *  asset     { url, srcSet?, w, h, alt, bg? }
 *  mode      contain | cover | safe | region     (see lib/geometry fitStage)
 *  pan       fill the height and scroll horizontally (mobile building view)
 *  overlay   ({ W, H, layout }) => SVG children, rendered once the image loads
 *  html      ({ W, H, layout }) => HTML children positioned in % of the image
 *  ref       exposes { el, layout, rectOf(box) } for transitions
 */
export default function ImageStage({
  asset,
  mode = 'contain',
  focal,
  safe,
  region,
  inset = 0,
  pan = false,
  overlay,
  html,
  sizes,
  priority = false,
  className = '',
  onLayout,
  children,
  ref,
  ...rest
}) {
  const el = useRef(null);
  const [box, setBox] = useState({ cw: 0, ch: 0 });
  const [status, setStatus] = useState('loading');
  const W = asset?.w;
  const H = asset?.h;

  useLayoutEffect(() => {
    const node = el.current;
    const measure = () => setBox({ cw: node.clientWidth, ch: node.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(node);
    return () => ro.disconnect();
  }, []);

  // Reset when the image changes
  const url = asset?.url;
  useLayoutEffect(() => setStatus(url ? 'loading' : 'error'), [url]);

  const layout = useMemo(
    () => fitStage({ cw: box.cw, ch: box.ch, W, H, mode: pan ? 'height' : mode, focal: focal || asset?.focal, safe, region, inset }),
    [box.cw, box.ch, W, H, mode, pan, focal, asset?.focal, safe, region, inset]
  );

  useEffect(() => {
    if (layout) onLayout?.(layout);
  }, [layout, onLayout]);

  // Horizontally panned stages start centred on the focal point
  useEffect(() => {
    if (!pan || !layout || !el.current) return;
    const fx = (focal || asset?.focal || [0.5])[0];
    el.current.scrollLeft = Math.max(0, fx * layout.dw - box.cw / 2);
  }, [pan, layout?.dw, box.cw]); // eslint-disable-line react-hooks/exhaustive-deps

  useImperativeHandle(ref, () => ({ el: el.current, layout, rectOf: (b) => boxToRect(b, el.current, layout) }), [layout]);

  const onLoad = (e) => {
    const img = e.currentTarget;
    // With srcset, natural size is density-corrected (e.g. 397×169), so allow ±1.5 px of rounding
    const tol = Math.max(0.005, 1.5 / img.naturalHeight) * (W / H);
    if (W && H && Math.abs(img.naturalWidth / img.naturalHeight - W / H) > tol) {
      // Geometry was traced on a different image — don't draw misaligned hotspots
      console.warn(`[ImageStage] ${asset.src}: file is ${img.naturalWidth}×${img.naturalHeight}, data says ${W}×${H}. Hotspots hidden.`);
      setStatus('mismatch');
      return;
    }
    setStatus('ready');
  };

  const ctx = layout ? { W, H, layout } : null;
  return (
    <div ref={el} className={`stage ${pan ? 'stage--pan' : ''} ${className}`} data-status={status} {...rest}>
      {layout && asset && (
        <div className="stage__canvas" style={{ width: layout.dw, height: layout.dh, transform: `translate3d(${layout.x}px, ${layout.y}px, 0)` }}>
          <img
            className="stage__img"
            src={asset.url}
            srcSet={asset.srcSet}
            sizes={asset.srcSet ? sizes || `${Math.ceil(layout.dw)}px` : undefined}
            alt={asset.alt || ''}
            width={W}
            height={H}
            draggable={false}
            decoding="async"
            fetchPriority={priority ? 'high' : undefined}
            onLoad={onLoad}
            onError={() => setStatus('error')}
          />
          {status === 'ready' && overlay && (
            <svg className="stage__overlay" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
              {overlay(ctx)}
            </svg>
          )}
          {status === 'ready' && html && <div className="stage__html">{html(ctx)}</div>}
        </div>
      )}
      {status === 'loading' && <div className="stage__skeleton" style={{ background: asset?.bg }} aria-hidden="true" />}
      {status === 'error' && (
        <div className="stage__error" role="img" aria-label={`Image unavailable: ${asset?.alt || ''}`}>
          <span className="t-mono">Image unavailable</span>
          <span className="stage__error-file">{asset?.src}</span>
        </div>
      )}
      {children}
    </div>
  );
}
