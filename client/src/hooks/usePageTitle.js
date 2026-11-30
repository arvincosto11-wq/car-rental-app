import { useEffect } from 'react';
import { BRAND } from '../brand';

// Sets the browser tab title for the page that calls it, restoring the
// previous title on unmount (so a page navigated away from doesn't leave
// a stale title behind if something else changes it later).
const usePageTitle = (title) => {
  useEffect(() => {
    const previous = document.title;
    document.title = title ? `${title} · ${BRAND.name}` : BRAND.name;
    return () => { document.title = previous; };
  }, [title]);
};

export default usePageTitle;
