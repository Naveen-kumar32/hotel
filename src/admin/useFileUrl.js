import { useEffect, useState } from 'react';
import { fileUrl } from '../lib/localStore';

/** Object URL for an uploaded file reference, as an asset ImageStage understands. */
export function useFileAsset(ref, alt = '') {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    let live = true;
    if (ref) fileUrl(ref.id).then((u) => live && setUrl(u));
    else setUrl(null);
    return () => {
      live = false;
    };
  }, [ref?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return ref && url ? { id: ref.id, url, w: ref.w, h: ref.h, alt } : null;
}
