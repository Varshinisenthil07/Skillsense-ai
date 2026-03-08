import React, { useState } from 'react';
import { motion } from 'motion/react';
import { 
  Flame, 
  Zap, 
  Target, 
  Sparkles, 
  Play, 
  Clock, 
  ChevronRight,
  Brain
} from 'lucide-react';
import { FocusMeter } from './FocusMeter';
import { BurnoutRisk } from './BurnoutRisk';
import { CognitiveLoad } from './CognitiveLoad';
import { SkillMap } from './SkillMap';
import { LearningMode } from './LearningMode';

export const FuturisticDashboard: React.FC = () => {
  const [isLearningMode, setIsLearningMode] = useState(false);

  return (
    <div className="flex-1 p-8 space-y-8 max-w-7xl mx-auto">
      <LearningMode isActive={isLearningMode} onClose={() => setIsLearningMode(false)} />

      {/* Header */}
      <header className="flex justify-between items-end">
        <div>
          <motion.div 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="flex items-center gap-2 text-neon-teal mb-2"
          >
            <Zap className="w-4 h-4 fill-current" />
            <span className="text-xs font-black uppercase tracking-[0.3em]">System Online</span>
          </motion.div>
          <h1 className="text-4xl font-black text-white tracking-tighter">Welcome back, <span className="gradient-text">Alex</span></h1>
          <p className="text-slate-500 mt-1 font-medium">Your AI mentor has prepared 3 new learning missions for today.</p>
        </div>

        <div className="flex gap-4">
          <div className="flex items-center gap-3 px-4 py-2 glass rounded-2xl border-white/10">
            <div className="w-8 h-8 bg-orange-500/20 rounded-lg flex items-center justify-center">
              <Flame className="w-5 h-5 text-orange-500 fill-current" />
            </div>
            <div>
              <p className="text-[10px] font-bold text-slate-500 uppercase">Streak</p>
              <p className="text-sm font-black text-white">12 Days</p>
            </div>
          </div>
          <button 
            onClick={() => setIsLearningMode(true)}
            className="flex items-center gap-3 px-6 py-2 bg-white text-dark-bg rounded-2xl font-black uppercase text-xs tracking-widest hover:scale-105 transition-transform shadow-[0_0_20px_rgba(255,255,255,0.2)]"
          >
            <Play className="w-4 h-4 fill-current" />
            Enter Learning Mode
          </button>
        </div>
      </header>

      {/* Main Grid */}
      <div className="grid grid-cols-12 gap-6">
        {/* Left Column: Core Stats */}
        <div className="col-span-12 lg:col-span-8 space-y-6">
          {/* Top Row: Focus & Burnout */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <FocusMeter level={85} />
            <BurnoutRisk score={24} />
          </div>

          {/* Middle Row: Cognitive Load & Mission */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="md:col-span-1">
              <CognitiveLoad load={42} />
            </div>
            <div className="md:col-span-2 p-6 glass rounded-3xl relative overflow-hidden group">
              <div className="absolute inset-0 bg-gradient-to-r from-neon-blue/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
              <div className="flex justify-between items-start mb-6">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-1">Today's Learning Mission</h3>
                  <p className="text-xl font-black text-white">Neural Networks Fundamentals</p>
                </div>
                <div className="p-2 bg-neon-blue/20 rounded-lg">
                  <Target className="w-5 h-5 text-neon-blue" />
                </div>
              </div>
              
              <div className="space-y-4">
                <div className="flex justify-between items-center text-[10px] font-bold uppercase tracking-widest">
                  <span className="text-slate-500">Progress</span>
                  <span className="text-neon-blue">65% Complete</span>
                </div>
                <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: '65%' }}
                    className="h-full bg-neon-blue"
                  />
                </div>
                <div className="flex justify-between items-center">
                  <div className="flex -space-x-2">
                    {[...Array(3)].map((_, i) => (
                      <div key={i} className="w-6 h-6 rounded-full border-2 border-dark-bg bg-slate-700 flex items-center justify-center text-[8px] font-bold text-white">
                        {i + 1}
                      </div>
                    ))}
                    <div className="w-6 h-6 rounded-full border-2 border-dark-bg bg-slate-800 flex items-center justify-center text-[8px] font-bold text-slate-500">
                      +2
                    </div>
                  </div>
                  <button className="text-[10px] font-black text-neon-blue uppercase tracking-widest flex items-center gap-1 hover:gap-2 transition-all">
                    Continue Mission <ChevronRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Row: Skill Map */}
          <div className="h-[300px]">
            <SkillMap />
          </div>
        </div>

        {/* Right Column: AI Insights & Social */}
        <div className="col-span-12 lg:col-span-4 space-y-6">
          {/* AI Insights Panel */}
          <div className="p-6 glass rounded-3xl border-neon-purple/20 h-full">
            <div className="flex items-center gap-2 mb-6">
              <Sparkles className="w-5 h-5 text-neon-purple" />
              <h3 className="text-xs font-black uppercase tracking-widest text-white">AI Insights Panel</h3>
            </div>

            <div className="space-y-6">
              {/* Insight 1 */}
              <div className="p-4 glass-dark rounded-2xl border-white/5 space-y-3">
                <div className="flex items-center gap-2 text-neon-teal">
                  <Brain className="w-4 h-4" />
                  <span className="text-[10px] font-bold uppercase tracking-widest">Cognitive Peak</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Your brain activity shows peak performance between <span className="text-white font-bold">9:00 AM - 11:00 AM</span>. Schedule your hardest tasks then.
                </p>
              </div>

              {/* Insight 2 */}
              <div className="p-4 glass-dark rounded-2xl border-white/5 space-y-3">
                <div className="flex items-center gap-2 text-neon-purple">
                  <Clock className="w-4 h-4" />
                  <span className="text-[10px] font-bold uppercase tracking-widest">Time Prediction</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  At your current pace, you'll unlock <span className="text-neon-purple font-bold">Advanced AI</span> in 4 days.
                </p>
              </div>

              {/* Achievements */}
              <div className="pt-4 border-t border-white/5">
                <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-4">Recent Achievements</h4>
                <div className="grid grid-cols-4 gap-2">
                  {[...Array(4)].map((_, i) => (
                    <div key={i} className="aspect-square glass rounded-xl flex items-center justify-center group cursor-help">
                      <div className="w-8 h-8 bg-gradient-to-br from-white/10 to-transparent rounded-lg flex items-center justify-center group-hover:scale-110 transition-transform">
                        <AwardIcon index={i} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Next Skill to Unlock */}
              <div className="p-4 bg-gradient-to-br from-neon-blue/20 to-neon-purple/20 rounded-2xl border border-white/10">
                <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Next Skill to Unlock</p>
                <h4 className="text-lg font-black text-white tracking-tight">Large Language Models</h4>
                <div className="mt-3 flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-neon-teal" />
                    <span className="text-[10px] font-bold text-slate-400 uppercase">80% Ready</span>
                  </div>
                  <button className="p-2 bg-white/10 rounded-lg hover:bg-white/20 transition-colors">
                    <ChevronRight className="w-4 h-4 text-white" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const AwardIcon = ({ index }: { index: number }) => {
  const icons = [Zap, Target, Brain, Sparkles];
  const colors = ['text-neon-blue', 'text-neon-purple', 'text-neon-teal', 'text-orange-500'];
  const Icon = icons[index % icons.length];
  return <Icon className={`w-4 h-4 ${colors[index % colors.length]}`} />;
};
