import { createContext, useContext } from 'react';

// A counter that goes up when the operator's own brand arrives.
//
// In its own file, away from the provider, for two reasons. The lint rule
// about fast refresh wants a file to export components or functions and
// not both — the older contexts here break that and are in the baseline,
// and there is no need to add to it. And this is the half that App reads,
// so keeping it apart from the provider makes the direction obvious.
//
// WHY A COUNTER IS NEEDED AT ALL. The brand values are read straight from
// BRAND, as they always were, so no component had to change. But mutating
// a module object tells React nothing, and `<BrandProvider><App /></…>`
// cannot help by itself: App's element is created once in main.jsx, so
// when the provider re-renders it hands back the identical element and
// React skips the subtree. Somebody has to actually CONSUME the change.
// App does, in one line, and because nothing in this codebase is wrapped
// in memo, that re-renders everything below it — a re-render, not a
// remount, so no form loses what somebody has typed.
const BrandVersionContext = createContext(0);

export const useBrandVersion = () => useContext(BrandVersionContext);

export default BrandVersionContext;
