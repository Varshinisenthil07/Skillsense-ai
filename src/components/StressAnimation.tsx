import React, { useEffect } from 'react';
import { motion } from 'motion/react';
import { X, Wind } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

export const StressAnimation: React.FC = () => {
  const { setMode } = useTheme();

  useEffect(() => {
    // 2-minute timer to automatically end session
    const timer = setTimeout(() => {
      setMode('normal');
    }, 120000); // 120,000ms = 2 minutes

    return () => clearTimeout(timer);
  }, [setMode]);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-indigo-950/90 backdrop-blur-xl pointer-events-auto">
      <button 
        onClick={() => setMode('normal')}
        className="absolute top-8 right-8 p-3 bg-white/10 hover:bg-white/20 rounded-full transition-all group"
      >
        <X className="w-6 h-6 text-white group-hover:rotate-90 transition-transform" />
      </button>

      <div className="text-center space-y-12 max-w-md px-6">
        <div className="relative flex items-center justify-center">
          <motion.div
            animate={{
              scale: [1, 1.5, 1],
              opacity: [0.3, 0.6, 0.3],
            }}
            transition={{
              duration: 4,
              repeat: Infinity,
              ease: "easeInOut"
            }}
            className="w-80 h-80 bg-indigo-400/20 rounded-full absolute"
          />
          <motion.div
            animate={{
              scale: [1, 1.2, 1],
            }}
            transition={{
              duration: 4,
              repeat: Infinity,
              ease: "easeInOut"
            }}
            className="w-64 h-64 bg-indigo-500/30 rounded-full flex items-center justify-center relative z-10"
          >
            <div className="w-40 h-40 bg-indigo-600/40 rounded-full flex items-center justify-center">
              <Wind className="w-16 h-16 text-white/50 animate-pulse" />
            </div>
          </motion.div>
        </div>
        
        <div className="space-y-6">
          <div className="space-y-2">
            <h2 className="text-4xl font-black text-white tracking-tighter">Deep Breathing</h2>
            <p className="text-indigo-200 font-medium text-lg">High stress detected. Let's recalibrate your focus.</p>
          </div>

          <div className="flex flex-col items-center gap-4">
            <div className="flex gap-2">
              {[1, 2, 3].map((i) => (
                <motion.div
                  key={i}
                  animate={{ opacity: [0.2, 1, 0.2] }}
                  transition={{ duration: 2, repeat: Infinity, delay: i * 0.5 }}
                  className="w-2 h-2 bg-indigo-400 rounded-full"
                />
              ))}
            </div>
            
            <button
              onClick={() => setMode('normal')}
              className="px-8 py-3 bg-white text-indigo-900 font-black rounded-2xl hover:bg-indigo-50 transition-all shadow-xl shadow-indigo-500/20 active:scale-95"
            >
              End Session
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
