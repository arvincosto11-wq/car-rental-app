import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import SignOutVeil from '../components/SignOutVeil';
import { useUIFeedback } from './UIFeedbackContext';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(
    JSON.parse(localStorage.getItem('user')) || null
  );
  const [token, setToken] = useState(
    localStorage.getItem('token') || null
  );
  // Whether the veil is up, and whether it is on its way out.
  const [signingOut, setSigningOut] = useState(false);
  const [leaving, setLeaving] = useState(false);

  // Held in a ref so the effect below does not list `toast` as a
  // dependency and re-run its timers every time the provider above
  // happens to hand back a new object. The timers are the behaviour;
  // restarting them mid-fade is a flicker.
  const { toast } = useUIFeedback();
  const toastRef = useRef(toast);
  // Kept current in an effect, not during render: a ref written while
  // rendering is a side effect in the wrong place, and the linter is
  // right to say so.
  useEffect(() => { toastRef.current = toast; }, [toast]);

  const login = (userData, tokenData) => {
    setUser(userData);
    setToken(tokenData);
    localStorage.setItem('user', JSON.stringify(userData));
    localStorage.setItem('token', tokenData);
  };

  // Throwing the session away, with nothing on the screen about it.
  //
  // What logout() used to be, and still what some callers want: the
  // admin sign-in page clears any stale session as it mounts, and a veil
  // and a toast there would be announcing something nobody did.
  const clearSession = useCallback(() => {
    setUser(null);
    setToken(null);
    localStorage.removeItem('user');
    localStorage.removeItem('token');
  }, []);

  // Signing out, as a thing somebody chose to do.
  //
  // THE ORDER HERE IS THE WHOLE TRICK. The veil goes up first, the
  // caller navigates away underneath it, and only then is the session
  // thrown away. Clearing first would unmount the protected page the
  // person is standing on, and ProtectedRoute would bounce them to
  // /login while the caller was still trying to send them to the
  // homepage — a race that is invisible when it goes the right way and
  // baffling when it does not. Leaving first means there is no protected
  // page left to bounce.
  const logout = useCallback(() => {
    setSigningOut(true);
  }, []);

  useEffect(() => {
    if (!signingOut) return undefined;

    // Four numbers, and they have to agree with the two animation
    // durations in index.css or the veil pops instead of fading.
    //
    //   240  the fade-in has finished and the caller's navigate() has
    //        landed, so the session can go now (see the note above)
    //   380  a short hold at full cover, which is the only part of this
    //        that is a pause rather than a movement — it is what makes
    //        the transition read as a beat instead of a flicker
    //   660  the 280ms fade-out has finished; tear the veil down
    const drop = setTimeout(clearSession, 240);
    const fade = setTimeout(() => setLeaving(true), 380);
    const done = setTimeout(() => {
      setSigningOut(false);
      setLeaving(false);
      // The toast, not the veil, is what actually says what happened —
      // it is the part a screen reader hears and the part that is still
      // there a second later.
      toastRef.current?.info("You're signed out.");
    }, 660);

    return () => { clearTimeout(drop); clearTimeout(fade); clearTimeout(done); };
  }, [signingOut, clearSession]);

  // Patches the cached user object (state + localStorage) without a fresh
  // login — needed because `user` is only ever set at login time otherwise,
  // so something like a profile photo change (Profile.jsx) would be invisible
  // in the navbar until the next login.
  const updateUser = (partial) => {
    setUser((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...partial };
      localStorage.setItem('user', JSON.stringify(next));
      return next;
    });
  };

  return (
    <AuthContext.Provider value={{ user, token, login, logout, clearSession, updateUser }}>
      {children}
      {signingOut && <SignOutVeil leaving={leaving} />}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);