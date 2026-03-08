import React, { useState, useEffect, useRef } from 'react';
import { Module } from '../types';
import { CheckCircle, Play, FileText, ArrowLeft, Clock, Zap, Target } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { motion } from 'motion/react';

interface LearningModuleProps {
  module: Module;
  onComplete: () => void;
  onBack: () => void;
}

export const LearningModule: React.FC<LearningModuleProps> = ({ module, onComplete, onBack }) => {
  const { user } = useAuth();
  const [mouseClicks, setMouseClicks] = useState(0);
  const [keyPresses, setKeyPresses] = useState(0);
  const [mouseMovements, setMouseMovements] = useState(0);
  const [scrollEvents, setScrollEvents] = useState(0);
  const [idleDuration, setIdleDuration] = useState(0);
  const lastActivityRef = useRef(Date.now());

  useEffect(() => {
    const handleMouseClick = () => {
      setMouseClicks(prev => prev + 1);
      lastActivityRef.current = Date.now();
    };
    const handleMouseMove = () => {
      setMouseMovements(prev => prev + 1);
      lastActivityRef.current = Date.now();
    };
    const handleScroll = () => {
      setScrollEvents(prev => prev + 1);
      lastActivityRef.current = Date.now();
    };
    const handleKeyPress = () => {
      setKeyPresses(prev => prev + 1);
      lastActivityRef.current = Date.now();
    };

    window.addEventListener('mousedown', handleMouseClick);
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('scroll', handleScroll);
    window.addEventListener('keydown', handleKeyPress);

    const interval = setInterval(() => {
      const timeSinceLast = Date.now() - lastActivityRef.current;
      if (timeSinceLast > 5000) {
        setIdleDuration(prev => prev + Math.floor(timeSinceLast / 1000));
        lastActivityRef.current = Date.now();
      }
    }, 1000);

    return () => {
      window.removeEventListener('mousedown', handleMouseClick);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('keydown', handleKeyPress);
      clearInterval(interval);
      
      if (user) {
        addDoc(collection(db, 'sessions'), {
          userId: user.id,
          moduleId: module.id,
          mouseClicks,
          mouseMovements,
          scrollEvents,
          keyPresses,
          idleDuration,
          startTime: serverTimestamp(),
          duration: Math.floor((Date.now() - lastActivityRef.current) / 1000)
        }).catch(error => handleFirestoreError(error, OperationType.WRITE, 'sessions'));
      }
    };
  }, [module.id, mouseClicks, mouseMovements, scrollEvents, keyPresses, idleDuration, user]);

  return (
    <div className="max-w-5xl mx-auto space-y-8 p-4">
      <motion.div 
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6"
      >
        <button 
          onClick={onBack}
          className="group flex items-center gap-2 text-xs font-black text-slate-500 uppercase tracking-widest hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
          Back to Expedition
        </button>
        
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 px-4 py-2 glass rounded-xl border-white/5">
            <Clock className="w-4 h-4 text-neon-blue" />
            <span className="text-xs font-black text-white">{module.duration_minutes}m Duration</span>
          </div>
          <button
            onClick={onComplete}
            className="flex items-center gap-3 px-8 py-3 bg-neon-teal text-dark-bg rounded-2xl font-black uppercase text-xs tracking-widest hover:scale-105 transition-transform shadow-[0_0_20px_rgba(0,229,255,0.3)]"
          >
            <CheckCircle className="w-4 h-4 fill-current" />
            Synchronize Progress
          </button>
        </div>
      </motion.div>

      <motion.div 
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        className="glass rounded-[3rem] border-white/5 overflow-hidden shadow-2xl"
      >
        {module.type === 'video' && module.video_url && (
          <div className="aspect-video bg-black/40 flex items-center justify-center relative group border-b border-white/5">
            <video 
              src={module.video_url} 
              className="w-full h-full object-cover"
              controls
            />
            {!module.video_url && (
              <div className="text-center space-y-4">
                <div className="w-20 h-20 bg-neon-blue/20 rounded-full flex items-center justify-center mx-auto backdrop-blur-md border border-neon-blue/30">
                  <Play className="w-10 h-10 text-neon-blue fill-neon-blue" />
                </div>
                <p className="text-neon-blue/60 font-black uppercase tracking-[0.3em] text-[10px]">Neural Stream Placeholder</p>
              </div>
            )}
          </div>
        )}

        <div className="p-10 md:p-16 space-y-12">
          <header className="space-y-4">
            <div className="flex items-center gap-3">
              <div className={`p-3 rounded-xl ${module.type === 'video' ? 'bg-neon-blue/10 text-neon-blue' : 'bg-neon-teal/10 text-neon-teal'} border border-white/5`}>
                {module.type === 'video' ? <Play className="w-6 h-6" /> : <FileText className="w-6 h-6" />}
              </div>
              <span className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-500">{module.type} Transmission</span>
            </div>
            <h2 className="text-4xl md:text-5xl font-black text-white tracking-tighter leading-tight">
              {module.title}
            </h2>
          </header>

          <div className="prose prose-invert prose-lg max-w-none prose-headings:text-white prose-p:text-slate-300 prose-strong:text-neon-blue prose-code:text-neon-teal">
            <ReactMarkdown>{module.content}</ReactMarkdown>
          </div>

          {module.notes && (
            <div className="mt-16 p-10 glass-dark rounded-[2.5rem] border-white/5 relative overflow-hidden group">
              <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:opacity-10 transition-opacity">
                <Zap className="w-32 h-32 text-neon-purple" />
              </div>
              <h4 className="text-xs font-black uppercase tracking-[0.3em] text-neon-purple mb-6 flex items-center gap-2">
                <Target className="w-4 h-4" />
                Cognitive Enhancements
              </h4>
              <div className="prose prose-invert prose-sm max-w-none text-slate-400 font-medium leading-relaxed">
                <ReactMarkdown>{module.notes}</ReactMarkdown>
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
};
