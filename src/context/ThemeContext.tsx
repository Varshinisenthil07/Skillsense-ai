import React, { createContext, useContext, useState, useEffect } from 'react';
import { UIMode } from '../types';

interface ThemeContextType {
  mode: UIMode;
  setMode: (mode: UIMode) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [mode, setMode] = useState<UIMode>('normal');

  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove('mode-normal', 'mode-focus', 'mode-calm');
    root.classList.add(`mode-${mode}`);
  }, [mode]);

  return (
    <ThemeContext.Provider value={{ mode, setMode }}>
      <div className={`min-h-screen transition-colors duration-500 ${
        mode === 'calm' ? 'bg-emerald-50 text-emerald-900' :
        mode === 'focus' ? 'bg-zinc-950 text-zinc-100' :
        'bg-slate-50 text-slate-900'
      }`}>
        {children}
      </div>
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used within ThemeProvider');
  return context;
};
