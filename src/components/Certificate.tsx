import React from 'react';
import { Certificate as CertificateType } from '../types';
import { Award, Download, Calendar, ShieldCheck } from 'lucide-react';

export const Certificate: React.FC<{ certificate: CertificateType, userName: string }> = ({ certificate, userName }) => {
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="max-w-3xl mx-auto">
      <div className="bg-white p-12 rounded-3xl shadow-2xl border-[12px] border-slate-50 relative overflow-hidden print:shadow-none print:border-none">
        {/* Decorative elements */}
        <div className="absolute top-0 left-0 w-32 h-32 bg-indigo-50 rounded-br-full opacity-50" />
        <div className="absolute bottom-0 right-0 w-32 h-32 bg-indigo-50 rounded-tl-full opacity-50" />
        
        <div className="relative z-10 text-center space-y-8">
          <div className="flex justify-center">
            <div className="w-20 h-20 bg-indigo-600 rounded-full flex items-center justify-center shadow-lg shadow-indigo-200">
              <Award className="w-10 h-10 text-white" />
            </div>
          </div>

          <div className="space-y-2">
            <h1 className="text-sm font-bold uppercase tracking-[0.3em] text-indigo-600">Certificate of Completion</h1>
            <p className="text-slate-400 italic">This is to certify that</p>
          </div>

          <h2 className="text-4xl font-serif font-bold text-slate-900 border-b-2 border-slate-100 pb-4 inline-block px-12">
            {userName}
          </h2>

          <div className="space-y-4">
            <p className="text-slate-500 max-w-md mx-auto">
              has successfully completed the professional engineering course
            </p>
            <h3 className="text-2xl font-bold text-indigo-900">{certificate.courseTitle}</h3>
          </div>

          <div className="pt-8 grid grid-cols-2 gap-12 border-t border-slate-100">
            <div className="text-left space-y-1">
              <div className="flex items-center gap-2 text-slate-400 text-xs font-bold uppercase tracking-wider">
                <Calendar className="w-3 h-3" />
                Date Issued
              </div>
              <p className="font-bold text-slate-700">{new Date(certificate.completionDate).toLocaleDateString()}</p>
            </div>
            <div className="text-right space-y-1">
              <div className="flex items-center gap-2 justify-end text-slate-400 text-xs font-bold uppercase tracking-wider">
                <ShieldCheck className="w-3 h-3" />
                Certificate ID
              </div>
              <p className="font-mono text-xs font-bold text-slate-700">{certificate.certificateId}</p>
            </div>
          </div>

          <div className="pt-8 flex justify-center gap-4 print:hidden">
            <button
              onClick={handlePrint}
              className="flex items-center gap-2 px-6 py-3 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-colors shadow-lg shadow-indigo-100"
            >
              <Download className="w-4 h-4" />
              Download PDF
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
