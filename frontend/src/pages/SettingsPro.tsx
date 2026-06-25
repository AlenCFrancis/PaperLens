import React, { useEffect, useMemo, useState } from 'react';
import { Cpu, Database, KeyRound, RefreshCw, Save, ShieldCheck } from 'lucide-react';
import { Alert } from '../components/Alert';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { SkeletonRows } from '../components/Skeleton';
import { useAuth } from '../contexts/AuthContext';
import { fetchAppSettings, fetchSystemStatus, formatFileSize, updateAppSettings } from '../lib/api';
import type { AppSettings, SystemStatus } from '../lib/api';
import { supabase } from '../lib/supabase';

export const SettingsPro: React.FC = () => {
  const { session } = useAuth();
  const [status, setStatus] = useState<SystemStatus | null>(null);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [ollamaBaseUrl, setOllamaBaseUrl] = useState('http://localhost:11434');
  const [chunkSize, setChunkSize] = useState(800);
  const [chunkOverlap, setChunkOverlap] = useState(120);
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordMessage, setPasswordMessage] = useState('');

  const storagePercent = useMemo(() => {
    if (!settings?.storage_usage.display_limit_bytes) return 0;
    return Math.min(100, Math.round((settings.storage_usage.used_bytes / settings.storage_usage.display_limit_bytes) * 100));
  }, [settings]);

  const loadSettings = () => {
    if (!session) return;
    setLoading(true);
    setError('');
    setMessage('');
    Promise.all([fetchAppSettings(session), fetchSystemStatus(session)])
      .then(([appSettings, systemStatus]) => {
        setSettings(appSettings);
        setStatus(systemStatus);
        setOllamaBaseUrl(appSettings.ollama_base_url);
        setChunkSize(appSettings.chunk_size_words);
        setChunkOverlap(appSettings.chunk_overlap_words);
      })
      .catch(err => setError(err instanceof Error ? err.message : 'Could not load settings.'))
      .finally(() => setLoading(false));
  };

  useEffect(loadSettings, [session]);

  const saveRuntimeSettings = async () => {
    if (!session) return;
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const updated = await updateAppSettings(session, {
        ollama_base_url: ollamaBaseUrl,
        chunk_size_words: chunkSize,
        chunk_overlap_words: chunkOverlap,
      });
      setSettings(updated);
      setMessage('Settings saved. New chunk values apply to future PDF uploads.');
      const systemStatus = await fetchSystemStatus(session);
      setStatus(systemStatus);
    } catch (err: any) {
      setError(err.message || 'Could not save settings.');
    } finally {
      setSaving(false);
    }
  };

  const updatePassword = async () => {
    setPasswordError('');
    setPasswordMessage('');
    if (newPassword.length < 6) {
      setPasswordError('Password must be at least 6 characters.');
      return;
    }
    setPasswordSaving(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      setNewPassword('');
      setPasswordMessage('Password updated successfully.');
    } catch (err: any) {
      setPasswordError(err.message || 'Could not update password.');
    } finally {
      setPasswordSaving(false);
    }
  };

  const onChunkSizeChange = (value: number) => {
    setChunkSize(value);
    setChunkOverlap(current => Math.min(current, value - 1));
  };

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <section className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="mb-2 text-[12px] font-semibold uppercase tracking-widest text-[#566E8A]">Local Runtime</p>
          <h1 className="text-[32px] font-bold tracking-tight text-[#EAF4FF]">Settings</h1>
          <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-[#94A7BD]">
            Configure local Ollama access, future PDF chunking, storage visibility, and account security.
          </p>
        </div>
        <Button variant="secondary" onClick={loadSettings} disabled={loading}>
          <RefreshCw size={15} strokeWidth={2} />
          Recheck
        </Button>
      </section>

      {error && <Alert tone="danger">{error}</Alert>}
      {message && <Alert tone="success">{message}</Alert>}

      <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className="p-5">
          <div className="mb-5 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#19D3F3]/20 bg-[#19D3F3]/10">
              <Cpu size={18} color="#19D3F3" strokeWidth={1.8} />
            </div>
            <div>
              <h2 className="text-[17px] font-semibold text-[#EAF4FF]">Ollama Connection</h2>
              <p className="text-[12px] text-[#566E8A]">Point PaperLens at local, Docker, or LAN Ollama.</p>
            </div>
          </div>

          {loading ? (
            <SkeletonRows rows={3} />
          ) : (
            <div className="space-y-4">
              <div>
                <label className="mb-2 block text-[11px] font-semibold uppercase tracking-widest text-[#566E8A]">
                  Ollama Base URL
                </label>
                <input
                  value={ollamaBaseUrl}
                  onChange={(e) => setOllamaBaseUrl(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#020B18]/60 px-4 py-3 font-mono text-[13px] text-[#EAF4FF] outline-none focus:border-[#19D3F3]/60"
                  placeholder="http://localhost:11434"
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-white/10 bg-[#020B18]/50 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-[#566E8A]">Chat Model</p>
                  <p className="mt-2 font-mono text-[12px] text-[#C8DCF0]">{settings?.ollama_chat_model}</p>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#020B18]/50 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-[#566E8A]">Embedding Model</p>
                  <p className="mt-2 font-mono text-[12px] text-[#C8DCF0]">{settings?.ollama_embed_model}</p>
                </div>
              </div>
              <Button onClick={saveRuntimeSettings} disabled={saving}>
                <Save size={15} strokeWidth={2} />
                {saving ? 'Saving...' : 'Save Runtime Settings'}
              </Button>
            </div>
          )}
        </Card>

        <Card className="p-5">
          <div className="mb-5 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#22D3A3]/20 bg-[#22D3A3]/10">
              <Database size={18} color="#22D3A3" strokeWidth={1.8} />
            </div>
            <div>
              <h2 className="text-[17px] font-semibold text-[#EAF4FF]">PDF Storage Usage</h2>
              <p className="text-[12px] text-[#566E8A]">Total size of your uploaded PDFs.</p>
            </div>
          </div>

          {loading ? (
            <SkeletonRows rows={3} />
          ) : (
            <div className="space-y-4">
              <div className="flex items-end justify-between">
                <div>
                  <p className="text-[26px] font-bold text-[#EAF4FF]">
                    {formatFileSize(settings?.storage_usage.used_bytes || 0)}
                  </p>
                  <p className="text-[12px] text-[#566E8A]">
                    shown against {formatFileSize(settings?.storage_usage.display_limit_bytes || 0)} reference
                  </p>
                </div>
                <Badge tone={storagePercent > 85 ? 'warning' : 'info'}>{storagePercent}%</Badge>
              </div>
              <div className="h-3 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-[#19D3F3]"
                  style={{ width: `${storagePercent}%` }}
                />
              </div>
            </div>
          )}
        </Card>
      </section>

      <Card className="p-5">
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#F59E0B]/20 bg-[#F59E0B]/10">
            <ShieldCheck size={18} color="#F59E0B" strokeWidth={1.8} />
          </div>
          <div>
            <h2 className="text-[17px] font-semibold text-[#EAF4FF]">Chunk Size & Overlap</h2>
            <p className="text-[12px] text-[#566E8A]">Applies to future PDF processing. Already indexed papers stay unchanged.</p>
          </div>
        </div>

        {loading ? (
          <SkeletonRows rows={4} />
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div>
              <div className="mb-2 flex items-center justify-between">
                <label className="text-[12px] font-semibold text-[#C8DCF0]">Chunk Size</label>
                <span className="font-mono text-[12px] text-[#19D3F3]">{chunkSize}</span>
              </div>
              <input
                type="range"
                min="200"
                max="1000"
                step="50"
                value={chunkSize}
                onChange={(e) => onChunkSizeChange(Number(e.target.value))}
                className="w-full accent-[#19D3F3]"
              />
              <p className="mt-2 text-[12px] text-[#566E8A]">Smaller chunks retrieve narrowly. Larger chunks preserve more context.</p>
            </div>
            <div>
              <div className="mb-2 flex items-center justify-between">
                <label className="text-[12px] font-semibold text-[#C8DCF0]">Chunk Overlap</label>
                <span className="font-mono text-[12px] text-[#19D3F3]">{chunkOverlap}</span>
              </div>
              <input
                type="range"
                min="0"
                max={Math.min(400, chunkSize - 1)}
                step="10"
                value={chunkOverlap}
                onChange={(e) => setChunkOverlap(Number(e.target.value))}
                className="w-full accent-[#19D3F3]"
              />
              <p className="mt-2 text-[12px] text-[#566E8A]">Overlap keeps meaning from being split across chunk boundaries.</p>
            </div>
          </div>
        )}
      </Card>

      <section>
        <Card className="p-5">
          <div className="mb-5 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#22D3A3]/20 bg-[#22D3A3]/10">
              <KeyRound size={18} color="#22D3A3" strokeWidth={1.8} />
            </div>
            <div>
              <h2 className="text-[17px] font-semibold text-[#EAF4FF]">Change Password</h2>
              <p className="text-[12px] text-[#566E8A]">Use at least 6 characters.</p>
            </div>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              type="password"
              value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value);
                setPasswordError('');
                setPasswordMessage('');
              }}
              className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#020B18]/60 px-4 py-3 text-[13px] text-[#EAF4FF] outline-none focus:border-[#19D3F3]/60"
              placeholder="New password"
            />
            <Button variant="secondary" onClick={updatePassword} disabled={passwordSaving}>
              {passwordSaving ? 'Updating...' : 'Change Password'}
            </Button>
          </div>
          {passwordError && (
            <div className="mt-3 rounded-xl border border-[#F87171]/25 bg-[#F87171]/10 px-4 py-3 text-[13px] text-[#F8B4B4]">
              {passwordError}
            </div>
          )}
          {passwordMessage && (
            <div className="mt-3 rounded-xl border border-[#22D3A3]/25 bg-[#22D3A3]/10 px-4 py-3 text-[13px] text-[#C8DCF0]">
              {passwordMessage}
            </div>
          )}
        </Card>
      </section>

      <Card>
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2">
            <Cpu size={16} color="#19D3F3" strokeWidth={1.8} />
            <h2 className="text-[17px] font-semibold text-[#EAF4FF]">API & Backend Status</h2>
          </div>
          {status && <Badge tone={status.ok ? 'success' : 'danger'}>{status.ok ? 'backend connected' : 'attention needed'}</Badge>}
        </div>

        <div className="p-4">
          {loading ? (
            <SkeletonRows rows={2} />
          ) : status ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {Object.entries(status.checks).map(([name, check]) => (
                <div key={name} className="rounded-xl border border-white/10 bg-[#06192C] p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-[13px] font-semibold capitalize text-[#EAF4FF]">{name}</p>
                    <Badge tone={check.ok ? 'success' : 'danger'}>{check.ok ? 'ok' : 'failed'}</Badge>
                  </div>
                  <p className="text-[12px] leading-relaxed text-[#94A7BD]">{check.message}</p>
                </div>
              ))}
            </div>
          ) : (
            <Alert tone="warning">No validation result yet.</Alert>
          )}
        </div>
      </Card>
    </div>
  );
};
