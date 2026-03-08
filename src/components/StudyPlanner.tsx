import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Calendar, Sparkles, Target, Clock, CheckCircle2, Loader2, ChevronRight, BookOpen, Brain } from 'lucide-react';
import { generateJSON } from '../services/openRouter';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { collection, query, where, onSnapshot, addDoc, serverTimestamp } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { StudyPlan } from '../types';

interface PlanDay {
  day: number;
  tasks: string[];
  topics: string[];
}

interface PlanData {
  days: PlanDay[];
}

export const StudyPlanner = () => {
  const { user } = useAuth();
  const [plans, setPlans] = useState<StudyPlan[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [subject, setSubject] = useState('');
  const [goal, setGoal] = useState('');
  const [duration, setDuration] = useState(7);
  const [activePlan, setActivePlan] = useState<StudyPlan | null>(null);

  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, 'study_plans'), where('userId', '==', user.id));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const planList = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as StudyPlan[];
      setPlans(planList);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'study_plans');
    });
    return () => unsubscribe();
  }, [user]);

  const generatePlan = async () => {
    if (!subject.trim() || !goal.trim() || !user) return;
    setIsGenerating(true);
    try {
      const prompt = `Generate a ${duration}-day study plan for the subject "${subject}" with the goal "${goal}".
        The output must be a JSON object with the following structure:
        {
          "days": [
            {
              "day": number,
              "tasks": string[],
              "topics": string[]
            }
          ]
        }`;

      const planData = await generateJSON<PlanData>(prompt);
      
      if (!planData.days || !Array.isArray(planData.days)) {
        throw new Error("Invalid plan data received");
      }

      const newPlan: Omit<StudyPlan, 'id'> = {
        userId: user.id,
        subject,
        goal,
        days: planData.days,
        createdAt: serverTimestamp()
      };

      await addDoc(collection(db, 'study_plans'), newPlan);
      setSubject('');
      setGoal('');
    } catch (error) {
      console.error("Plan generation error:", error);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8 p-6">
      <header className="flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">AI Study Planner</h1>
          <p className="text-slate-500">Personalized learning schedules powered by cognitive science.</p>
        </div>
        <div className="flex items-center gap-2 px-4 py-2 bg-indigo-50 rounded-2xl border border-indigo-100">
          <Brain className="w-5 h-5 text-indigo-600" />
          <span className="text-xs font-bold text-indigo-600 uppercase tracking-widest">Cognitive Engine Active</span>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Generator Form */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100 space-y-6">
            <h3 className="text-lg font-bold flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-indigo-600" />
              New Study Goal
            </h3>
            
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Subject</label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g., Quantum Mechanics"
                  className="w-full px-4 py-3 bg-slate-50 rounded-xl border-none focus:ring-2 focus:ring-indigo-500 font-medium"
                />
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Learning Goal</label>
                <textarea
                  value={goal}
                  onChange={(e) => setGoal(e.target.value)}
                  placeholder="e.g., Prepare for midterms and master wave functions"
                  className="w-full h-24 px-4 py-3 bg-slate-50 rounded-xl border-none focus:ring-2 focus:ring-indigo-500 font-medium resize-none"
                />
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Duration (Days)</label>
                <div className="flex items-center gap-4">
                  <input
                    type="range"
                    min="1"
                    max="30"
                    value={duration}
                    onChange={(e) => setDuration(parseInt(e.target.value))}
                    className="flex-1 accent-indigo-600"
                  />
                  <span className="w-12 text-center font-bold text-indigo-600">{duration}d</span>
                </div>
              </div>
            </div>

            <button
              onClick={generatePlan}
              disabled={isGenerating || !subject.trim() || !goal.trim()}
              className="w-full py-4 bg-indigo-600 text-white font-bold rounded-2xl hover:bg-indigo-700 transition-all disabled:opacity-50 flex items-center justify-center gap-2 shadow-lg shadow-indigo-100"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Crafting Plan...
                </>
              ) : (
                <>
                  <Sparkles className="w-5 h-5" />
                  Generate Plan
                </>
              )}
            </button>
          </div>

          <div className="bg-indigo-600 p-8 rounded-3xl text-white space-y-4 relative overflow-hidden">
            <div className="relative z-10">
              <h4 className="font-bold text-lg">Study Tip</h4>
              <p className="text-indigo-100 text-sm leading-relaxed italic">
                "Spaced repetition and active recall are the most effective ways to retain complex information over long periods."
              </p>
            </div>
            <Target className="absolute -bottom-4 -right-4 w-24 h-24 text-indigo-500 opacity-20" />
          </div>
        </div>

        {/* Plans List & Detail */}
        <div className="lg:col-span-2 space-y-6">
          {activePlan ? (
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden"
            >
              <div className="p-8 border-b border-slate-50 flex justify-between items-center">
                <div>
                  <button 
                    onClick={() => setActivePlan(null)}
                    className="text-xs font-bold text-indigo-600 uppercase tracking-widest mb-2 flex items-center gap-1 hover:gap-2 transition-all"
                  >
                    <ChevronRight className="w-4 h-4 rotate-180" />
                    Back to Plans
                  </button>
                  <h2 className="text-2xl font-bold">{activePlan.subject}</h2>
                  <p className="text-slate-500 text-sm">{activePlan.goal}</p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Plan Length</p>
                  <p className="text-2xl font-black text-indigo-600">{activePlan.days.length} Days</p>
                </div>
              </div>
              
              <div className="p-8 space-y-8 max-h-[600px] overflow-y-auto">
                {activePlan.days.map((day) => (
                  <div key={day.day} className="relative pl-12 border-l-2 border-slate-100 pb-8 last:pb-0">
                    <div className="absolute left-[-11px] top-0 w-5 h-5 rounded-full bg-white border-4 border-indigo-600" />
                    <div className="space-y-4">
                      <div className="flex items-center gap-3">
                        <h4 className="text-lg font-bold text-slate-800">Day {day.day}</h4>
                        <div className="h-px flex-1 bg-slate-100" />
                      </div>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-3">
                          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                            <BookOpen className="w-3 h-3" />
                            Topics to Cover
                          </p>
                          <ul className="space-y-2">
                            {day.topics.map((topic, i) => (
                              <li key={i} className="text-sm text-slate-600 flex items-start gap-2">
                                <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 mt-1.5 shrink-0" />
                                {topic}
                              </li>
                            ))}
                          </ul>
                        </div>
                        <div className="space-y-3">
                          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                            <CheckCircle2 className="w-3 h-3" />
                            Action Tasks
                          </p>
                          <ul className="space-y-2">
                            {day.tasks.map((task, i) => (
                              <li key={i} className="text-sm text-slate-600 flex items-start gap-2">
                                <div className="w-4 h-4 rounded border border-slate-300 mt-0.5 shrink-0" />
                                {task}
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <AnimatePresence mode="popLayout">
                {plans.length > 0 ? (
                  plans.map(plan => (
                    <motion.div
                      key={plan.id}
                      layout
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      onClick={() => setActivePlan(plan)}
                      className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm hover:border-indigo-300 hover:shadow-md transition-all cursor-pointer group"
                    >
                      <div className="flex justify-between items-start mb-4">
                        <div className="w-10 h-10 bg-indigo-50 rounded-xl flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                          <Calendar className="w-5 h-5" />
                        </div>
                        <span className="px-2 py-1 bg-slate-50 text-slate-400 text-[10px] font-bold rounded-lg group-hover:bg-indigo-50 group-hover:text-indigo-600 transition-colors">
                          {plan.days.length} Days
                        </span>
                      </div>
                      <h3 className="font-bold text-slate-800 mb-1">{plan.subject}</h3>
                      <p className="text-xs text-slate-500 line-clamp-2 mb-4">{plan.goal}</p>
                      <div className="flex items-center gap-2 text-indigo-600 text-xs font-bold uppercase tracking-widest opacity-0 group-hover:opacity-100 transition-opacity">
                        View Plan
                        <ChevronRight className="w-4 h-4" />
                      </div>
                    </motion.div>
                  ))
                ) : (
                  <div className="md:col-span-2 bg-slate-50/50 rounded-3xl border border-dashed border-slate-200 p-12 text-center space-y-4">
                    <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center mx-auto shadow-sm">
                      <Calendar className="w-8 h-8 text-slate-300" />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-slate-900">No study plans yet</h3>
                      <p className="text-slate-500 max-w-xs mx-auto">Generate your first AI-powered study schedule to optimize your learning path.</p>
                    </div>
                  </div>
                )}
              </AnimatePresence>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

