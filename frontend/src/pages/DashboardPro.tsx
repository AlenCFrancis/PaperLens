import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BarChart3, FileText, MessageSquare, Plus, Sparkles } from 'lucide-react';
import { Alert } from '../components/Alert';
import { Badge, statusTone } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { EmptyState } from '../components/EmptyState';
import { Skeleton, SkeletonRows } from '../components/Skeleton';
import { useAuth } from '../contexts/AuthContext';
import { fetchDashboard, formatFileSize } from '../lib/api';
import type { DashboardResponse } from '../lib/api';

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

const statCards = [
  { key: 'papers_uploaded', label: 'Papers Uploaded', icon: FileText, hint: 'PDFs in your library' },
  { key: 'questions_asked', label: 'Questions Asked', icon: MessageSquare, hint: 'Saved user questions' },
  { key: 'indexed_papers', label: 'Indexed Papers', icon: BarChart3, hint: 'Ready for Ask Paper' },
  { key: 'summaries_generated', label: 'Summaries Generated', icon: Sparkles, hint: 'Stored paper briefs' },
] as const;

export const DashboardPro: React.FC = () => {
  const { session } = useAuth();
  const navigate = useNavigate();
  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!session) return;
    setLoading(true);
    setError('');

    fetchDashboard(session)
      .then(setDashboard)
      .catch(err => setError(err instanceof Error ? err.message : 'Could not load dashboard data.'))
      .finally(() => setLoading(false));
  }, [session]);

  return (
    <div className="mx-auto max-w-[1380px] space-y-8">
      <section className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="mb-2 text-[12px] font-semibold uppercase tracking-widest text-[#566E8A]">
            Research Workspace
          </p>
          <h1 className="text-[34px] font-bold tracking-tight text-[#EAF4FF] md:text-[44px]">
            Dashboard
          </h1>
          <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-[#94A7BD]">
            Upload, index, ask, and summarize papers from one Ollama-powered workspace.
          </p>
        </div>
        <Button onClick={() => navigate('/upload')} className="w-full sm:w-auto">
          <Plus size={16} strokeWidth={2.2} />
          New Paper
        </Button>
      </section>

      {error && (
        <Alert tone="danger" title="Dashboard failed to load">
          {error}
        </Alert>
      )}

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map(({ key, label, icon: Icon, hint }) => (
          <Card key={key} className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-semibold uppercase tracking-widest text-[#566E8A]">{label}</span>
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#19D3F3]/15 bg-[#19D3F3]/10 text-[#19D3F3]">
                <Icon size={17} strokeWidth={1.8} />
              </div>
            </div>
            {loading ? (
              <Skeleton className="mt-6 h-9 w-20" />
            ) : (
              <p className="mt-5 text-[34px] font-bold leading-none text-[#EAF4FF]">
                {dashboard?.stats[key] ?? 0}
              </p>
            )}
            <p className="mt-3 text-[12px] font-medium text-[#94A7BD]">{hint}</p>
          </Card>
        ))}
      </section>

      <section className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <Card className="xl:col-span-7">
          <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
            <div>
              <h2 className="text-[17px] font-semibold text-[#EAF4FF]">Recent Papers</h2>
              <p className="mt-1 text-[12px] text-[#566E8A]">Newest uploads from your papers table</p>
            </div>
            <Button variant="ghost" onClick={() => navigate('/history')} className="px-3 text-[12px]">
              View history
            </Button>
          </div>

          <div className="p-4">
            {loading ? (
              <SkeletonRows rows={4} />
            ) : dashboard && dashboard.recent_papers.length > 0 ? (
              <div className="divide-y divide-white/10 overflow-hidden rounded-xl border border-white/10">
                {dashboard.recent_papers.map(paper => (
                  <button
                    key={paper.id}
                    type="button"
                    onClick={() => navigate(paper.status === 'indexed' ? '/ask' : '/history')}
                    className="flex w-full items-center gap-4 bg-[#06192C] px-4 py-4 text-left transition-colors hover:bg-[#0C2744]"
                  >
                    <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg border border-[#19D3F3]/15 bg-[#19D3F3]/10">
                      <FileText size={17} color="#19D3F3" strokeWidth={1.8} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-semibold text-[#EAF4FF]">
                        {paper.title || paper.original_filename}
                      </p>
                      <p className="mt-1 text-[11px] text-[#566E8A]">
                        {formatDate(paper.created_at)} · {formatFileSize(paper.file_size)} · {paper.id.slice(0, 8)}
                      </p>
                    </div>
                    <Badge tone={statusTone(paper.status)}>{paper.status}</Badge>
                  </button>
                ))}
              </div>
            ) : (
              <EmptyState
                title="No papers yet"
                description="Upload a PDF to begin processing and indexing your research."
                icon={<FileText size={24} strokeWidth={1.75} color="#19D3F3" />}
              />
            )}
          </div>
        </Card>

        <Card className="xl:col-span-5">
          <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
            <div>
              <h2 className="text-[17px] font-semibold text-[#EAF4FF]">Recent Questions</h2>
              <p className="mt-1 text-[12px] text-[#566E8A]">From conversations and messages</p>
            </div>
          </div>

          <div className="p-4">
            {loading ? (
              <SkeletonRows rows={4} />
            ) : dashboard && dashboard.recent_questions.length > 0 ? (
              <div className="space-y-3">
                {dashboard.recent_questions.map(question => (
                  <button
                    key={question.id}
                    type="button"
                    onClick={() => navigate(`/ask?conversation=${question.conversation_id}`)}
                    className="w-full rounded-xl border border-white/10 bg-[#06192C] p-4 text-left transition-colors hover:bg-[#0C2744]"
                  >
                    <p className="line-clamp-2 text-[13px] leading-relaxed text-[#C8DCF0]">{question.text}</p>
                    <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-[#566E8A]">
                      <span>{formatDate(question.timestamp)}</span>
                      <span className="opacity-40">·</span>
                      <span className="truncate font-semibold text-[#19D3F3]">{question.source}</span>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <EmptyState
                title="No questions yet"
                description="Ask an indexed paper a question and it will appear here."
                icon={<MessageSquare size={24} strokeWidth={1.75} color="#19D3F3" />}
              />
            )}
          </div>
        </Card>
      </section>
    </div>
  );
};
