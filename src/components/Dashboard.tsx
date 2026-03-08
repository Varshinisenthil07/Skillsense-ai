import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { CognitiveMetric, QuizAttempt, JOB_ROLES } from '../types';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { collection, query, where, onSnapshot, orderBy, limit } from 'firebase/firestore';
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';
import { Brain, Zap, Target, Sparkles, Activity, Clock, ChevronRight, Play, Flame, Award, AlertTriangle, TrendingUp, BookOpen } from 'lucide-react';
import { getMentorSuggestions } from '../services/aiMentor';
import ReactMarkdown from 'react-markdown';
import { motion } from 'motion/react';
import { IntegrityReport } from '../types';

import { FocusMeter } from './FocusMeter';
import { BurnoutRisk } from './BurnoutRisk';
import { CognitiveLoad } from './CognitiveLoad';
import { SkillMap } from './SkillMap';
import { LearningMode } from './LearningMode';
import { ShieldCheck, ShieldAlert, Shield, Info } from 'lucide-react';

export const Dashboard: React.FC<{ onPageChange?: (page: string) => void }> = ({ onPageChange }) => {
  const { user } = useAuth();
  const { setMode } = useTheme();
  const [metrics, setMetrics] = useState<CognitiveMetric[]>([]);
  const [quizStats, setQuizStats] = useState<QuizAttempt[]>([]);
  const [careerReadiness, setCareerReadiness] = useState<any[]>([]);
  const [mentorTips, setMentorTips] = useState<string>('Analyzing your performance...');
  const [overallProgress, setOverallProgress] = useState<number>(0);
  const [isLearningMode, setIsLearningMode] = useState(false);
  const [latestReport, setLatestReport] = useState<IntegrityReport | null>(null);
  const [dependencyHistory, setDependencyHistory] = useState<{name: string, score: number}[]>([]);
  const [aggregateDependency, setAggregateDependency] = useState<any>(null);
  const [weakConceptsData, setWeakConceptsData] = useState<any>(null);

  useEffect(() => {
    if (!user) return;

    // 1. Listen to Cognitive Metrics
    const metricsQuery = query(
      collection(db, 'quiz_results'),
      where('userId', '==', user.id),
      orderBy('timestamp', 'desc'),
      limit(10)
    );

    const unsubscribeMetrics = onSnapshot(metricsQuery, (snapshot) => {
      const newMetrics = snapshot.docs.map(doc => ({
        ...doc.data(),
        timestamp: doc.data().timestamp?.toDate()?.toISOString() || new Date().toISOString()
      })) as any[];
      setMetrics(newMetrics.reverse());

      const latest = newMetrics[newMetrics.length - 1];
      if (latest) {
        if (latest.burnoutProbability > 70 || latest.stressProbability > 70) {
          setMode('calm');
        } else if (latest.focusScore > 80) {
          setMode('focus');
        } else {
          setMode('normal');
        }
      }
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'quiz_results'));

    // 2. Listen to Quiz Stats
    const unsubscribeQuiz = onSnapshot(query(
      collection(db, 'quiz_results'),
      where('userId', '==', user.id)
    ), (snapshot) => {
      const stats = snapshot.docs.map(doc => doc.data() as QuizAttempt);
      setQuizStats(stats);
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'quiz_results'));

    // 3. Listen to Career Readiness
    const unsubscribeSkills = onSnapshot(query(
      collection(db, 'skills'),
      where('userId', '==', user.id)
    ), (snapshot) => {
      const studentSkills: Record<string, number> = {};
      snapshot.docs.forEach(doc => {
        const data = doc.data();
        studentSkills[data.name] = data.score;
      });

      const readiness = JOB_ROLES.map(role => {
        const readyCount = role.skills.filter(s => (studentSkills[s] || 0) >= 70).length;
        const score = Math.round((readyCount / role.skills.length) * 100);
        return { ...role, score };
      });
      setCareerReadiness(readiness);
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'skills'));

    // 4. Listen to Progress
    const unsubscribeProgress = onSnapshot(query(
      collection(db, 'progress'),
      where('userId', '==', user.id)
    ), (snapshot) => {
      const completed = snapshot.docs.filter(doc => doc.data().status === 'completed').length;
      setOverallProgress(Math.round((completed / 20) * 100)); // Assuming 20 modules total
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'progress'));

    // 5. Listen to Integrity Reports
    const integrityQuery = query(
      collection(db, 'integrity_reports'),
      where('userId', '==', user.id),
      orderBy('timestamp', 'desc'),
      limit(5)
    );

    const unsubscribeIntegrity = onSnapshot(integrityQuery, (snapshot) => {
      const reports = snapshot.docs.map(doc => doc.data() as IntegrityReport);
      if (reports.length > 0) {
        setLatestReport(reports[0]);
        const history = reports.reverse().map((r, idx) => ({
          name: `Quiz ${idx + 1}`,
          score: r.aiDependencyScore
        }));
        setDependencyHistory(history);
      }
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'integrity_reports'));

    // 6. Fetch Aggregate Dependency & Weak Concepts
    const fetchIntegrityData = async () => {
      try {
        const depRes = await fetch(`/api/integrity/dependency/${user.id}`);
        if (depRes.ok) {
          const data = await depRes.json();
          setAggregateDependency(data);
        } else {
          // Fallback for demo
          setAggregateDependency({
            aiDependencyScore: 15,
            dependencyLevel: "Independent Learner",
            trend: []
          });
        }
      } catch (err) {
        console.error("Error fetching dependency", err);
      }

      try {
        const weakRes = await fetch(`/api/integrity/weak-concepts/${user.id}`);
        if (weakRes.ok) {
          const data = await weakRes.json();
          setWeakConceptsData(data);
        } else {
          // Fallback for demo
          setWeakConceptsData({
            weakConcepts: ["No significant weak concepts detected"],
            recommendations: ["Continue your current learning path"]
          });
        }
      } catch (err) {
        console.error("Error fetching weak concepts", err);
      }
    };

    fetchIntegrityData();

    return () => {
      unsubscribeMetrics();
      unsubscribeQuiz();
      unsubscribeSkills();
      unsubscribeProgress();
      unsubscribeIntegrity();
    };
  }, [user, setMode]);

  useEffect(() => {
    if (quizStats.length > 0) {
      getMentorSuggestions(quizStats, metrics[metrics.length - 1]).then(setMentorTips);
    }
  }, [quizStats, metrics]);

  const latestMetric = metrics[metrics.length - 1];

  return (
    <div className="flex-1 p-8 space-y-8 max-w-7xl mx-auto">
      <LearningMode isActive={isLearningMode} onClose={() => setIsLearningMode(false)} />

      {/* Header */}
      <header className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6">
        <div>
          <motion.div 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="flex items-center gap-2 text-neon-teal mb-2"
          >
            <Zap className="w-4 h-4 fill-current" />
            <span className="text-xs font-black uppercase tracking-[0.3em]">Cognitive Sync Active</span>
          </motion.div>
          <h1 className="text-4xl font-black text-white tracking-tighter">
            Welcome back, <span className="gradient-text">{user?.name?.split(' ')[0]}</span>
          </h1>
          <p className="text-slate-500 mt-1 font-medium">Your AI learning command center is ready.</p>
        </div>

        <div className="flex flex-wrap gap-4">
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
            <FocusMeter level={Math.round(latestMetric?.focusScore || 0)} />
            <BurnoutRisk score={Math.round(latestMetric?.burnoutProbability || 0)} />
          </div>

          {/* Middle Row: Cognitive Load & Mission */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="md:col-span-1">
              <CognitiveLoad load={Math.round(latestMetric?.stressProbability || 0)} />
            </div>
            <div className="md:col-span-2 p-6 glass rounded-3xl relative overflow-hidden group">
              <div className="absolute inset-0 bg-gradient-to-r from-neon-blue/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
              <div className="flex justify-between items-start mb-6">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-1">Today's Learning Mission</h3>
                  <p className="text-xl font-black text-white">Advanced AI Architectures</p>
                </div>
                <div className="p-2 bg-neon-blue/20 rounded-lg">
                  <Target className="w-5 h-5 text-neon-blue" />
                </div>
              </div>
              
              <div className="space-y-4">
                <div className="flex justify-between items-center text-[10px] font-bold uppercase tracking-widest">
                  <span className="text-slate-500">Overall Progress</span>
                  <span className="text-neon-blue">{overallProgress}% Complete</span>
                </div>
                <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${overallProgress}%` }}
                    className="h-full bg-neon-blue shadow-[0_0_10px_rgba(79,140,255,0.5)]"
                  />
                </div>
                <div className="flex justify-between items-center">
                  <div className="flex -space-x-2">
                    {[...Array(3)].map((_, i) => (
                      <div key={i} className="w-6 h-6 rounded-full border-2 border-dark-bg bg-slate-700 flex items-center justify-center text-[8px] font-bold text-white">
                        {i + 1}
                      </div>
                    ))}
                  </div>
                  <button 
                    onClick={() => onPageChange?.('courses')}
                    className="text-[10px] font-black text-neon-blue uppercase tracking-widest flex items-center gap-1 hover:gap-2 transition-all"
                  >
                    Continue Journey <ChevronRight className="w-3 h-3" />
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

        {/* Right Column: AI Insights */}
        <div className="col-span-12 lg:col-span-4 space-y-6">
          <div className="p-6 glass rounded-3xl border-neon-purple/20 h-full flex flex-col">
            <div className="flex items-center gap-2 mb-6">
              <Sparkles className="w-5 h-5 text-neon-purple" />
              <h3 className="text-xs font-black uppercase tracking-widest text-white">AI Insights Panel</h3>
            </div>

            <div className="flex-1 space-y-6">
              {/* AI Assistance Analysis */}
              <div 
                className="p-4 glass-dark rounded-2xl border-white/5 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-neon-blue">
                    <ShieldCheck className="w-4 h-4" />
                    <span className="text-[10px] font-bold uppercase tracking-widest">AI Assistance Analysis</span>
                  </div>
                  {latestReport && (
                    <span className={`text-[8px] font-black uppercase tracking-widest px-2 py-0.5 rounded-md border ${
                      latestReport.aiDependencyScore < 25 ? 'text-neon-teal border-neon-teal/20 bg-neon-teal/10' :
                      latestReport.aiDependencyScore < 50 ? 'text-orange-500 border-orange-500/20 bg-orange-500/10' :
                      'text-red-500 border-red-500/20 bg-red-500/10'
                    }`}>
                      {latestReport.dependencyLevel}
                    </span>
                  )}
                </div>

                {latestReport ? (
                  <div className="space-y-4">
                    <div className="flex items-center gap-4">
                      <div className="flex-1">
                        <p className="text-[8px] font-black text-slate-500 uppercase tracking-widest mb-1">Overall AI Dependency Score</p>
                        <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                          <motion.div 
                            initial={{ width: 0 }}
                            animate={{ width: `${aggregateDependency?.aiDependencyScore || latestReport.aiDependencyScore}%` }}
                            className={`h-full ${
                              (aggregateDependency?.aiDependencyScore || latestReport.aiDependencyScore) < 25 ? 'bg-neon-teal' :
                              (aggregateDependency?.aiDependencyScore || latestReport.aiDependencyScore) < 50 ? 'bg-orange-500' :
                              'bg-red-500'
                            }`}
                          />
                        </div>
                      </div>
                      <span className="text-lg font-black text-white">{Math.round(aggregateDependency?.aiDependencyScore || latestReport.aiDependencyScore)}%</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <Zap className="w-3 h-3 text-neon-blue" />
                      <span className="text-[8px] font-black text-neon-blue uppercase tracking-widest">
                        Status: {aggregateDependency?.dependencyLevel || latestReport.dependencyLevel}
                      </span>
                    </div>

                    {(aggregateDependency?.trend || dependencyHistory).length > 1 && (
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 text-slate-500">
                          <TrendingUp className="w-3 h-3" />
                          <span className="text-[8px] font-black uppercase tracking-widest">Dependency Trend</span>
                        </div>
                        <div className="h-16">
                          <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={aggregateDependency?.trend || dependencyHistory}>
                              <Line 
                                type="monotone" 
                                dataKey="score" 
                                stroke="#4F8CFF" 
                                strokeWidth={2} 
                                dot={{ r: 2, fill: '#4F8CFF' }} 
                              />
                            </LineChart>
                          </ResponsiveContainer>
                        </div>
                      </div>
                    )}

                    {(weakConceptsData?.weakConcepts || latestReport.weakConcepts).length > 0 && (
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 text-slate-500">
                          <BookOpen className="w-3 h-3" />
                          <span className="text-[8px] font-black uppercase tracking-widest">Concepts Copied From AI</span>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {(weakConceptsData?.weakConcepts || latestReport.weakConcepts).map((concept: string, idx: number) => (
                            <span key={idx} className="text-[8px] font-bold text-slate-300 bg-white/5 px-2 py-0.5 rounded border border-white/5">
                              {concept}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {weakConceptsData?.recommendations && (
                      <div className="space-y-2 pt-2 border-t border-white/5">
                        <div className="flex items-center gap-2 text-neon-teal">
                          <Target className="w-3 h-3" />
                          <span className="text-[8px] font-black uppercase tracking-widest">Recommended Practice</span>
                        </div>
                        <ul className="space-y-1">
                          {weakConceptsData.recommendations.slice(0, 2).map((rec: string, idx: number) => (
                            <li key={idx} className="text-[9px] text-slate-400 flex items-start gap-1">
                              <div className="w-1 h-1 rounded-full bg-neon-teal mt-1 shrink-0" />
                              {rec}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="p-4 text-center border border-dashed border-white/10 rounded-xl">
                    <p className="text-[10px] text-slate-500 font-medium italic">No integrity data available yet. Complete a quiz to see analysis.</p>
                  </div>
                )}
              </div>

              {/* Integrity Status */}
              <div 
                onClick={() => onPageChange?.('integrity')}
                className="p-4 glass-dark rounded-2xl border-white/5 space-y-3 cursor-pointer hover:border-neon-teal/30 transition-all group"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-neon-teal">
                    <ShieldCheck className="w-4 h-4" />
                    <span className="text-[10px] font-bold uppercase tracking-widest">Integrity Status</span>
                  </div>
                  <span className="text-[10px] font-black text-neon-teal uppercase tracking-widest bg-neon-teal/10 px-2 py-0.5 rounded-md border border-neon-teal/20">
                    Verified
                  </span>
                </div>
                <div className="flex items-center gap-4">
                  <div className="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                    <motion.div 
                      initial={{ width: 0 }}
                      animate={{ width: `${100 - (latestMetric?.aiProbability || 0)}%` }}
                      className="h-full bg-neon-teal"
                    />
                  </div>
                  <span className="text-xs font-black text-white">{100 - (latestMetric?.aiProbability || 0)}%</span>
                </div>
                <p className="text-[9px] text-slate-500 font-medium group-hover:text-slate-300 transition-colors">
                  Learning integrity is high. Your behavioral patterns match your cognitive profile.
                </p>
              </div>

              {/* AI Mentor Suggestions */}
              <div className="p-4 glass-dark rounded-2xl border-white/5 space-y-3">
                <div className="flex items-center gap-2 text-neon-teal">
                  <Brain className="w-4 h-4" />
                  <span className="text-[10px] font-bold uppercase tracking-widest">Mentor Guidance</span>
                </div>
                <div className="text-xs text-slate-300 leading-relaxed prose prose-invert prose-xs">
                  <ReactMarkdown>{mentorTips}</ReactMarkdown>
                </div>
              </div>

              {/* Cognitive Trend */}
              <div className="p-4 glass-dark rounded-2xl border-white/5 space-y-3">
                <div className="flex items-center gap-2 text-neon-purple">
                  <Activity className="w-4 h-4" />
                  <span className="text-[10px] font-bold uppercase tracking-widest">Focus Trend</span>
                </div>
                <div className="h-24">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={metrics}>
                      <Line 
                        type="monotone" 
                        dataKey="focusScore" 
                        stroke="#4F8CFF" 
                        strokeWidth={2} 
                        dot={false} 
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Achievements */}
              <div className="pt-4 border-t border-white/5">
                <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-4">Recent Badges</h4>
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

              {/* Next Skill */}
              <div className="p-4 bg-gradient-to-br from-neon-blue/20 to-neon-purple/20 rounded-2xl border border-white/10 mt-auto">
                <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Next Skill to Unlock</p>
                <h4 className="text-lg font-black text-white tracking-tight">Generative Adversarial Networks</h4>
                <div className="mt-3 flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-neon-teal" />
                    <span className="text-[10px] font-bold text-slate-400 uppercase">80% Ready</span>
                  </div>
                  <button 
                    onClick={() => onPageChange?.('skills')}
                    className="p-2 bg-white/10 rounded-lg hover:bg-white/20 transition-colors"
                  >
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
