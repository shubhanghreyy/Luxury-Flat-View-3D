import { useEffect, useState } from 'react';
import DOMPurify from 'dompurify';
import { assetUrl } from '../../api/client';

/** Sanitise SVG markup with DOMPurify (SVG profile, no scripts/handlers/foreignObject). */
export function sanitizeSvg(text) {
  return DOMPurify.sanitize(text, {
    USE_PROFILES: { svg: true, svgFilters: true },
    FORBID_TAGS: ['script', 'foreignObject', 'iframe'],
    FORBID_ATTR: ['onload', 'onclick', 'onerror'],
    ADD_ATTR: ['vector-effect', 'pointer-events'],
  });
}

/** Fetches and sanitises the floor SVG. state: idle | loading | ready | missing | error */
export default function useFloorSvg(svgPath) {
  const [state, setState] = useState({ status: svgPath ? 'loading' : 'missing', svg: null });
  useEffect(() => {
    if (!svgPath) {
      setState({ status: 'missing', svg: null });
      return undefined;
    }
    const ctrl = new AbortController();
    setState({ status: 'loading', svg: null });
    fetch(assetUrl(svgPath), { signal: ctrl.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const text = await res.text();
        if (!/<svg[\s>]/i.test(text)) throw new Error('Not an SVG');
        setState({ status: 'ready', svg: sanitizeSvg(text) });
      })
      .catch((e) => {
        if (e.name !== 'AbortError') setState({ status: 'error', svg: null });
      });
    return () => ctrl.abort();
  }, [svgPath]);
  return state;
}
