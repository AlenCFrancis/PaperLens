import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { UploadCloud, FileText, ShieldCheck, Cloud, Database, CheckCircle, MessageSquare } from 'lucide-react';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { Toast } from '../components/Toast';
import { useAuth } from '../contexts/AuthContext';
import { formatFileSize, uploadPaper } from '../lib/api';
type Stage = 'idle' | 'validating' | 'uploading' | 'saving' | 'completed';

const stages: { key: Stage; label: string; sub: string; icon: React.ReactNode }[] = [
  { key: 'validating', label: 'Validating', sub: 'PDF type and size check', icon: <ShieldCheck size={15} strokeWidth={1.75} /> },
  { key: 'uploading',  label: 'Uploading',  sub: 'Supabase Storage transfer', icon: <Cloud size={15} strokeWidth={1.75} /> },
  { key: 'saving',     label: 'Saving',     sub: 'Paper record creation', icon: <Database size={15} strokeWidth={1.75} /> },
];
const stageOrder: Stage[] = ['idle', 'validating', 'uploading', 'saving', 'completed'];
const MAX_PDF_SIZE_MB = 25;
const MAX_PDF_SIZE_BYTES = MAX_PDF_SIZE_MB * 1024 * 1024;

export const UploadPaper: React.FC = () => {
  const [dragActive, setDragActive] = useState(false);
  const [file, setFile]             = useState<File | null>(null);
  const [status, setStatus]         = useState<Stage>('idle');
  const [error, setError]           = useState('');
  const [toast, setToast] = useState<{ id: number; title: string; message?: string; tone?: 'success' | 'danger' | 'info' } | null>(null);
  const navigate = useNavigate();
  const { session } = useAuth();

  const processFile = async (f: File) => {
    setError('');
    setFile(f);
    setStatus('validating');

    if (f.type !== 'application/pdf' || !f.name.toLowerCase().endsWith('.pdf')) {
      setStatus('idle');
      setError('Only PDF files are accepted.');
      setToast({ id: Date.now(), title: 'Upload rejected', message: 'Only PDF files are accepted.', tone: 'danger' });
      return;
    }

    if (f.size > MAX_PDF_SIZE_BYTES) {
      setStatus('idle');
      setError(`PDF must be ${MAX_PDF_SIZE_MB} MB or smaller.`);
      setToast({ id: Date.now(), title: 'File is too large', message: `PDF must be ${MAX_PDF_SIZE_MB} MB or smaller.`, tone: 'danger' });
      return;
    }

    if (!session) {
      setStatus('idle');
      setError('Please sign in again before uploading.');
      setToast({ id: Date.now(), title: 'Sign in required', message: 'Please sign in again before uploading.', tone: 'danger' });
      return;
    }

    try {
      setStatus('uploading');
      await uploadPaper(session, f);
      setStatus('saving');
      window.setTimeout(() => setStatus('completed'), 250);
      setToast({ id: Date.now(), title: 'Paper uploaded', message: 'Processing and indexing completed.', tone: 'success' });
    } catch (err) {
      setStatus('idle');
      const message = err instanceof Error ? err.message : 'Upload failed. Please try again.';
      setError(message);
      setToast({ id: Date.now(), title: 'Upload failed', message, tone: 'danger' });
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault(); e.stopPropagation();
    setDragActive(e.type === 'dragenter' || e.type === 'dragover');
  };
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault(); e.stopPropagation(); setDragActive(false);
    if (e.dataTransfer.files[0]) processFile(e.dataTransfer.files[0]);
  };
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) processFile(e.target.files[0]);
  };

  const stageIdx = stageOrder.indexOf(status);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <Toast toast={toast} onClose={() => setToast(null)} />
      <div className="mb-8">
        <h2 className="text-[32px] font-bold text-[#EAF4FF] tracking-tight">Upload Research Paper</h2>
        <p className="text-[15px] text-[#94A7BD] mt-2">Drop your documents to add them to PaperLens.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        <div
          onDragEnter={handleDrag} onDragOver={handleDrag}
          onDragLeave={handleDrag} onDrop={handleDrop}
          className="md:col-span-8 relative flex flex-col items-center justify-center text-center p-14 rounded-[20px] transition-all duration-200 cursor-pointer"
          style={{
            background:  dragActive ? 'rgba(25,211,243,0.06)' : 'rgba(6,25,44,0.60)',
            border:      `2px dashed ${dragActive ? 'rgba(25,211,243,0.55)' : 'rgba(255,255,255,0.12)'}`,
            transform:   dragActive ? 'scale(1.01)' : 'scale(1)',
          }}
        >
          <input
            type="file" accept="application/pdf,.pdf"
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            onChange={handleChange}
            disabled={status !== 'idle' && status !== 'completed'}
          />

          {file ? (
            <div className="space-y-4">
              <div className="w-16 h-16 rounded-2xl mx-auto flex items-center justify-center"
                   style={{ background: 'rgba(25,211,243,0.10)' }}>
                <FileText size={28} strokeWidth={1.5} color="#19D3F3" />
              </div>
              <p className="text-[16px] font-semibold text-[#EAF4FF]">{file.name}</p>
              <p className="text-[13px] text-[#566E8A]">{formatFileSize(file.size)}</p>
              {error && <Alert tone="danger">{error}</Alert>}
              {status === 'completed' && (
                <Button onClick={() => navigate('/ask')}>
                  <MessageSquare size={15} strokeWidth={2} />
                  Start Asking Questions
                </Button>
              )}
            </div>
          ) : (
            <>
              <div className="w-16 h-16 rounded-2xl mx-auto flex items-center justify-center mb-5 transition-transform duration-200 hover:scale-110"
                   style={{ background: 'rgba(25,211,243,0.10)' }}>
                <UploadCloud size={28} strokeWidth={1.5} color="#19D3F3" />
              </div>
              <h3 className="text-[18px] font-semibold text-[#EAF4FF] mb-2">Drag & drop research papers</h3>
              <p className="text-[14px] text-[#566E8A] mb-6">Supports PDF files up to {MAX_PDF_SIZE_MB} MB</p>
              {error && <Alert tone="danger" className="mb-4 max-w-sm">{error}</Alert>}
              <Button>Select Files</Button>
            </>
          )}
        </div>
        <div
          className="md:col-span-4 rounded-[20px] p-6 flex flex-col"
          style={{ background: '#06192C', border: '1px solid rgba(255,255,255,0.08)', boxShadow: '0 4px 24px rgba(0,0,0,0.35)' }}
        >
          <h4 className="text-[15px] font-semibold text-[#EAF4FF] mb-6">Upload Pipeline</h4>

          <div className="space-y-5 flex-1">
            {stages.map(s => {
              const sIdx       = stageOrder.indexOf(s.key);
              const isDone     = stageIdx > sIdx;
              const isActive   = status === s.key;
              const isPending  = stageIdx < sIdx;

              return (
                <div key={s.key} className={`flex items-center gap-3.5 transition-opacity duration-300 ${isPending ? 'opacity-35' : ''}`}>
                  <div className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0"
                       style={{
                         background: isDone  ? 'rgba(34,211,163,0.12)' :
                                     isActive ? 'rgba(25,211,243,0.12)' :
                                                'rgba(255,255,255,0.05)',
                       }}>
                    {isDone ? (
                      <CheckCircle size={15} strokeWidth={2} color="#22D3A3" />
                    ) : isActive ? (
                      <div className="w-4 h-4 border-2 border-t-transparent rounded-full animate-spin"
                           style={{ borderColor: 'rgba(25,211,243,0.30)', borderTopColor: '#19D3F3' }} />
                    ) : (
                      <span style={{ color: '#566E8A' }}>{s.icon}</span>
                    )}
                  </div>
                  <div>
                    <p className={`text-[13px] font-semibold ${isActive ? 'text-[#19D3F3]' : isDone ? 'text-[#22D3A3]' : 'text-[#EAF4FF]'}`}>
                      {s.label}
                    </p>
                    <p className="text-[11px] text-[#566E8A]">{s.sub}</p>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-6 pt-4 flex items-center justify-between" style={{ borderTop: '1px solid rgba(255,255,255,0.07)' }}>
            <span className="text-[11px] font-semibold uppercase tracking-widest text-[#566E8A]">Status</span>
            <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg uppercase tracking-wide"
                  style={{
                    background: status === 'completed' ? 'rgba(34,211,163,0.12)' :
                                status !== 'idle'      ? 'rgba(25,211,243,0.10)' :
                                                         'rgba(255,255,255,0.06)',
                    color: status === 'completed' ? '#22D3A3' :
                           status !== 'idle'      ? '#19D3F3' : '#566E8A',
                  }}>
              {status}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
