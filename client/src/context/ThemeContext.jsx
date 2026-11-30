import { createContext, useContext, useState, useEffect } from 'react';
import { ACCENT } from '../brand';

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
    document.body.style.setProperty('--gold', isDark ? ACCENT.dark : ACCENT.base);
    document.body.style.setProperty('--on-gold', ACCENT.on);
  }, [isDark]);

  const toggleTheme = () => setIsDark(!isDark);

  return (
    <ThemeContext.Provider value={{ isDark, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);