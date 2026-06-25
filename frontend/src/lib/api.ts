import type { Session } from '@supabase/supabase-js';

const API_BASE_URL = import.meta.env.VITE_BACKEND_URL || import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

export interface Paper {
  id: string;
  title: string | null;
  original_filename: string;
  storage_path: string;
  status: string;
  file_size: number | null;
  page_count: number | null;
  created_at: string;
}

export interface Citation {
  source: string;
  text: string;
  page: number;
  page_start: number;
  page_end: number;
  chunk_index: number;
  score: number;
}

export interface AskPaperResponse {
  answer: string;
  conversation_id: string;
  citations: Citation[];
}

export interface HistoryQuestion {
  id: string;
  conversation_id: string;
  paper_id: string;
  text: string;
  timestamp: string;
  source: string;
}

export interface HistoryResponse {
  papers: Paper[];
  questions: HistoryQuestion[];
}

export interface DashboardStats {
  papers_uploaded: number;
  questions_asked: number;
  indexed_papers: number;
  summaries_generated: number;
}

export interface DashboardResponse {
  stats: DashboardStats;
  recent_papers: Paper[];
  recent_questions: HistoryQuestion[];
}

export interface ConversationRecord {
  id: string;
  user_id: string;
  paper_id: string;
  title: string | null;
  created_at: string;
  updated_at: string;
}

export interface ConversationMessage {
  id: string;
  conversation_id: string;
  role: 'user' | 'assistant';
  content: string;
  citations: Citation[] | null;
  created_at: string;
}

export interface ConversationResponse {
  conversation: ConversationRecord | null;
  messages: ConversationMessage[];
}

export interface PaperSummary {
  id: string;
  user_id: string;
  paper_id: string;
  summary: string;
  created_at: string;
  updated_at?: string;
  from_cache?: boolean;
}

export interface SystemCheck {
  ok: boolean;
  message: string;
  details?: Record<string, unknown>;
}

export interface SystemStatus {
  ok: boolean;
  checks: {
    ollama: SystemCheck;
    pinecone: SystemCheck;
  };
}

export interface AppSettings {
  ollama_base_url: string;
  chunk_size_words: number;
  chunk_overlap_words: number;
  ollama_chat_model: string;
  ollama_embed_model: string;
  storage_usage: {
    used_bytes: number;
    display_limit_bytes: number;
  };
}

export interface UserProfile {
  id: string;
  email: string;
  name: string;
}

const getAuthHeaders = (session: Session) => ({
  Authorization: `Bearer ${session.access_token}`,
});

const getErrorMessage = async (response: Response) => {
  try {
    const body = await response.json();
    return body.detail || body.message || 'Request failed.';
  } catch {
    return 'Request failed.';
  }
};

export const fetchPapers = async (session: Session): Promise<Paper[]> => {
  const response = await fetch(`${API_BASE_URL}/papers/`, {
    headers: getAuthHeaders(session),
  });

  if (!response.ok) {
    throw new Error(await getErrorMessage(response));
  }

  const data = await response.json();
  return data.papers || [];
};

export const fetchProfile = async (session: Session): Promise<UserProfile> => {
  const response = await fetch(`${API_BASE_URL}/profile/me`, {
    headers: getAuthHeaders(session),
  });

  if (!response.ok) {
    throw new Error(await getErrorMessage(response));
  }

  return response.json();
};

export const deleteAccount = async (session: Session): Promise<void> => {
  const response = await fetch(`${API_BASE_URL}/profile/account`, {
    method: 'DELETE',
    headers: getAuthHeaders(session),
  });

  if (!response.ok) {
    throw new Error(await getErrorMessage(response));
  }
};

export const fetchDashboard = async (session: Session): Promise<DashboardResponse> => {
  const response = await fetch(`${API_BASE_URL}/dashboard/`, {
    headers: getAuthHeaders(session),
  });

  if (!response.ok) {
    throw new Error(await getErrorMessage(response));
  }

  return response.json();
};

export const fetchSystemStatus = async (session: Session): Promise<SystemStatus> => {
  const response = await fetch(`${API_BASE_URL}/system/validate`, {
    headers: getAuthHeaders(session),
  });

  if (!response.ok) {
    throw new Error(await getErrorMessage(response));
  }

  return response.json();
};

export const fetchAppSettings = async (session: Session): Promise<AppSettings> => {
  const response = await fetch(`${API_BASE_URL}/settings/`, {
    headers: getAuthHeaders(session),
  });

  if (!response.ok) {
    throw new Error(await getErrorMessage(response));
  }

  return response.json();
};

export const updateAppSettings = async (
  session: Session,
  settings: Pick<AppSettings, 'ollama_base_url' | 'chunk_size_words' | 'chunk_overlap_words'>,
): Promise<AppSettings> => {
  const response = await fetch(`${API_BASE_URL}/settings/`, {
    method: 'PUT',
    headers: {
      ...getAuthHeaders(session),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(settings),
  });

  if (!response.ok) {
    throw new Error(await getErrorMessage(response));
  }

  return response.json();
};

export const uploadPaper = async (session: Session, file: File): Promise<Paper> => {
  const formData = new FormData();
  formData.append('file', file);

  const response = await fetch(`${API_BASE_URL}/papers/upload`, {
    method: 'POST',
    headers: getAuthHeaders(session),
    body: formData,
  });

  if (!response.ok) {
    throw new Error(await getErrorMessage(response));
  }

  const data = await response.json();
  return data.paper;
};

export const askPaper = async (
  session: Session,
  paperId: string,
  question: string,
  conversationId?: string | null,
): Promise<AskPaperResponse> => {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 180000);

  try {
    const response = await fetch(`${API_BASE_URL}/rag/query`, {
      method: 'POST',
      headers: {
        ...getAuthHeaders(session),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        paper_id: paperId,
        question,
        conversation_id: conversationId,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(await getErrorMessage(response));
    }

    return response.json();
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('Ask Paper timed out. Local Ollama may still be generating. Check that Ollama is running and Pinecone is reachable, then try again.');
    }
    throw err;
  } finally {
    window.clearTimeout(timeout);
  }
};

export const fetchHistory = async (session: Session): Promise<HistoryResponse> => {
  const response = await fetch(`${API_BASE_URL}/history/`, {
    headers: getAuthHeaders(session),
  });

  if (!response.ok) {
    throw new Error(await getErrorMessage(response));
  }

  return response.json();
};

export const fetchConversation = async (
  session: Session,
  conversationId: string,
): Promise<ConversationResponse> => {
  const response = await fetch(`${API_BASE_URL}/history/conversations/${conversationId}`, {
    headers: getAuthHeaders(session),
  });

  if (!response.ok) {
    throw new Error(await getErrorMessage(response));
  }

  return response.json();
};

export const fetchLatestConversationByPaper = async (
  session: Session,
  paperId: string,
): Promise<ConversationResponse> => {
  const response = await fetch(`${API_BASE_URL}/history/papers/${paperId}/conversation`, {
    headers: getAuthHeaders(session),
  });

  if (!response.ok) {
    throw new Error(await getErrorMessage(response));
  }

  return response.json();
};

export const generateSummary = async (
  session: Session,
  paperId: string,
  regenerate = false,
): Promise<PaperSummary> => {
  const response = await fetch(`${API_BASE_URL}/summaries/${paperId}`, {
    method: 'POST',
    headers: {
      ...getAuthHeaders(session),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ regenerate }),
  });

  if (!response.ok) {
    throw new Error(await getErrorMessage(response));
  }

  const data = await response.json();
  return data.summary;
};

export const formatFileSize = (bytes: number | null | undefined) => {
  if (!bytes) return '0 KB';
  const units = ['B', 'KB', 'MB', 'GB'];
  let value = bytes;
  let unit = 0;

  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }

  return `${value.toFixed(unit === 0 ? 0 : 1)} ${units[unit]}`;
};
