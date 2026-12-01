import { createContext, useContext, useState, useEffect } from 'react';
import { ACCENT_RAW } from '../brand';

const ThemeContext = createContext();

export const ThemeProvider = ({ children }) => {
  const [isDark, setIsDark] = useState(
    localStorage.getItem('theme') === 'dark'
  );

  useEffect(() => {
    if (isDark) {
      document.body.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.body.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }

    // The accent, published to the stylesheet.
    //
    // index.css sets --gold twice, once in :root and once under body.dark,
    // which made it a second place to change the brand colour — and the one
    // a developer would forget, because it is not where the other hundred
    // files read it from. Setting the property on <body> beats both of
    // those rules, so brand.js stays the only answer.
    //
    // ACCENT_RAW, not ACCENT: ACCENT's values are themselves var()
    // references to --rd-accent, and setting --gold to a reference would
    // work but would make --gold a second name for one colour rather
    // than a published value. These two are the compatibility shims for
    // the CSS rules in index.css that still say var(--gold); the tokens
    // are the real source.
    document.body.style.setProperty('--gold', isDark ? ACCENT_RAW.dark : ACCENT_RAW.base);
    document.body.style.setProperty('--on-gold', isDark ? ACCENT_RAW.onDark : ACCENT_RAW.on);
  }, [isDark]);

  const toggleTheme = () => setIsDark(!isDark);

  return (
    <ThemeContext.Provider value={{ isDark, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);