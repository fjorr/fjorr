'use client';

import { useEffect, useState } from 'react';

/** False until the page has finished loading. For things nobody can see yet, like the next posters. */
export function useAfterLoad(): boolean {
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const done = () => setLoaded(true);
    if (document.readyState === 'complete') {
      const id = window.setTimeout(done, 0);
      return () => window.clearTimeout(id);
    }
    window.addEventListener('load', done, { once: true });
    return () => window.removeEventListener('load', done);
  }, []);

  return loaded;
}
