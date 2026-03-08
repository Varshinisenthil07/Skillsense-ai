import React from 'react';
import { motion } from 'motion/react';
import { AlertCircle } from 'lucide-react';

interface BurnoutRiskProps {
  score: number; // 0 to 100
}

export const BurnoutRisk: React.FC<BurnoutRiskProps> = ({ score }) => {
  const getColor = (s: number) => {
    if (s < 30) return 'text-emerald-400';
    if (s < 70) return 'text-amber-400';
    return 'text-red-400';
  };

  const getBgColor = (s: number) => {
    if (s < 30) return 'bg-emerald-400';
    if (s < 70) return 'bg-amber-400';
    return 'bg-red-400';
  };

  const getStatusText = (s: number) => {
    if (s < 30) return 'Optimal State';
    if (s < 70) return 'Moderate Fatigue';
    return 'High Burnout Risk';
  };

  return (
    <div className="p-6 glass rounded-3xl relative overflow-hidden group">
      <div className="absolute top-0 right-0 p-4">
        <AlertCircle className={`w-5 h-5 ${getColor(score)} opacity-50`} />
      </div>

      <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-6">Burnout Risk Score</h3>
      
      <div className="space-y-6">
        <div className="flex justify-between items-end">
          <div>
            <p className={`text-4xl font-black ${getColor(score)}`}>{score}%</p>
            <p className="text-[10px] font-bold text-slate-500 uppercase mt-1">AI Prediction Meter</p>
          </div>
          <div className="text-right">
            <p className={`text-xs font-bold uppercase tracking-wider ${getColor(score)}`}>{getStatusText(score)}</p>
          </div>
        </div>

        <div className="h-2 bg-slate-800 rounded-full overflow-hidden relative">
          <motion.div 
            initial={{ width: 0 }}
            animate={{ width: `${score}%` }}
            transition={{ duration: 1, ease: "circOut" }}
            className={`h-full ${getBgColor(score)} shadow-[0_0_10px_rgba(0,0,0,0.5)]`}
          />
          {/* Markers */}
          <div className="absolute inset-0 flex justify-between px-1 pointer-events-none">
            <div className="w-px h-full bg-slate-700/50" />
            <div className="w-px h-full bg-slate-700/50" />
            <div className="w-px h-full bg-slate-700/50" />
          </div>
        </div>

        <p className="text-[10px] text-slate-400 leading-relaxed italic">
          "Based on your typing rhythm and gaze patterns, we recommend a 5-minute cognitive reset soon."
        </p>
      </div>
    </div>
  );
};
