import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, MessageCircle, Search } from 'lucide-react';
import { Alert } from '../components/Alert';
import { Badge, statusTone } from '../components/Badge';
import { Card } from '../components/Card';
import { EmptyState } from '../components/EmptyState';
import { SkeletonRows } from '../components/Skeleton';
import { useAuth } from '../contexts/AuthContext';
import { fetchHistory, formatFileSize } from '../lib/api';
import type { HistoryQuestion, Paper } from '../lib/api';

const formatDateTime = (value: string) =>
  new Date(value).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

export const HistoryPro: React.FC = () => {
  const navigate = useNavigate();
  const { session } = useAuth();
  const [search, setSearch] = useState('');
  const [papers, setPapers] = useState<Paper[]>([]);
  const [questions, setQuestions] = useState<HistoryQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!session) return;

    setLoading(true);
    setError('');
    fetchHistory(session)
      .then(history => {
        setPapers(history.papers);
        setQuestions(history.questions);
      })
      .catch(err => setError(err instanceof Error ? err.message : 'Could not load history.'))
      .finally(() => setLoading(false));
  }, [session]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return { papers, questions };

    return {
      papers: papers.filter(paper => (paper.title || paper.original_filename).toLowerCase().includes(q) || paper.status.toLowerCase().includes(q)),
      questions: questions.filter(question => question.text.toLowerCase().includes(q) || question.source.toLowerCase().includes(q)),
    };
  }, [papers, questions, search]);

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <section className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="mb-2 text-[12px] font-semibold uppercase tracking-widest text-[#566E8A]">Saved Activity</p>
          <h1 className="text-[32px] font-bold tracking-tight text-[#EAF4FF]">Research History</h1>
          <p className="mt-2 text-[14px] text-[#94A7BD]">Recent papers and saved Ask Paper conversations.</p>
        </div>
        <div className="relative w-full md:w-72">
          <Search size={15} strokeWidth={1.8} color="#566E8A" className="absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search history..."
            value={search}
            onChange={event => setSearch(event.target.value)}
            className="w-full rounded-xl border border-white/10 bg-[#06192C] py-2.5 pl-10 pr-4 text-[13px] text-[#EAF4FF] outline-none transition focus:border-[#19D3F3]/50 focus:ring-4 focus:ring-[#19D3F3]/10"
          />
        </div>
      </section>

      {error && (
        <Alert tone="danger" title="History failed to load">
          {error}
        </Alert>
      )}

      <section className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <Card className="xl:col-span-7">
          <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
            <div className="flex items-center gap-2">
              <FileText size={16} color="#19D3F3" strokeWidth={1.8} />
              <h2 className="text-[17px] font-semibold text-[#EAF4FF]">Recent Papers</h2>
            </div>
            <span className="font-mono text-[12px] font-semibold text-[#566E8A]">{filtered.papers.length} files</span>
          </div>

          <div className="p-4">
            {loading ? (
              <SkeletonRows rows={5} />
            ) : filtered.papers.length > 0 ? (
              <div className="divide-y divide-white/10 overflow-hidden rounded-xl border border-white/10">
                {filtered.papers.map(paper => (
                  <button
                    key={paper.id}
                    type="button"
                    onClick={() => navigate(paper.status === 'indexed' ? '/ask' : '/upload')}
                    className="flex w-full items-center gap-4 bg-[#06192C] px-4 py-4 text-left transition-colors hover:bg-[#0C2744]"
                  >
                    <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg border border-[#19D3F3]/15 bg-[#19D3F3]/10">
                      <FileText size={17} color="#19D3F3" strokeWidth={1.8} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-semibold text-[#EAF4FF]">{paper.title || paper.original_filename}</p>
                      <p className="mt-1 text-[11px] text-[#566E8A]">
                        {formatDateTime(paper.created_at)} · {formatFileSize(paper.file_size)}
                      </p>
                    </div>
                    <Badge tone={statusTone(paper.status)}>{paper.status}</Badge>
                  </button>
                ))}
              </div>
            ) : (
              <EmptyState title="No papers found" description="Upload a PDF and it will appear in your history." />
            )}
          </div>
        </Card>

        <Card className="xl:col-span-5">
          <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
            <div className="flex items-center gap-2">
              <MessageCircle size={16} color="#19D3F3" strokeWidth={1.8} />
              <h2 className="text-[17px] font-semibold text-[#EAF4FF]">Past Questions</h2>
            </div>
            <span className="font-mono text-[12px] font-semibold text-[#566E8A]">{filtered.questions.length}</span>
          </div>

          <div className="p-4">
            {loading ? (
              <SkeletonRows rows={5} />
            ) : filtered.questions.length > 0 ? (
              <div className="space-y-3">
                {filtered.questions.map(question => (
                  <button
                    key={question.id}
                    type="button"
                    onClick={() => navigate(`/ask?conversation=${question.conversation_id}`)}
                    className="w-full rounded-xl border border-white/10 bg-[#06192C] p-4 text-left transition-colors hover:bg-[#0C2744]"
                  >
                    <p className="text-[13px] leading-relaxed text-[#C8DCF0]">{question.text}</p>
                    <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-[#566E8A]">
                      <span>{formatDateTime(question.timestamp)}</span>
                      <span className="opacity-40">·</span>
                      <span className="truncate font-semibold text-[#19D3F3]">{question.source}</span>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <EmptyState title="No questions found" description="Ask an indexed paper something and the conversation will be saved here." />
            )}
          </div>
        </Card>
      </section>
    </div>
  );
};
