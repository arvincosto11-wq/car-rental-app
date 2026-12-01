import { useState, useEffect } from 'react';
import BrandVersionContext from './brandVersion';
import { onBrandChange, loadBrand } from '../brandRuntime';

// Asks the server who this deployment belongs to, and makes the page say
// so once it answers.
//
// The values are read from BRAND exactly as they always were; what this
// adds is the nudge React needs when a module object changes under it.
// See context/brandVersion.js for why a counter, and brandRuntime.js for
// why the page draws with the built-in name first.
export const BrandProvider = ({ children }) => {
  const [version, setVersion] = useState(0);

  useEffect(() => {
    // Subscribed BEFORE the request goes out, so an answer that arrives
    // faster than React can finish mounting is not missed.
    const stop = onBrandChange(() => setVersion((n) => n + 1));
    loadBrand();
    return stop;
  }, []);

  return <BrandVersionContext.Provider value={version}>{children}</BrandVersionContext.Provider>;
};

export default BrandProvider;
