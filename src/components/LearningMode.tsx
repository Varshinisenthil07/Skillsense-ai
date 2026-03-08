import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Play, Pause, RotateCcw, Zap, Target, BookOpen } from 'lucide-react';

interface LearningModeProps {
  isActive: boolean;
  onClose: () => void;
}

export const LearningMode: React.FC<LearningModeProps> = ({ isActive, onClose }) => {
  const [timeLeft, setTimeLeft] = useState(25 * 60); // 25 minutes
  const [isPaused, setIsPaused] = useState(true);

  useEffect(() => {
    let interval: any;
    if (isActive && !isPaused && timeLeft > 0) {
      interval = setInterval(() => {
        setTimeLeft((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isActive, isPaused, timeLeft]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <AnimatePresence>
      {isActive && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-dark-bg z-[100] flex flex-col items-center justify-center p-8 overflow-hidden"
        >
          {/* Background Ambient Glow */}
          <motion.div 
            animate={{ 
              scale: [1, 1.2, 1],
              opacity: [0.1, 0.2, 0.1]
            }}
            transition={{ duration: 10, repeat: Infinity }}
            className="absolute inset-0 bg-gradient-radial from-neon-blue/20 to-transparent pointer-events-none"
          />

          {/* Close Button */}
          <button 
            onClick={onClose}
            className="absolute top-8 right-8 p-3 hover:bg-white/5 rounded-2xl transition-colors group"
          >
            <X className="w-6 h-6 text-slate-500 group-hover:text-white" />
          </button>

          <div className="max-w-2xl w-full space-y-12 text-center relative">
            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.2 }}
            >
              <h2 className="text-sm font-black text-neon-teal uppercase tracking-[0.3em] mb-4">Deep Work Session</h2>
              <h1 className="text-6xl font-black text-white tracking-tighter">Focusing on Python AI</h1>
            </motion.div>

            {/* Timer Display */}
            <div className="relative inline-block">
              <svg className="w-64 h-64 -rotate-90">
                <circle
                  cx="128"
                  cy="128"
                  r="120"
                  fill="transparent"
                  stroke="#1e293b"
                  strokeWidth="4"
                />
                <motion.circle
                  cx="128"
                  cy="128"
                  r="120"
                  fill="transparent"
                  stroke="#4F8CFF"
                  strokeWidth="4"
                  strokeDasharray={2 * Math.PI * 120}
                  animate={{ strokeDashoffset: (2 * Math.PI * 120) * (1 - timeLeft / (25 * 60)) }}
                  transition={{ duration: 1, ease: "linear" }}
                  strokeLinecap="round"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-7xl font-mono font-black text-white tracking-tighter">
                  {formatTime(timeLeft)}
                </span>
                <span className="text-xs font-bold text-slate-500 uppercase tracking-widest mt-2">Time Remaining</span>
              </div>
            </div>

            {/* Controls */}
            <div className="flex items-center justify-center gap-6">
              <button 
                onClick={() => setTimeLeft(25 * 60)}
                className="p-4 glass rounded-2xl hover:bg-white/10 transition-colors"
              >
                <RotateCcw className="w-6 h-6 text-slate-400" />
              </button>
              <button 
                onClick={() => setIsPaused(!isPaused)}
                className="w-20 h-20 bg-white text-dark-bg rounded-3xl flex items-center justify-center hover:scale-105 transition-transform shadow-[0_0_30px_rgba(255,255,255,0.3)]"
              >
                {isPaused ? <Play className="w-8 h-8 fill-current" /> : <Pause className="w-8 h-8 fill-current" />}
              </button>
              <div className="p-4 glass rounded-2xl opacity-50">
                <Zap className="w-6 h-6 text-slate-400" />
              </div>
            </div>

            {/* Mission Cards */}
            <div className="grid grid-cols-3 gap-4 pt-12">
              <div className="p-4 glass rounded-2xl text-left border-neon-blue/20">
                <Target className="w-5 h-5 text-neon-blue mb-2" />
                <p className="text-[10px] font-bold text-slate-500 uppercase">Current Mission</p>
                <p className="text-xs font-bold text-white">Complete Module 4</p>
              </div>
              <div className="p-4 glass rounded-2xl text-left">
                <BookOpen className="w-5 h-5 text-neon-purple mb-2" />
                <p className="text-[10px] font-bold text-slate-500 uppercase">Next Up</p>
                <p className="text-xs font-bold text-white">Neural Networks</p>
              </div>
              <div className="p-4 glass rounded-2xl text-left">
                <Zap className="w-5 h-5 text-neon-teal mb-2" />
                <p className="text-[10px] font-bold text-slate-500 uppercase">XP Multiplier</p>
                <p className="text-xs font-bold text-white">2.5x Active</p>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
