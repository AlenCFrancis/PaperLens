import React, { useState, useRef, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Send, Sparkles, User, BookOpen, ChevronDown, Paperclip, FileText, RefreshCcw } from 'lucide-react';
import { Alert } from '../components/Alert';
import { Skeleton } from '../components/Skeleton';
import { Toast } from '../components/Toast';
import { useAuth } from '../contexts/AuthContext';
import { askPaper, fetchConversation, fetchLatestConversationByPaper, fetchPapers } from '../lib/api';
import type { Citation, ConversationMessage, Paper } from '../lib/api';

interface Message {
  id: string;
  sender: 'user' | 'assistant';
  content: string;
  citations?: Citation[];
}

const FALLBACK_ANSWER = 'The uploaded paper does not contain enough information to answer this.';
const SELECTED_PAPER_STORAGE_KEY = 'paperlens:selectedPaperId';

const renderMessageContent = (content: string) => (
  <div className="space-y-2">
    {content.split(/\n{2,}/).map((block, blockIndex) => (
      <div key={blockIndex} className="space-y-1">
        {block.split('\n').map((line, lineIndex) => {
          const trimmed = line.trim();
          if (!trimmed) return null;
          const isListLine = /^(\d+\.|-|\*)\s+/.test(trimmed);
          return (
            <p key={lineIndex} className={isListLine ? 'pl-3' : ''}>
              {trimmed}
            </p>
          );
        })}
      </div>
    ))}
  </div>
);

const toChatMessages = (messages: ConversationMessage[]): Message[] =>
  messages.map(message => ({
    id: message.id,
    sender: message.role === 'user' ? 'user' : 'assistant',
    content: message.content,
    citations: message.citations || undefined,
  }));

export const AskPaperRag: React.FC = () => {
  const [query, setQuery] = useState('');
  const [selectedPaper, setSelectedPaper] = useState('');
  const [expandedCite, setExpandedCite] = useState<string | null>(null);
  const [papers, setPapers] = useState<Paper[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [loadingPapers, setLoadingPapers] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [asking, setAsking] = useState(false);
  const [summarizing, setSummarizing] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<{ id: number; title: string; message?: string; tone?: 'success' | 'danger' | 'info' } | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const { session } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const conversationParam = searchParams.get('conversation');

  useEffect(() => {
    if (!session) return;

    setLoadingPapers(true);
    const loadAskContext = async () => {
      const allPapers = await fetchPapers(session);
      const indexedPapers = allPapers.filter(paper => paper.status === 'indexed');
      setPapers(indexedPapers);

      if (conversationParam) {
        const savedConversation = await fetchConversation(session, conversationParam);
        if (savedConversation.conversation) {
          setSelectedPaper(savedConversation.conversation.paper_id);
          window.localStorage.setItem(SELECTED_PAPER_STORAGE_KEY, savedConversation.conversation.paper_id);
          setConversationId(savedConversation.conversation.id);
          setMessages(toChatMessages(savedConversation.messages));
        }
        return;
      }

      const savedPaperId = window.localStorage.getItem(SELECTED_PAPER_STORAGE_KEY);
      const initialPaper = indexedPapers.find(paper => paper.id === savedPaperId) || indexedPapers[0];
      setSelectedPaper(initialPaper?.id || '');
    };

    loadAskContext()
      .catch(err => setError(err instanceof Error ? err.message : 'Could not load indexed papers.'))
      .finally(() => setLoadingPapers(false));
  }, [session, conversationParam]);

  useEffect(() => {
    if (!session || !selectedPaper || conversationParam) return;

    setLoadingMessages(true);
    setError('');
    fetchLatestConversationByPaper(session, selectedPaper)
      .then(result => {
        setConversationId(result.conversation?.id || null);
        setMessages(toChatMessages(result.messages));
      })
      .catch(err => {
        setConversationId(null);
        setMessages([]);
        setError(err instanceof Error ? err.message : 'Could not load this paper conversation.');
      })
      .finally(() => setLoadingMessages(false));
  }, [session, selectedPaper, conversationParam]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim() || !selectedPaper || !session || asking) return;

    const question = query;
    setMessages(prev => [...prev, { id: String(Date.now()), sender: 'user', content: question }]);
    setQuery('');
    setError('');
    setAsking(true);

    try {
      const result = await askPaper(session, selectedPaper, question, conversationId);
      setConversationId(result.conversation_id);
      const savedConversation = await fetchConversation(session, result.conversation_id);
      setMessages(toChatMessages(savedConversation.messages));
      setToast({
        id: Date.now(),
        title: 'Answer generated',
        message: result.citations.length > 0 ? 'Sources were attached from retrieved paper chunks.' : 'No relevant sources were found for that question.',
        tone: 'success',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not answer this question.';
      setError(message);
      setToast({ id: Date.now(), title: 'Ask Paper failed', message, tone: 'danger' });
      setMessages(prev => [...prev, { id: String(Date.now() + 1), sender: 'assistant', content: message }]);
    } finally {
      setAsking(false);
    }
  };

  const handleSummarize = async (regenerate = false) => {
    if (!selectedPaper || !session || summarizing) return;

    setError('');
    setSummarizing(true);
    setMessages(prev => [
      ...prev,
      {
        id: String(Date.now()),
        sender: 'user',
        content: regenerate ? 'Regenerate paper summary' : 'Summarize paper',
      },
    ]);

    try {
      const result = await askPaper(session, selectedPaper, regenerate ? 'Regenerate paper summary' : 'Summarize paper', conversationId);
      setConversationId(result.conversation_id);
      const savedConversation = await fetchConversation(session, result.conversation_id);
      setMessages(toChatMessages(savedConversation.messages));
      setToast({ id: Date.now(), title: regenerate ? 'Summary regenerated' : 'Summary loaded', tone: 'success' });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not summarize this paper.';
      setError(message);
      setToast({ id: Date.now(), title: 'Summary failed', message, tone: 'danger' });
      setMessages(prev => [...prev, { id: String(Date.now() + 1), sender: 'assistant', content: message }]);
    } finally {
      setSummarizing(false);
    }
  };

  const selectedPaperRecord = papers.find(paper => paper.id === selectedPaper);

  return (
    <div className="mx-auto flex h-[calc(100dvh-96px)] max-w-5xl flex-col px-0">
      <Toast toast={toast} onClose={() => setToast(null)} />
      <div className="mb-4 flex flex-col gap-3 border-b border-white/10 pb-4 md:flex-row md:items-center">
        <span className="text-[11px] font-semibold uppercase tracking-widest text-[#566E8A] whitespace-nowrap">
          Researching:
        </span>
        <div className="relative">
          <select
            value={selectedPaper}
            onChange={e => {
              setSelectedPaper(e.target.value);
              setSearchParams({});
              window.localStorage.setItem(SELECTED_PAPER_STORAGE_KEY, e.target.value);
              setConversationId(null);
              setError('');
            }}
            className="appearance-none text-[13px] font-semibold text-[#EAF4FF] rounded-xl pl-3 pr-8 py-2 cursor-pointer outline-none"
            style={{
              background: 'rgba(6,25,44,0.80)',
              border: '1px solid rgba(255,255,255,0.09)',
            }}
            disabled={loadingPapers || papers.length === 0}
          >
            {papers.map(p => (
              <option key={p.id} value={p.id}>
                {p.title || p.original_filename}
              </option>
            ))}
          </select>
          <ChevronDown
            size={13}
            strokeWidth={2}
            color="#566E8A"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
          />
        </div>
        <span className="text-[11px] font-semibold text-[#19D3F3] font-mono md:ml-auto">
          {loadingPapers ? 'Loading papers' : selectedPaper ? 'Indexed paper' : 'No indexed papers'}
        </span>
        {selectedPaper && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleSummarize(false)}
              disabled={summarizing}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-[12px] font-semibold transition-all hover:opacity-85 disabled:opacity-50"
              style={{ background: 'rgba(25,211,243,0.12)', color: '#19D3F3', border: '1px solid rgba(25,211,243,0.18)' }}
            >
              <FileText size={13} strokeWidth={2} />
              {summarizing ? 'Summarizing...' : 'Summarize Paper'}
            </button>
            <button
              type="button"
              onClick={() => handleSummarize(true)}
              disabled={summarizing}
              className="w-9 h-9 rounded-xl flex items-center justify-center transition-all hover:opacity-85 disabled:opacity-50"
              style={{ background: 'rgba(255,255,255,0.05)', color: '#94A7BD', border: '1px solid rgba(255,255,255,0.08)' }}
              title="Regenerate Summary"
            >
              <RefreshCcw size={13} strokeWidth={2} />
            </button>
          </div>
        )}
      </div>

      {error && (
        <Alert tone="danger" title="Ask Paper issue" className="mb-4">
          {error}
        </Alert>
      )}

      <div className="flex-1 overflow-y-auto space-y-6 pb-28 pr-1">
        {(loadingPapers || loadingMessages) && (
          <div className="space-y-4 py-8">
            <Skeleton className="mx-auto h-8 w-44" />
            <Skeleton className="mx-auto h-4 w-80 max-w-full" />
          </div>
        )}

        {!loadingPapers && papers.length === 0 && (
          <div className="text-center py-16">
            <BookOpen size={28} strokeWidth={1.5} color="#566E8A" className="mx-auto mb-3" />
            <p className="text-[15px] font-semibold text-[#EAF4FF]">No indexed papers yet</p>
            <p className="text-[13px] text-[#566E8A] mt-1">Upload and index a PDF before asking questions.</p>
          </div>
        )}

        {!loadingPapers && !loadingMessages && messages.length === 0 && selectedPaperRecord && (
          <div className="text-center py-16">
            <Sparkles size={28} strokeWidth={1.5} color="#19D3F3" className="mx-auto mb-3" />
            <p className="text-[15px] font-semibold text-[#EAF4FF]">Ask a question about your selected paper.</p>
            <p className="text-[13px] text-[#566E8A] mt-1">{selectedPaperRecord.title || selectedPaperRecord.original_filename}</p>
          </div>
        )}

        {messages.map(msg => {
          const showCitations = msg.content.trim() !== FALLBACK_ANSWER && Boolean(msg.citations?.length);

          return (
          <div key={msg.id} className={`flex gap-3 max-w-3xl ${msg.sender === 'user' ? 'ml-auto flex-row-reverse' : ''}`}>
            <div
              className="w-8 h-8 rounded-xl flex-shrink-0 flex items-center justify-center mt-0.5"
              style={{
                background: msg.sender === 'user' ? 'rgba(255,255,255,0.07)' : 'rgba(25,211,243,0.12)',
              }}
            >
              {msg.sender === 'user' ? (
                <User size={14} strokeWidth={1.75} color="#94A7BD" />
              ) : (
                <Sparkles size={14} strokeWidth={1.75} color="#19D3F3" />
              )}
            </div>

            <div className="flex flex-col gap-2">
              <span
                className={`text-[11px] font-semibold uppercase tracking-widest ${msg.sender === 'user' ? 'text-right text-[#566E8A]' : 'text-[#19D3F3]'}`}
              >
                {msg.sender === 'user' ? 'You' : 'PaperLens'}
              </span>
              <div
                className="px-5 py-4 rounded-[18px] text-[14px] leading-relaxed whitespace-pre-wrap"
                style={
                  msg.sender === 'user'
                    ? {
                        background: '#19D3F3',
                        color: '#020B18',
                        borderRadius: '18px 18px 4px 18px',
                        fontWeight: 500,
                      }
                    : {
                        background: '#06192C',
                        color: '#C8DCF0',
                        border: '1px solid rgba(255,255,255,0.08)',
                        borderRadius: '18px 18px 18px 4px',
                      }
                }
              >
                {renderMessageContent(msg.content)}

                {showCitations && msg.citations && (
                  <div className="mt-3 pt-3" style={{ borderTop: '1px solid rgba(255,255,255,0.08)' }}>
                    <button
                      onClick={() => setExpandedCite(expandedCite === msg.id ? null : msg.id)}
                      className="flex items-center gap-1.5 text-[11px] font-semibold text-[#19D3F3] uppercase tracking-wide hover:opacity-75 transition-opacity"
                    >
                      <BookOpen size={12} strokeWidth={2} />
                      {msg.citations.length} Sources from retrieved chunks
                      <ChevronDown
                        size={12}
                        strokeWidth={2}
                        className={`transition-transform duration-200 ${expandedCite === msg.id ? 'rotate-180' : ''}`}
                      />
                    </button>

                    {expandedCite === msg.id && (
                      <div className="mt-3 space-y-2 pl-3" style={{ borderLeft: '2px solid rgba(25,211,243,0.25)' }}>
                        {msg.citations.map((c, i) => (
                          <div
                            key={`${c.chunk_index}-${i}`}
                            className="text-[12px] space-y-0.5"
                            style={{ background: 'rgba(25,211,243,0.05)', padding: '8px 10px', borderRadius: 8 }}
                          >
                            <p className="font-semibold text-[#19D3F3] flex items-center justify-between gap-3">
                              <span>{c.source} - p.{c.page_start || c.page}</span>
                              <span className="font-mono text-[#566E8A]">score {c.score.toFixed(3)}</span>
                            </p>
                            <p className="italic text-[#94A7BD]">"{c.text}"</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
          );
        })}

        {(asking || summarizing) && (
          <div className="flex gap-3 max-w-3xl">
            <div className="w-8 h-8 rounded-xl flex-shrink-0 flex items-center justify-center mt-0.5" style={{ background: 'rgba(25,211,243,0.12)' }}>
              <Sparkles size={14} strokeWidth={1.75} color="#19D3F3" />
            </div>
            <div
              className="px-5 py-4 rounded-[18px] text-[14px] text-[#94A7BD]"
              style={{ background: '#06192C', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '18px 18px 18px 4px' }}
            >
              {summarizing ? 'Summarizing the paper...' : 'Searching the paper...'}
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <div className="fixed bottom-0 left-0 right-0 p-4 lg:left-[250px] lg:p-6" style={{ background: 'linear-gradient(to top, #020B18 70%, transparent)' }}>
        <form
          onSubmit={handleSend}
          className="relative max-w-4xl mx-auto flex items-center"
          style={{ background: '#06192C', border: '1px solid rgba(255,255,255,0.10)', borderRadius: 16, padding: '6px 8px 6px 12px' }}
        >
          <button type="button" className="mr-2 text-[#566E8A] hover:text-[#19D3F3] transition-colors" title="Attach File">
            <Paperclip size={18} strokeWidth={2} />
          </button>
          <input
            type="text"
            placeholder={selectedPaper ? 'Ask anything about your research...' : 'Select an indexed paper first'}
            value={query}
            onChange={e => setQuery(e.target.value)}
            className="flex-1 bg-transparent outline-none text-[14px] text-[#EAF4FF] placeholder:text-[#566E8A] py-2"
            disabled={!selectedPaper || asking || summarizing}
          />
          <button
            type="submit"
            disabled={!query.trim() || !selectedPaper || asking || summarizing}
            className="w-10 h-10 rounded-xl flex items-center justify-center ml-2 flex-shrink-0 transition-all active:scale-95"
            style={{ background: query.trim() && selectedPaper && !asking && !summarizing ? '#19D3F3' : 'rgba(25,211,243,0.12)' }}
          >
            <Send size={16} strokeWidth={2} color={query.trim() && selectedPaper && !asking && !summarizing ? '#020B18' : '#566E8A'} />
          </button>
        </form>
      </div>
    </div>
  );
};
