import React, { useState, useEffect } from 'react';
import { collection, query, where, orderBy, onSnapshot, limit } from 'firebase/firestore';
import { db, auth } from '../../firebase';
import { IntegrityReport, IntegrityAnalysis } from '../../types';
import { Shield, AlertTriangle, CheckCircle, Brain, Info, ArrowRight, Sparkles, ShieldCheck } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { format } from 'date-fns';
import ReactMarkdown from 'react-markdown';

export const IntegrityAnalyzer: React.FC = () => {
  const [reports, setReports] = useState<IntegrityReport[]>([]);
  const [selectedReport, setSelectedReport] = useState<IntegrityReport | null>(null);
  const [analyses, setAnalyses] = useState<IntegrityAnalysis[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!auth.currentUser) return;

    const q = query(
      collection(db, 'integrity_reports'),
      where('userId', '==', auth.currentUser.uid),
      orderBy('timestamp', 'desc'),
      limit(5)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const reportData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as IntegrityReport[];
      setReports(reportData);
      if (reportData.length > 0 && !selectedReport) {
        setSelectedReport(reportData[0]);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!selectedReport) return;

    const q = query(
      collection(db, 'integrity_analyses'),
      where('quizId', '==', selectedReport.quizId),
      where('userId', '==', auth.currentUser?.uid)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const analysisData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as IntegrityAnalysis[];
      setAnalyses(analysisData);
    });

    return () => unsubscribe();
  }, [selectedReport]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500"></div>
      </div>
    );
  }

  if (reports.length === 0) {
    return (
      <div className="bg-white rounded-2xl p-8 border border-black/5 text-center">
        <Shield className="w-12 h-12 text-slate-300 mx-auto mb-4" />
        <h3 className="text-lg font-medium text-slate-900">No Integrity Data Yet</h3>
        <p className="text-slate-500 mt-2">Complete a quiz to see your learning integrity analysis.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-emerald-100 rounded-lg">
            <Shield className="w-5 h-5 text-emerald-600" />
          </div>
          <div>
            <h2 className="text-xl font-semibold text-slate-900">Learning Integrity Analysis</h2>
            <p className="text-sm text-slate-500">AI assistance detection & behavioral patterns</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Reports List */}
        <div className="lg:col-span-1 space-y-4">
          <h3 className="text-sm font-medium text-slate-500 uppercase tracking-wider">Recent Reports</h3>
          {reports.map((report) => (
            <button
              key={report.id}
              onClick={() => setSelectedReport(report)}
              className={`w-full text-left p-4 rounded-xl border transition-all ${
                selectedReport?.id === report.id
                  ? 'bg-emerald-50 border-emerald-200 shadow-sm'
                  : 'bg-white border-black/5 hover:border-emerald-200'
              }`}
            >
              <div className="flex justify-between items-start mb-2">
                <span className="text-xs font-medium text-slate-400">
                  {format(new Date(report.timestamp), 'MMM d, h:mm a')}
                </span>
                <div className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                  report.averageAiProbability < 30 ? 'bg-emerald-100 text-emerald-700' :
                  report.averageAiProbability < 70 ? 'bg-amber-100 text-amber-700' :
                  'bg-rose-100 text-rose-700'
                }`}>
                  {report.averageAiProbability.toFixed(0)}% AI Prob
                </div>
              </div>
              <h4 className="font-medium text-slate-900 truncate">Quiz: {report.quizId}</h4>
              <div className="mt-2 flex gap-2">
                <div className="flex-1 h-1 bg-slate-100 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-emerald-500" 
                    style={{ width: `${(report.studentWrittenCount / report.totalQuestions) * 100}%` }}
                  />
                </div>
              </div>
            </button>
          ))}
        </div>

        {/* Report Detail */}
        <div className="lg:col-span-2 space-y-6">
          <AnimatePresence mode="wait">
            {selectedReport && (
              <motion.div
                key={selectedReport.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="bg-white rounded-2xl border border-black/5 p-6 shadow-sm"
              >
                <div className="grid grid-cols-3 gap-4 mb-8">
                  <div className="p-4 bg-slate-50 rounded-xl text-center border border-black/5">
                    <div className="text-2xl font-bold text-slate-900">{selectedReport.studentWrittenCount}</div>
                    <div className="text-xs text-slate-500 uppercase font-medium mt-1">Student Written</div>
                  </div>
                  <div className="p-4 bg-slate-50 rounded-xl text-center border border-black/5">
                    <div className="text-2xl font-bold text-amber-600">{selectedReport.aiAssistedCount}</div>
                    <div className="text-xs text-slate-500 uppercase font-medium mt-1">AI Assisted</div>
                  </div>
                  <div className="p-4 bg-slate-50 rounded-xl text-center border border-black/5">
                    <div className="text-2xl font-bold text-rose-600">{selectedReport.highlyAiGeneratedCount}</div>
                    <div className="text-xs text-slate-500 uppercase font-medium mt-1">Highly AI</div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                  <div className="p-5 glass rounded-2xl border border-black/5">
                    <div className="flex items-center gap-2 mb-4">
                      <Shield className="w-4 h-4 text-emerald-500" />
                      <h4 className="text-xs font-bold uppercase tracking-widest text-slate-500">AI Dependency Analysis</h4>
                    </div>
                    <div className="flex items-end justify-between mb-2">
                      <span className="text-3xl font-black text-slate-900">{Math.round(selectedReport.aiDependencyScore)}%</span>
                      <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                        selectedReport.aiDependencyScore < 25 ? 'bg-emerald-100 text-emerald-700' :
                        selectedReport.aiDependencyScore < 50 ? 'bg-amber-100 text-amber-700' :
                        'bg-rose-100 text-rose-700'
                      }`}>
                        {selectedReport.dependencyLevel}
                      </span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div 
                        className={`h-full ${
                          selectedReport.aiDependencyScore < 25 ? 'bg-emerald-500' :
                          selectedReport.aiDependencyScore < 50 ? 'bg-amber-500' :
                          'bg-rose-500'
                        }`}
                        style={{ width: `${selectedReport.aiDependencyScore}%` }}
                      />
                    </div>
                  </div>

                  <div className="p-5 glass rounded-2xl border border-black/5">
                    <div className="flex items-center gap-2 mb-4">
                      <CheckCircle className="w-4 h-4 text-blue-500" />
                      <h4 className="text-xs font-bold uppercase tracking-widest text-slate-500">Smart Recommendations</h4>
                    </div>
                    <ul className="space-y-2">
                      {selectedReport.recommendations?.slice(0, 3).map((rec, i) => (
                        <li key={i} className="flex items-start gap-2 text-xs text-slate-600">
                          <ArrowRight className="w-3 h-3 text-blue-500 mt-0.5 shrink-0" />
                          {rec}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="bg-emerald-50 rounded-xl p-4 border border-emerald-100 mb-8">
                  <div className="flex gap-3">
                    <Info className="w-5 h-5 text-emerald-600 shrink-0" />
                    <p className="text-sm text-emerald-800 leading-relaxed italic">
                      "{selectedReport.feedback}"
                    </p>
                  </div>
                </div>

                <h3 className="text-lg font-semibold text-slate-900 mb-4">Question Analysis</h3>
                <div className="space-y-4">
                  {analyses.map((analysis, idx) => (
                    <div key={analysis.id} className="border border-black/5 rounded-xl p-4 hover:bg-slate-50 transition-colors">
                      <div className="flex justify-between items-start mb-3">
                        <div className="flex items-center gap-2">
                          <span className="w-6 h-6 bg-slate-900 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                            Q{idx + 1}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            analysis.classification === 'Student Written' ? 'bg-emerald-100 text-emerald-700' :
                            analysis.classification === 'Possibly AI Assisted' ? 'bg-amber-100 text-amber-700' :
                            'bg-rose-100 text-rose-700'
                          }`}>
                            {analysis.classification}
                          </span>
                        </div>
                        <div className="text-right">
                          <div className="text-xs font-bold text-slate-900">{analysis.aiProbabilityScore}% Probability</div>
                          <div className="text-[10px] text-slate-400">AI Detection Score</div>
                        </div>
                      </div>

                      <div className="bg-white p-3 rounded-lg border border-black/5 mb-3 text-sm text-slate-600 line-clamp-2 italic">
                        "{analysis.answerText}"
                      </div>
                      
                      <div className="flex items-center justify-between mb-4 p-2 bg-slate-50 rounded-lg border border-black/5">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">AI Probability:</span>
                          <span className={`text-xs font-bold ${
                            analysis.aiProbabilityScore > 70 ? 'text-rose-600' :
                            analysis.aiProbabilityScore > 40 ? 'text-amber-600' :
                            'text-emerald-600'
                          }`}>
                            {analysis.aiProbabilityScore}%
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Status:</span>
                          <span className={`text-xs font-bold ${
                            analysis.aiProbabilityScore > 70 ? 'text-rose-600' :
                            analysis.aiProbabilityScore > 40 ? 'text-amber-600' :
                            'text-emerald-600'
                          }`}>
                            {analysis.classification}
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div className="flex items-center gap-2">
                          <div className={`w-2 h-2 rounded-full ${analysis.pasteDetected ? 'bg-rose-500' : 'bg-emerald-500'}`} />
                          <span className="text-[10px] text-slate-500 uppercase font-medium">Paste: {analysis.pasteDetected ? 'Yes' : 'No'}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className={`w-2 h-2 rounded-full ${analysis.suddenInsertion ? 'bg-rose-500' : 'bg-emerald-500'}`} />
                          <span className="text-[10px] text-slate-500 uppercase font-medium">Sudden: {analysis.suddenInsertion ? 'Yes' : 'No'}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="w-2 h-2 rounded-full bg-blue-500" />
                          <span className="text-[10px] text-slate-500 uppercase font-medium">Speed: {analysis.typingSpeed.toFixed(0)} CPM</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="w-2 h-2 rounded-full bg-indigo-500" />
                          <span className="text-[10px] text-slate-500 uppercase font-medium">Pauses: {analysis.typingPauses}</span>
                        </div>
                      </div>

                      <div className="mt-4 pt-4 border-t border-black/5 space-y-4">
                        <div className="flex gap-2">
                          <Brain className="w-4 h-4 text-slate-400 shrink-0" />
                          <p className="text-xs text-slate-500 leading-relaxed">
                            <span className="font-semibold text-slate-700">AI Analysis:</span> {analysis.analysisReason}
                          </p>
                        </div>
                        
                        {analysis.conceptSummary && (
                          <div className="p-4 bg-blue-50 rounded-xl border border-blue-100">
                            <h5 className="text-[10px] font-bold uppercase tracking-widest text-blue-600 mb-2 flex items-center gap-2">
                              <Sparkles className="w-3 h-3" />
                              Concept Summarizer: {analysis.conceptTopic}
                            </h5>
                            <div className="text-xs text-blue-800 leading-relaxed prose prose-blue prose-xs max-w-none">
                              <ReactMarkdown>{analysis.conceptSummary}</ReactMarkdown>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};
