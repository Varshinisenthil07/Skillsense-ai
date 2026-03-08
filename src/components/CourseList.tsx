import React, { useState, useEffect } from 'react';
import { Course, Module, UserProgress } from '../types';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { PlayCircle, FileText, CheckCircle, ChevronRight, Clock, Trophy, Sparkles, BookOpen } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export const CourseList: React.FC<{ onSelectModule: (module: Module) => void, userId: string }> = ({ onSelectModule, userId }) => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [modules, setModules] = useState<Module[]>([]);
  const [progress, setProgress] = useState<UserProgress[]>([]);
  const [moduleCounts, setModuleCounts] = useState<Record<number, number>>({});

  useEffect(() => {
    const fetchCourses = async () => {
      try {
        const res = await fetch('/api/courses');
        const data = await res.json();
        setCourses(data);
      } catch (error) {
        console.error("Failed to fetch courses:", error);
      }
    };
    fetchCourses();

    const progressQuery = query(collection(db, 'progress'), where('userId', '==', userId));
    const unsubscribe = onSnapshot(progressQuery, (snapshot) => {
      const progressData = snapshot.docs.map(doc => doc.data() as UserProgress);
      setProgress(progressData);
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'progress'));

    return () => unsubscribe();
  }, [userId]);

  useEffect(() => {
    const fetchModuleCounts = async () => {
      const counts: Record<number, number> = {};
      for (const course of courses) {
        const res = await fetch(`/api/courses/${course.id}/modules`);
        const data = await res.json();
        counts[course.id] = data.length;
      }
      setModuleCounts(counts);
    };
    if (courses.length > 0) fetchModuleCounts();
  }, [courses]);

  const handleCourseClick = async (course: Course) => {
    setSelectedCourse(course);
    const res = await fetch(`/api/courses/${course.id}/modules`);
    const data = await res.json();
    setModules(data);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8 p-4">
      <header className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
        <div>
          <div className="flex items-center gap-2 text-neon-blue mb-2">
            <BookOpen className="w-4 h-4" />
            <span className="text-[10px] font-black uppercase tracking-[0.3em]">Curated Learning Paths</span>
          </div>
          <h1 className="text-4xl font-black text-white tracking-tighter">
            Skill <span className="gradient-text">Expedition</span>
          </h1>
          <p className="text-slate-500 mt-1 font-medium">Select a module to advance your cognitive mastery.</p>
        </div>
        
        <div className="flex items-center gap-4 px-6 py-3 glass rounded-2xl border-white/5">
          <div className="text-right">
            <p className="text-[10px] font-bold text-slate-500 uppercase">Total Progress</p>
            <p className="text-lg font-black text-white">
              {progress.filter(p => p.status === 'completed').length} / 20
            </p>
          </div>
          <div className="w-10 h-10 bg-neon-blue/20 rounded-xl flex items-center justify-center">
            <Trophy className="w-6 h-6 text-neon-blue" />
          </div>
        </div>
      </header>

      <AnimatePresence mode="wait">
        {!selectedCourse ? (
          <motion.div 
            key="course-grid"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="grid grid-cols-1 md:grid-cols-2 gap-6"
          >
            {courses.map(course => {
              const completed = progress.filter(p => p.course_id === course.id && p.status === 'completed').length;
              const total = moduleCounts[course.id] || 0;
              const percent = total > 0 ? Math.round((completed / total) * 100) : 0;

              return (
                <motion.button
                  whileHover={{ y: -5 }}
                  key={course.id}
                  onClick={() => handleCourseClick(course)}
                  className="text-left glass p-8 rounded-[2.5rem] border-white/5 hover:border-neon-blue/30 transition-all group relative overflow-hidden"
                >
                  <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:opacity-10 transition-opacity">
                    <Sparkles className="w-24 h-24 text-white" />
                  </div>

                  <div className="flex justify-between items-start mb-6">
                    <span className="px-4 py-1 bg-white/5 text-neon-blue text-[10px] font-black rounded-full uppercase tracking-widest border border-white/5">
                      {course.category}
                    </span>
                    <div className="flex items-center gap-1 text-slate-500 text-[10px] font-bold uppercase tracking-widest">
                      <Clock className="w-3 h-3" />
                      <span>{course.duration_minutes}m</span>
                    </div>
                  </div>

                  <h3 className="text-2xl font-black text-white mb-3 tracking-tight group-hover:text-neon-blue transition-colors">
                    {course.title}
                  </h3>
                  <p className="text-slate-400 text-sm mb-8 leading-relaxed font-medium">
                    {course.description}
                  </p>
                  
                  <div className="space-y-3">
                    <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-[0.2em]">
                      <span className="text-slate-500">Sync Status</span>
                      <span className={percent === 100 ? 'text-neon-teal' : 'text-neon-blue'}>
                        {percent}% Synchronized
                      </span>
                    </div>
                    <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                      <motion.div 
                        initial={{ width: 0 }}
                        animate={{ width: `${percent}%` }}
                        className={`h-full transition-all duration-700 ${
                          percent === 100 ? 'bg-neon-teal shadow-[0_0_10px_rgba(0,229,255,0.5)]' : 'bg-neon-blue shadow-[0_0_10px_rgba(79,140,255,0.5)]'
                        }`}
                      />
                    </div>
                  </div>

                  {percent === 100 && (
                    <div className="absolute top-6 right-6">
                      <div className="w-8 h-8 bg-neon-teal/20 rounded-full flex items-center justify-center">
                        <Trophy className="w-4 h-4 text-neon-teal" />
                      </div>
                    </div>
                  )}
                </motion.button>
              );
            })}
          </motion.div>
        ) : (
          <motion.div 
            key="module-list"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="space-y-6"
          >
            <button 
              onClick={() => setSelectedCourse(null)}
              className="group flex items-center gap-2 text-xs font-black text-slate-500 uppercase tracking-widest hover:text-white transition-colors"
            >
              <ChevronRight className="w-4 h-4 rotate-180 group-hover:-translate-x-1 transition-transform" />
              Back to Expedition
            </button>

            <div className="glass rounded-[3rem] border-white/5 overflow-hidden">
              <div className="p-10 border-b border-white/5 bg-white/5 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                <div>
                  <h2 className="text-3xl font-black text-white tracking-tight mb-2">{selectedCourse.title}</h2>
                  <p className="text-slate-400 font-medium">{selectedCourse.description}</p>
                </div>
                {progress.filter(p => p.course_id === selectedCourse.id && p.status === 'completed').length === (moduleCounts[selectedCourse.id] || 0) && (
                  <div className="flex items-center gap-3 px-6 py-3 bg-neon-teal/10 text-neon-teal rounded-2xl border border-neon-teal/20">
                    <Trophy className="w-5 h-5" />
                    <span className="text-[10px] font-black uppercase tracking-widest">Mastery Achieved</span>
                  </div>
                )}
              </div>

              <div className="divide-y divide-white/5">
                {modules.map((module, idx) => {
                  const isCompleted = progress.some(p => p.module_id === module.id && p.status === 'completed');
                  return (
                    <motion.button
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.05 }}
                      key={module.id}
                      onClick={() => onSelectModule(module)}
                      className="w-full flex items-center gap-6 p-8 hover:bg-white/5 transition-all text-left group"
                    >
                      <div className={`w-14 h-14 rounded-2xl flex items-center justify-center transition-all ${
                        isCompleted ? 'bg-neon-teal/10 text-neon-teal border border-neon-teal/20' :
                        module.type === 'video' ? 'bg-neon-blue/10 text-neon-blue border border-neon-blue/20' :
                        module.type === 'quiz' ? 'bg-neon-purple/10 text-neon-purple border border-neon-purple/20' :
                        'bg-white/5 text-slate-500 border border-white/5'
                      }`}>
                        {isCompleted ? <CheckCircle className="w-7 h-7" /> :
                         module.type === 'video' ? <PlayCircle className="w-7 h-7" /> :
                         module.type === 'quiz' ? <Sparkles className="w-7 h-7" /> :
                         <FileText className="w-7 h-7" />}
                      </div>

                      <div className="flex-1">
                        <h4 className={`text-lg font-black tracking-tight transition-colors ${isCompleted ? 'text-slate-500' : 'text-white group-hover:text-neon-blue'}`}>
                          {module.title}
                        </h4>
                        <div className="flex items-center gap-4 text-[10px] font-bold text-slate-500 mt-1 uppercase tracking-widest">
                          <span className={isCompleted ? 'text-neon-teal' : ''}>{module.type}</span>
                          <div className="flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            <span>{module.duration_minutes}m</span>
                          </div>
                        </div>
                      </div>

                      {isCompleted ? (
                        <div className="px-4 py-1 bg-neon-teal/10 rounded-full">
                          <span className="text-[10px] font-black text-neon-teal uppercase tracking-widest">Synced</span>
                        </div>
                      ) : (
                        <div className="w-10 h-10 rounded-full border border-white/10 flex items-center justify-center group-hover:border-neon-blue group-hover:bg-neon-blue/10 transition-all">
                          <ChevronRight className="w-5 h-5 text-slate-500 group-hover:text-neon-blue" />
                        </div>
                      )}
                    </motion.button>
                  );
                })}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
