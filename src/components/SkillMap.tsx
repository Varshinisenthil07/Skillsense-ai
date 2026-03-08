import React from 'react';
import { motion } from 'motion/react';

const skills = [
  { id: 'python', label: 'Python', x: 50, y: 50, color: '#4F8CFF' },
  { id: 'ai', label: 'AI', x: 150, y: 30, color: '#7B61FF' },
  { id: 'ds', label: 'Data Science', x: 250, y: 80, color: '#00E5FF' },
  { id: 'web', label: 'Web Dev', x: 100, y: 120, color: '#B388FF' },
];

const connections = [
  ['python', 'ai'],
  ['python', 'ds'],
  ['ai', 'ds'],
  ['web', 'python'],
];

export const SkillMap: React.FC = () => {
  return (
    <div className="p-6 glass rounded-3xl h-full flex flex-col group">
      <div className="flex justify-between items-center mb-6">
        <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400">Interactive Skill Map</h3>
        <div className="flex gap-2">
          <div className="w-2 h-2 rounded-full bg-neon-blue" />
          <div className="w-2 h-2 rounded-full bg-neon-purple" />
          <div className="w-2 h-2 rounded-full bg-neon-teal" />
        </div>
      </div>

      <div className="flex-1 relative min-h-[200px] cursor-crosshair">
        <svg className="w-full h-full" viewBox="0 0 300 150">
          {/* Connections */}
          {connections.map(([from, to], i) => {
            const start = skills.find(s => s.id === from)!;
            const end = skills.find(s => s.id === to)!;
            return (
              <motion.line
                key={i}
                x1={start.x}
                y1={start.y}
                x2={end.x}
                y2={end.y}
                stroke="white"
                strokeWidth="0.5"
                strokeOpacity="0.1"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 2, delay: i * 0.2 }}
              />
            );
          })}

          {/* Nodes */}
          {skills.map((skill) => (
            <motion.g
              key={skill.id}
              whileHover={{ scale: 1.1 }}
              className="cursor-pointer"
            >
              <motion.circle
                cx={skill.x}
                cy={skill.y}
                r="4"
                fill={skill.color}
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                className="shadow-lg"
                style={{ filter: `drop-shadow(0 0 4px ${skill.color})` }}
              />
              <text
                x={skill.x}
                y={skill.y + 12}
                textAnchor="middle"
                className="text-[8px] font-bold fill-slate-400 uppercase tracking-tighter pointer-events-none"
              >
                {skill.label}
              </text>
            </motion.g>
          ))}
        </svg>

        <div className="absolute bottom-0 left-0 right-0 p-4 glass-dark rounded-2xl border-white/5 opacity-0 group-hover:opacity-100 transition-opacity duration-300 transform translate-y-2 group-hover:translate-y-0">
          <p className="text-[10px] font-bold text-white uppercase mb-1">Next Skill to Unlock</p>
          <p className="text-xs text-neon-teal font-black">Neural Networks 2.0</p>
        </div>
      </div>
    </div>
  );
};
