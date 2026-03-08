import React, { useState, useEffect, useRef } from 'react';
import { Module, IntegrityAnalysis } from '../types';
import { useAuth } from '../context/AuthContext';
import { Timer, AlertCircle, CheckCircle2, ShieldCheck, ShieldAlert, Copy, ExternalLink, RefreshCw, Sparkles, ArrowRight, ChevronRight, Activity, Brain, Zap, Target, Cpu, Keyboard, MousePointer2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { collection, addDoc, doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { calculateCognitiveMetrics, predictBurnout } from '../services/mlEngine';
import { useIntegrityMonitor } from '../hooks/useIntegrityMonitor';
import { analyzeAnswerIntegrity, generateIntegrityReport } from '../services/integrityService';

export const Quiz: React.FC<{ module: Module; onComplete: () => void }> = ({ module, onComplete }) => {
  const { user } = useAuth();
  const questions = JSON.parse(module.content);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<any[]>([]);
  const [startTime] = useState(Date.now());
  const [questionStartTime, setQuestionStartTime] = useState(Date.now());
  const [responseTimes, setResponseTimes] = useState<number[]>([]);
  const [inactivityGaps, setInactivityGaps] = useState(0);
  const [mouseClicks, setMouseClicks] = useState(0);
  const [keyPresses, setKeyPresses] = useState(0);
  const [tabSwitches, setTabSwitches] = useState(0);
  const [pasteEvents, setPasteEvents] = useState(0);
  const [aiProbability, setAiProbability] = useState(0);
  const [mouseMovements, setMouseMovements] = useState(0);
  const [backspaces, setBackspaces] = useState(0);
  const [scrollEvents, setScrollEvents] = useState(0);
  const [idleDuration, setIdleDuration] = useState(0);
  const [isFinished, setIsFinished] = useState(false);
  const [results, setResults] = useState<any>(null);
  const [showAlert, setShowAlert] = useState(false);
  const [alertMessage, setAlertMessage] = useState('');
  const [openAnswer, setOpenAnswer] = useState('');
  const [analyses, setAnalyses] = useState<IntegrityAnalysis[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [currentAnalysis, setCurrentAnalysis] = useState<Partial<IntegrityAnalysis> | null>(null);
  const [testMode, setTestMode] = useState(false);

  const { stats, handleKeyDown, handleChange, handlePaste, resetStats } = useIntegrityMonitor();

  const lastActivityRef = useRef(Date.now());
  const alertTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (aiProbability > 60 && !showAlert) {
      setAlertMessage("AI Detection Alert: Unusual behavioral patterns detected. Please ensure you are answering manually.");
      setShowAlert(true);
      
      if (alertTimeoutRef.current) clearTimeout(alertTimeoutRef.current);
      alertTimeoutRef.current = setTimeout(() => setShowAlert(false), 5000);
    }
  }, [aiProbability]);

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
    const handleVisibilityChange = () => {
      if (document.hidden) {
        setTabSwitches(prev => prev + 1);
      }
    };

    window.addEventListener('mousedown', handleMouseClick);
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('scroll', handleScroll);
    window.addEventListener('visibilitychange', handleVisibilityChange);

    const interval = setInterval(() => {
      const timeSinceLast = Date.now() - lastActivityRef.current;
      if (timeSinceLast > 5000) {
        setInactivityGaps(prev => prev + 1);
        setIdleDuration(prev => prev + Math.floor(timeSinceLast / 1000));
        lastActivityRef.current = Date.now();
      }
    }, 1000);

    return () => {
      window.removeEventListener('mousedown', handleMouseClick);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('visibilitychange', handleVisibilityChange);
      clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    let prob = 0;
    if (tabSwitches > 0) prob += Math.min(tabSwitches * 30, 60);
    if (stats.pasteDetected) prob += 50;
    if (stats.suddenInsertion) prob += 40;
    if (stats.typingSpeed > 600) prob += 50; // Superhuman typing
    
    const tooFastCount = responseTimes.filter(t => t < 1.2).length;
    if (tooFastCount > 0) prob += Math.min(tooFastCount * 25, 50);
    
    setAiProbability(Math.min(prob, 100));
  }, [tabSwitches, stats, responseTimes]);

  const handleAnswer = async (answer: any) => {
    setIsAnalyzing(true);
    const now = Date.now();
    const question = questions[currentIdx];
    
    // If it was an open ended question, analyze it
    if (question.type === 'open') {
      const analysis = await analyzeAnswerIntegrity(answer, question.q, {
        typingSpeed: stats.typingSpeed,
        typingPauses: stats.pauses,
        pasteDetected: stats.pasteDetected,
        suddenInsertion: stats.suddenInsertion,
        responseTime: (now - questionStartTime) / 1000,
        typingTime: stats.typingTime,
        keystrokes: stats.keystrokes
      } as any);
      
      const fullAnalysis = {
        ...analysis,
        userId: user?.id || '',
        quizId: module.title,
        questionId: `q_${currentIdx}`,
        questionText: question.q,
        timestamp: serverTimestamp()
      };
      
      setCurrentAnalysis(fullAnalysis as any);
      setAnalyses(prev => [...prev, fullAnalysis as any]);
      
      // Save analysis to Firestore
      try {
        await addDoc(collection(db, 'integrity_analyses'), fullAnalysis);
      } catch (e) {
        console.error("Error saving analysis", e);
      }
      
      setIsAnalyzing(false);
      return; // Wait for user to click "Next"
    }

    setResponseTimes([...responseTimes, (now - questionStartTime) / 1000]);
    setAnswers([...answers, answer]);
    lastActivityRef.current = now;
    setOpenAnswer('');
    resetStats();

    if (currentIdx < questions.length - 1) {
      setCurrentIdx(currentIdx + 1);
      setQuestionStartTime(now);
      setIsAnalyzing(false);
    } else {
      finishQuiz([...answers, answer], [...responseTimes, (now - questionStartTime) / 1000]);
    }
  };

  const nextQuestion = () => {
    const now = Date.now();
    setResponseTimes([...responseTimes, (now - questionStartTime) / 1000]);
    setAnswers([...answers, openAnswer]);
    lastActivityRef.current = now;
    setOpenAnswer('');
    setCurrentAnalysis(null);
    resetStats();

    if (currentIdx < questions.length - 1) {
      setCurrentIdx(currentIdx + 1);
      setQuestionStartTime(now);
    } else {
      finishQuiz([...answers, openAnswer], [...responseTimes, (now - questionStartTime) / 1000]);
    }
  };

  const finishQuiz = async (finalAnswers: any[], finalTimes: number[]) => {
    const score = finalAnswers.reduce((acc, ans, i) => {
      const question = questions[i];
      if (!question) return acc;
      if (question.type === 'open') return acc + 1; // Open ended are marked as correct for now
      return acc + (ans === question.correct ? 1 : 0);
    }, 0);

    const avgResponseTime = finalTimes.length > 0 ? finalTimes.reduce((a, b) => a + b, 0) / finalTimes.length : 0;
    const errorRate = (questions.length - score) / questions.length;
    const accuracy = score / questions.length;

    const cognitiveMetrics = calculateCognitiveMetrics({
      accuracy,
      avg_response_time: avgResponseTime,
      session_duration: finalTimes.reduce((a, b) => a + b, 0),
      error_rate: errorRate
    });

    const burnoutProb = predictBurnout({
      ...cognitiveMetrics,
      error_rate: errorRate,
      response_delay: avgResponseTime
    });

    // Generate Integrity Report
    const report = await generateIntegrityReport(analyses, questions.length);
    const fullReport = {
      ...report,
      userId: user?.id,
      quizId: module.title,
      timestamp: serverTimestamp()
    };

    const resultData = {
      userId: user?.id,
      moduleId: module.id,
      score,
      total: questions.length,
      responseTime: avgResponseTime,
      errorRate,
      focusScore: cognitiveMetrics.focus_score,
      fatigueIndex: cognitiveMetrics.fatigue_index,
      stressProbability: cognitiveMetrics.stress_probability,
      burnoutProbability: burnoutProb,
      aiProbability: aiProbability,
      timestamp: serverTimestamp()
    };

    try {
      await addDoc(collection(db, 'quiz_results'), resultData);
      await addDoc(collection(db, 'integrity_reports'), fullReport);
      
      const skillId = `${user?.id}_${module.title.replace(/\s+/g, '_')}`;
      await setDoc(doc(db, 'skills', skillId), {
        userId: user?.id,
        name: module.title,
        score: Math.round(accuracy * 100),
        lastUpdated: serverTimestamp()
      }, { merge: true });

      setResults({ 
        score, 
        total: questions.length, 
        focus_score: cognitiveMetrics.focus_score,
        fatigue_index: cognitiveMetrics.fatigue_index,
        stress_probability: cognitiveMetrics.stress_probability,
        burnout_probability: burnoutProb,
        integrity_report: fullReport
      });
      setIsFinished(true);
      setIsAnalyzing(false);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'quiz_results');
    }
  };

  if (isFinished) {
    return (
      <motion.div 
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="max-w-2xl mx-auto glass p-12 rounded-[3rem] border-white/5 text-center space-y-8 shadow-2xl"
      >
        <div className="w-24 h-24 bg-neon-teal/20 text-neon-teal rounded-full flex items-center justify-center mx-auto border border-neon-teal/30 shadow-[0_0_30px_rgba(0,229,255,0.2)]">
          <CheckCircle2 className="w-12 h-12" />
        </div>
        <div>
          <h2 className="text-4xl font-black text-white tracking-tighter">Assessment Complete</h2>
          <p className="text-slate-400 mt-2 font-medium">Neural synchronization successful. Performance data logged.</p>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <MetricBox label="Focus Score" value={Math.round(results.focus_score)} icon={<Target className="w-4 h-4" />} />
          <MetricBox label="Fatigue Index" value={Math.round(results.fatigue_index)} icon={<Activity className="w-4 h-4" />} />
          <MetricBox label="Stress Prob." value={Math.round(results.stress_probability)} icon={<Brain className="w-4 h-4" />} />
          <MetricBox label="Burnout Risk" value={Math.round(results.burnout_probability)} icon={<Zap className="w-4 h-4" />} />
        </div>

        {results.integrity_report && (
          <div className="space-y-6 text-left">
            <div className="p-6 glass-dark rounded-3xl border border-white/10 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <ShieldCheck className="w-6 h-6 text-neon-teal" />
                  <h3 className="text-lg font-black text-white uppercase tracking-tight">Learning Integrity Report</h3>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">AI Dependency Score</p>
                  <p className="text-2xl font-black text-neon-blue">{Math.round(results.integrity_report.aiDependencyScore)}%</p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="p-3 bg-white/5 rounded-xl border border-white/5">
                  <p className="text-[8px] font-black text-slate-500 uppercase tracking-widest">Student Written</p>
                  <p className="text-lg font-black text-white">{results.integrity_report.studentWrittenCount}</p>
                </div>
                <div className="p-3 bg-white/5 rounded-xl border border-white/5">
                  <p className="text-[8px] font-black text-slate-500 uppercase tracking-widest">AI Assisted</p>
                  <p className="text-lg font-black text-orange-500">{results.integrity_report.aiAssistedCount}</p>
                </div>
                <div className="p-3 bg-white/5 rounded-xl border border-white/5">
                  <p className="text-[8px] font-black text-slate-500 uppercase tracking-widest">AI Generated</p>
                  <p className="text-lg font-black text-red-500">{results.integrity_report.highlyAiGeneratedCount}</p>
                </div>
              </div>

              <div className="p-4 bg-neon-blue/5 border border-neon-blue/20 rounded-2xl">
                <div className="flex items-center gap-2 mb-2">
                  <Zap className="w-4 h-4 text-neon-blue" />
                  <p className="text-[10px] font-black text-neon-blue uppercase tracking-widest">Classification: {results.integrity_report.dependencyLevel}</p>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed italic">"{results.integrity_report.feedback}"</p>
              </div>
            </div>

            {results.integrity_report.flaggedQuestions.length > 0 && (
              <div className="space-y-4">
                <div className="flex items-center gap-2 px-2">
                  <ShieldAlert className="w-4 h-4 text-red-500" />
                  <h4 className="text-xs font-black text-slate-500 uppercase tracking-[0.2em]">Flagged Concepts & Learning Path</h4>
                </div>
                {results.integrity_report.flaggedQuestions.map((q: any, idx: number) => (
                  <div key={idx} className="p-6 glass-dark rounded-3xl border border-red-500/20 space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 text-red-500" />
                        <span className="text-xs font-black text-white uppercase tracking-tight">Question {q.questionId.split('_')[1]}</span>
                      </div>
                      <span className="text-xs font-black text-red-500 uppercase tracking-widest">AI Prob: {q.probability}%</span>
                    </div>
                    
                    <div className="space-y-2">
                      <p className="text-xs font-bold text-slate-300 italic">"{q.questionText}"</p>
                      <p className="text-[10px] text-slate-500 font-medium bg-red-500/5 p-2 rounded-lg border border-red-500/10">
                        Reason: {q.reason}
                      </p>
                    </div>

                    {q.conceptSummary && (
                      <div className="p-4 bg-white/5 rounded-2xl border border-white/10 space-y-3">
                        <div className="flex items-center gap-2">
                          <Sparkles className="w-4 h-4 text-neon-teal" />
                          <p className="text-[10px] font-black text-neon-teal uppercase tracking-widest">Simplified Concept Explanation</p>
                        </div>
                        <div className="text-xs text-slate-300 leading-relaxed prose prose-invert prose-xs max-w-none">
                          <div className="whitespace-pre-wrap">{q.conceptSummary}</div>
                        </div>
                        <div className="pt-2 border-t border-white/5">
                          <p className="text-[9px] font-black text-neon-blue uppercase tracking-widest">Goal: Master this to avoid AI next time</p>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {results.integrity_report.recommendations.length > 0 && (
              <div className="p-6 glass-dark rounded-3xl border border-neon-teal/20 space-y-4">
                <div className="flex items-center gap-2">
                  <Target className="w-5 h-5 text-neon-teal" />
                  <h4 className="text-xs font-black text-white uppercase tracking-widest">Smart Practice Recommendations</h4>
                </div>
                <ul className="space-y-2">
                  {results.integrity_report.recommendations.map((rec: string, idx: number) => (
                    <li key={idx} className="flex items-start gap-3 text-xs text-slate-400">
                      <div className="w-1.5 h-1.5 rounded-full bg-neon-teal mt-1.5 shrink-0" />
                      {rec}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {results.burnoutProbability > 70 && (
          <div className="bg-neon-purple/10 border border-neon-purple/20 p-6 rounded-2xl flex items-start gap-4 text-left">
            <AlertCircle className="w-6 h-6 text-neon-purple shrink-0" />
            <div>
              <p className="text-sm font-black text-neon-purple uppercase tracking-wider">High Burnout Risk Detected</p>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">Neural fatigue detected. We've optimized your learning path for recovery. Recommended: 15m break.</p>
            </div>
          </div>
        )}

        <button
          onClick={onComplete}
          className="w-full py-4 bg-neon-blue text-white font-black uppercase tracking-[0.2em] text-xs rounded-2xl hover:scale-[1.02] transition-transform shadow-[0_0_20px_rgba(79,140,255,0.3)]"
        >
          Return to Command Center
        </button>
      </motion.div>
    );
  }

  const q = questions[currentIdx];

  return (
    <div className="max-w-3xl mx-auto space-y-8 relative p-4">
      <AnimatePresence>
        {showAlert && (
          <motion.div 
            initial={{ y: -100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -100, opacity: 0 }}
            className="fixed top-8 left-1/2 -translate-x-1/2 z-50 w-full max-w-md"
          >
            <div className="bg-red-600 text-white p-5 rounded-3xl shadow-2xl border border-red-400/50 flex items-start gap-4 mx-4 backdrop-blur-xl">
              <div className="p-3 bg-white/20 rounded-2xl">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <div className="flex-1">
                <h4 className="font-black text-xs uppercase tracking-[0.2em]">Integrity Breach Detected</h4>
                <p className="text-xs text-red-100 mt-1 leading-relaxed font-medium">{alertMessage}</p>
              </div>
              <button onClick={() => setShowAlert(false)} className="text-white/60 hover:text-white p-1">
                <AlertCircle className="w-5 h-5" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className={`glass p-6 rounded-[2rem] border-white/5 flex items-center justify-between transition-all duration-500 ${
          aiProbability > 50 ? 'shadow-[0_0_30px_rgba(239,68,68,0.2)] border-red-500/30' : 
          aiProbability > 20 ? 'shadow-[0_0_30px_rgba(249,115,22,0.2)] border-orange-500/30' : 
          'shadow-[0_0_30px_rgba(0,229,255,0.1)] border-neon-teal/30'
        }`}
      >
        <div className="flex items-center gap-4">
          <div className={`p-4 rounded-2xl ${
            aiProbability > 50 ? 'bg-red-500/10 text-red-500' : 
            aiProbability > 20 ? 'bg-orange-500/10 text-orange-500' : 
            'bg-neon-teal/10 text-neon-teal'
          } border border-white/5`}>
            {aiProbability > 50 ? <ShieldAlert className="w-6 h-6" /> : <ShieldCheck className="w-6 h-6" />}
          </div>
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-500">Integrity Status</p>
            <p className={`text-sm font-black tracking-tight ${
              aiProbability > 50 ? 'text-red-500' : 
              aiProbability > 20 ? 'text-orange-500' : 
              'text-neon-teal'
            }`}>
              {aiProbability > 50 ? 'CRITICAL ANOMALY DETECTED' : 
               aiProbability > 20 ? 'BEHAVIORAL DRIFT LOGGED' : 
               'HUMAN SIGNATURE VERIFIED'}
            </p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em]">AI Probability</p>
          <p className={`text-3xl font-black tracking-tighter ${
            aiProbability > 50 ? 'text-red-500' : 
            aiProbability > 20 ? 'text-orange-500' : 
            'text-neon-teal'
          }`}>{aiProbability}%</p>
        </div>
      </motion.div>

      <div className="flex justify-between items-center px-2">
        <div className="flex items-center gap-3 text-slate-400 font-black text-[10px] uppercase tracking-[0.3em]">
          <Cpu className="w-4 h-4 text-neon-blue" />
          <span>Node {currentIdx + 1} of {questions.length}</span>
        </div>
        <div className="flex items-center gap-4">
          <button 
            onClick={() => setTestMode(!testMode)}
            className={`px-3 py-1 rounded-full text-[8px] font-black uppercase tracking-widest transition-all ${
              testMode ? 'bg-neon-purple text-white' : 'bg-white/5 text-slate-500'
            }`}
          >
            Test Mode: {testMode ? 'ON' : 'OFF'}
          </button>
          <div className="h-1.5 w-32 bg-white/5 rounded-full overflow-hidden border border-white/5">
            <motion.div 
              initial={{ width: 0 }}
              animate={{ width: `${((currentIdx + 1) / questions.length) * 100}%` }}
              className="h-full bg-neon-blue shadow-[0_0_10px_rgba(79,140,255,0.5)]" 
            />
          </div>
        </div>
      </div>

      <motion.div 
        key={currentIdx}
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        className="glass p-10 md:p-16 rounded-[3rem] border-white/5 shadow-2xl relative overflow-hidden"
      >
        <div className="absolute top-0 right-0 p-12 opacity-5">
          <Sparkles className="w-32 h-32 text-neon-blue" />
        </div>
        <h3 className="text-3xl md:text-4xl font-black text-white tracking-tight leading-tight mb-12 relative z-10">
          {q.q}
        </h3>
        <div className="space-y-4 relative z-10">
          {q.type === 'open' ? (
            <div className="space-y-6">
              {currentAnalysis ? (
                <motion.div 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-6"
                >
                  <div className={`p-6 rounded-3xl border ${
                    currentAnalysis.aiProbabilityScore! > 70 ? 'bg-red-500/10 border-red-500/30' :
                    currentAnalysis.aiProbabilityScore! > 40 ? 'bg-orange-500/10 border-orange-500/30' :
                    'bg-emerald-500/10 border-emerald-500/30'
                  }`}>
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-3">
                        <ShieldCheck className={`w-6 h-6 ${
                          currentAnalysis.aiProbabilityScore! > 40 ? 'text-red-500' : 'text-emerald-500'
                        }`} />
                        <h4 className="text-sm font-black text-white uppercase tracking-tight">AI Integrity Analysis</h4>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">AI Probability</p>
                        <p className={`text-2xl font-black ${
                          currentAnalysis.aiProbabilityScore! > 70 ? 'text-red-500' :
                          currentAnalysis.aiProbabilityScore! > 40 ? 'text-orange-500' :
                          'text-emerald-500'
                        }`}>{currentAnalysis.aiProbabilityScore}%</p>
                      </div>
                    </div>
                    
                    <p className="text-xs text-slate-300 font-medium mb-4">
                      {currentAnalysis.analysisReason}
                    </p>

                    {currentAnalysis.aiProbabilityScore! >= 50 && (
                      <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-2xl mb-4">
                        <div className="flex items-center gap-2 text-red-500 mb-1">
                          <AlertCircle className="w-4 h-4" />
                          <p className="text-[10px] font-black uppercase tracking-widest">Visual Warning</p>
                        </div>
                        <p className="text-xs text-red-200 font-medium italic">
                          "This answer appears to be AI-assisted. Please review the concept below."
                        </p>
                      </div>
                    )}

                    {currentAnalysis.conceptSummary && (
                      <div className="p-4 bg-white/5 rounded-2xl border border-white/10 space-y-3">
                        <div className="flex items-center gap-2">
                          <Sparkles className="w-4 h-4 text-neon-teal" />
                          <p className="text-[10px] font-black text-neon-teal uppercase tracking-widest">Simplified Concept Explanation</p>
                        </div>
                        <div className="text-xs text-slate-300 leading-relaxed prose prose-invert prose-xs max-w-none">
                          <div className="whitespace-pre-wrap">{currentAnalysis.conceptSummary}</div>
                        </div>
                      </div>
                    )}
                  </div>

                  <button
                    onClick={nextQuestion}
                    className="w-full py-4 bg-neon-blue text-white font-black uppercase tracking-[0.2em] text-xs rounded-2xl hover:scale-[1.02] transition-all shadow-[0_0_20px_rgba(79,140,255,0.3)] flex items-center justify-center gap-3"
                  >
                    Next Question
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </motion.div>
              ) : (
                <>
                  <div className="relative">
                    <textarea
                      value={openAnswer}
                      onChange={(e) => {
                        setOpenAnswer(e.target.value);
                        handleChange(e);
                      }}
                      onKeyDown={handleKeyDown}
                      onPaste={handlePaste}
                      placeholder="Type your detailed explanation here..."
                      className="w-full h-48 p-6 glass-dark border border-white/5 rounded-3xl focus:border-neon-blue/50 focus:ring-1 focus:ring-neon-blue/20 transition-all text-slate-200 font-medium resize-none placeholder:text-slate-600"
                    />
                    <div className="absolute bottom-4 right-4 flex gap-4">
                      <div className="flex items-center gap-2 px-3 py-1 bg-white/5 rounded-full border border-white/5">
                        <Keyboard className="w-3 h-3 text-slate-500" />
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">{stats.typingSpeed.toFixed(0)} CPM</span>
                      </div>
                      <div className="flex items-center gap-2 px-3 py-1 bg-white/5 rounded-full border border-white/5">
                        <MousePointer2 className="w-3 h-3 text-slate-500" />
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">{stats.pauses} Pauses</span>
                      </div>
                    </div>
                  </div>

                  {testMode && (
                    <div className="grid grid-cols-3 gap-2">
                      <button 
                        onClick={() => {
                          setOpenAnswer("This is a long block of text that I am simulating as a paste event to test the integrity system's detection capabilities. It should trigger the sudden insertion and paste detected flags correctly.");
                          handlePaste({} as any);
                        }}
                        className="p-2 bg-white/5 border border-white/10 rounded-xl text-[8px] font-black uppercase text-slate-400 hover:text-white hover:bg-white/10"
                      >
                        Simulate Paste
                      </button>
                      <button 
                        onClick={() => {
                          setOpenAnswer("Instant text insertion simulation.");
                          handleChange({ target: { value: "Instant text insertion simulation. This is more than fifty characters long to trigger the sudden insertion flag in the system for testing purposes." } } as any);
                        }}
                        className="p-2 bg-white/5 border border-white/10 rounded-xl text-[8px] font-black uppercase text-slate-400 hover:text-white hover:bg-white/10"
                      >
                        Simulate Sudden
                      </button>
                      <button 
                        onClick={() => {
                          setOpenAnswer("Fast submission.");
                          handleAnswer("Fast submission.");
                        }}
                        className="p-2 bg-white/5 border border-white/10 rounded-xl text-[8px] font-black uppercase text-slate-400 hover:text-white hover:bg-white/10"
                      >
                        Simulate Fast
                      </button>
                    </div>
                  )}

                  <button
                    disabled={openAnswer.length < 10 || isAnalyzing}
                    onClick={() => handleAnswer(openAnswer)}
                    className="w-full py-4 bg-neon-blue text-white font-black uppercase tracking-[0.2em] text-xs rounded-2xl hover:scale-[1.02] transition-all shadow-[0_0_20px_rgba(79,140,255,0.3)] disabled:opacity-50 disabled:hover:scale-100 flex items-center justify-center gap-3"
                  >
                    {isAnalyzing ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        Analyzing Integrity...
                      </>
                    ) : (
                      <>
                        Submit Answer
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </>
              )}
            </div>
          ) : (
            q.a.map((opt: string, i: number) => (
              <button
                key={i}
                onClick={() => handleAnswer(i)}
                className="w-full p-6 text-left glass-dark border border-white/5 rounded-2xl hover:border-neon-blue/50 hover:bg-neon-blue/5 transition-all font-bold text-slate-300 hover:text-white group flex justify-between items-center"
              >
                <span>{opt}</span>
                <ChevronRight className="w-5 h-5 opacity-0 group-hover:opacity-100 group-hover:translate-x-1 transition-all text-neon-blue" />
              </button>
            ))
          )}
        </div>
      </motion.div>
    </div>
  );
};

const MetricBox = ({ label, value, icon }: any) => (
  <div className="glass-dark p-5 rounded-2xl border border-white/5 text-left">
    <div className="flex items-center gap-2 mb-2">
      <div className="text-neon-blue">{icon}</div>
      <p className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em]">{label}</p>
    </div>
    <p className="text-2xl font-black text-white tracking-tighter">{value}%</p>
  </div>
);
