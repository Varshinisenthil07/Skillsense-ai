import { useState, useEffect, useRef, useCallback } from 'react';

export interface TypingStats {
  charCount: number;
  keystrokes: number;
  startTime: number;
  lastKeystrokeTime: number;
  typingTime: number; // ms
  pauses: number;
  pasteDetected: boolean;
  suddenInsertion: boolean;
  typingSpeed: number; // CPM
  responseTime: number; // seconds
}

export const useIntegrityMonitor = (initialValue: string = '') => {
  const [stats, setStats] = useState<TypingStats>({
    charCount: initialValue.length,
    keystrokes: 0,
    startTime: 0,
    lastKeystrokeTime: 0,
    typingTime: 0,
    pauses: 0,
    pasteDetected: false,
    suddenInsertion: false,
    typingSpeed: 0,
    responseTime: 0,
  });

  const statsRef = useRef<TypingStats>(stats);
  const valueRef = useRef<string>(initialValue);

  useEffect(() => {
    statsRef.current = stats;
  }, [stats]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    const now = Date.now();
    
    // Keyboard shortcut detection (Ctrl+V / Cmd+V)
    const isPasteShortcut = (e.ctrlKey || e.metaKey) && e.key === 'v';
    
    setStats(prev => {
      const newStats = { ...prev };
      
      if (prev.startTime === 0) {
        newStats.startTime = now;
      }

      if (prev.lastKeystrokeTime > 0) {
        const diff = now - prev.lastKeystrokeTime;
        if (diff > 2000) { // 2 second pause
          newStats.pauses += 1;
        }
      }

      newStats.lastKeystrokeTime = now;
      newStats.keystrokes += 1;
      newStats.typingTime = now - (prev.startTime || now);
      newStats.responseTime = (now - (prev.startTime || now)) / 1000;
      
      if (isPasteShortcut) {
        newStats.pasteDetected = true;
      }
      
      return newStats;
    });
  }, []);

  const handleChange = useCallback((e: React.ChangeEvent<HTMLTextAreaElement | HTMLInputElement>) => {
    const newValue = e.target.value;
    const oldValue = valueRef.current;
    const now = Date.now();

    // Sudden insertion check: if length increases by more than 50 chars in one change
    const diffLen = newValue.length - oldValue.length;
    let sudden = false;
    if (diffLen > 50) {
      sudden = true;
    }

    setStats(prev => {
      const durationMin = (now - (prev.startTime || now)) / 60000;
      const speed = durationMin > 0 ? newValue.length / durationMin : 0;

      return {
        ...prev,
        charCount: newValue.length,
        suddenInsertion: prev.suddenInsertion || sudden,
        typingSpeed: speed,
        typingTime: now - (prev.startTime || now),
        responseTime: (now - (prev.startTime || now)) / 1000,
      };
    });

    valueRef.current = newValue;
  }, []);

  const handlePaste = useCallback((e: React.ClipboardEvent) => {
    setStats(prev => ({
      ...prev,
      pasteDetected: true,
    }));
  }, []);

  const resetStats = useCallback(() => {
    setStats({
      charCount: 0,
      keystrokes: 0,
      startTime: 0,
      lastKeystrokeTime: 0,
      typingTime: 0,
      pauses: 0,
      pasteDetected: false,
      suddenInsertion: false,
      typingSpeed: 0,
      responseTime: 0,
    });
    valueRef.current = '';
  }, []);

  return {
    stats,
    handleKeyDown,
    handleChange,
    handlePaste,
    resetStats,
  };
};
