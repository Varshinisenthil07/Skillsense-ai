import React from 'react';
import { motion } from 'motion/react';

interface FocusMeterProps {
  level: number; // 0 to 100
}

export const FocusMeter: React.FC<FocusMeterProps> = ({ level }) => {
  const radius = 45;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (level / 100) * circumference;

  return (
    <div className="relative flex flex-col items-center justify-center p-6 glass rounded-3xl overflow-hidden group">
      <div className="absolute inset-0 bg-gradient-to-br from-neon-blue/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
      
      <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-4">AI Focus Meter</h3>
      
      <div className="relative w-32 h-32">
        {/* Background Circle */}
        <svg className="w-full h-full -rotate-90">
          <circle
            cx="64"
            cy="64"
            r={radius}
            fill="transparent"
            stroke="currentColor"
            strokeWidth="8"
            className="text-slate-800"
          />
          {/* Progress Circle */}
          <motion.circle
            cx="64"
            cy="64"
            r={radius}
            fill="transparent"
            stroke="url(#focusGradient)"
            strokeWidth="8"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: offset }}
            transition={{ duration: 1.5, ease: "easeOut" }}
            strokeLinecap="round"
          />
          <defs>
            <linearGradient id="focusGradient" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#4F8CFF" />
              <stop offset="100%" stopColor="#00E5FF" />
            </linearGradient>
          </defs>
        </svg>
        
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <motion.span 
            key={level}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-3xl font-black neon-text"
          >
            {level}%
          </motion.span>
          <span className="text-[10px] font-bold text-slate-500 uppercase">Concentration</span>
        </div>
      </div>

      <div className="mt-4 flex items-center gap-2">
        <div className="w-2 h-2 rounded-full bg-neon-teal animate-pulse" />
        <span className="text-[10px] font-bold text-neon-teal uppercase tracking-tighter">Real-time Analysis Active</span>
      </div>
    </div>
  );
};
