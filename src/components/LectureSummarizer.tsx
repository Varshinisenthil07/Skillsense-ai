import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { FileText, Sparkles, Copy, Check, Loader2, List, Target, Lightbulb } from 'lucide-react';
import { generateContent } from '../services/openRouter';
import ReactMarkdown from 'react-markdown';

export const LectureSummarizer = () => {
  const [text, setText] = useState('');
  const [summary, setSummary] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleSummarize = async () => {
    if (!text.trim()) return;
    setLoading(true);
    try {
      const response = await generateContent(`Summarize the following lecture notes or transcript. 
        Provide a structured summary with:
        1. Executive Summary
        2. Key Takeaways (bullet points)
        3. Important Concepts/Definitions
        4. Action Items for further study
        
        Content: ${text}`, {
        temperature: 0.7,
      });

      setSummary(response || "Failed to generate summary.");
    } catch (error) {
      console.error("Summarization error:", error);
      setSummary("An error occurred while generating the summary. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = () => {
    if (summary) {
      navigator.clipboard.writeText(summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 p-6">
      <header className="text-center space-y-2">
        <div className="w-16 h-16 bg-indigo-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
          <FileText className="w-8 h-8 text-indigo-600" />
        </div>
        <h1 className="text-3xl font-bold tracking-tight">AI Lecture Summarizer</h1>
        <p className="text-slate-500">Transform long transcripts and messy notes into structured study guides.</p>
      </header>

      <div className="grid grid-cols-1 gap-8">
        <div className="bg-white rounded-3xl shadow-sm border border-slate-100 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold uppercase tracking-widest text-slate-400">Input Content</h3>
            <span className="text-xs text-slate-400">{text.length} characters</span>
          </div>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Paste your lecture transcript, notes, or textbook content here..."
            className="w-full h-64 p-4 bg-slate-50 rounded-2xl border-none focus:ring-2 focus:ring-indigo-500 transition-all resize-none text-slate-700 font-medium"
          />
          <button
            onClick={handleSummarize}
            disabled={loading || !text.trim()}
            className="w-full py-4 bg-indigo-600 text-white font-bold rounded-2xl hover:bg-indigo-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-lg shadow-indigo-100"
          >
            {loading ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Analyzing Content...
              </>
            ) : (
              <>
                <Sparkles className="w-5 h-5" />
                Generate Smart Summary
              </>
            )}
          </button>
        </div>

        <AnimatePresence>
          {summary && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden"
            >
              <div className="p-6 border-b border-slate-50 flex items-center justify-between bg-slate-50/50">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-indigo-600" />
                  <h3 className="font-bold">AI Generated Summary</h3>
                </div>
                <button
                  onClick={copyToClipboard}
                  className="p-2 hover:bg-white rounded-lg transition-colors text-slate-500"
                  title="Copy to clipboard"
                >
                  {copied ? <Check className="w-5 h-5 text-emerald-500" /> : <Copy className="w-5 h-5" />}
                </button>
              </div>
              <div className="p-8 prose prose-slate max-w-none">
                <div className="markdown-body">
                  <ReactMarkdown>{summary}</ReactMarkdown>
                </div>
              </div>
              <div className="p-6 bg-indigo-50/50 border-t border-indigo-100 grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="flex items-center gap-3 p-3 bg-white rounded-xl border border-indigo-100">
                  <List className="w-5 h-5 text-indigo-600" />
                  <span className="text-xs font-bold text-slate-600">Structured</span>
                </div>
                <div className="flex items-center gap-3 p-3 bg-white rounded-xl border border-indigo-100">
                  <Target className="w-5 h-5 text-indigo-600" />
                  <span className="text-xs font-bold text-slate-600">Focused</span>
                </div>
                <div className="flex items-center gap-3 p-3 bg-white rounded-xl border border-indigo-100">
                  <Lightbulb className="w-5 h-5 text-indigo-600" />
                  <span className="text-xs font-bold text-slate-600">Actionable</span>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

