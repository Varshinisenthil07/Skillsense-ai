import React from 'react';
import { motion } from 'motion/react';
import { Brain } from 'lucide-react';

interface CognitiveLoadProps {
  load: number; // 0 to 100
}

export const CognitiveLoad: React.FC<CognitiveLoadProps> = ({ load }) => {
  return (
    <div className="p-6 glass rounded-3xl flex items-center gap-6 group relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-r from-neon-purple/5 to-transparent pointer-events-none" />
      
      <div className="relative">
        <motion.div
          animate={{
            scale: [1, 1.1, 1],
            opacity: [0.5, 0.8, 0.5],
          }}
          transition={{
            duration: 3,
            repeat: Infinity,
            ease: "easeInOut"
          }}
          className="absolute inset-0 bg-neon-purple/20 blur-xl rounded-full"
        />
        <div className="relative w-16 h-16 glass rounded-2xl flex items-center justify-center border-neon-purple/30">
          <Brain className="w-8 h-8 text-neon-purple" />
        </div>
      </div>

      <div className="flex-1">
        <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-2">Cognitive Load</h3>
        <div className="flex items-baseline gap-2">
          <span className="text-2xl font-black text-white">{load}%</span>
          <span className="text-[10px] font-bold text-slate-500 uppercase">Stress Level</span>
        </div>
        
        <div className="mt-3 grid grid-cols-5 gap-1">
          {[...Array(5)].map((_, i) => (
            <motion.div 
              key={i}
              initial={{ opacity: 0.3 }}
              animate={{ 
                opacity: i < (load / 20) ? 1 : 0.1,
                backgroundColor: i < (load / 20) ? '#7B61FF' : '#1e293b'
              }}
              className="h-1 rounded-full"
            />
          ))}
        </div>
      </div>
    </div>
  );
};
