import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mail, Trash2, User } from 'lucide-react';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { useAuth } from '../contexts/AuthContext';
import { deleteAccount, fetchProfile, type UserProfile } from '../lib/api';
import { supabase } from '../lib/supabase';

export const Profile: React.FC = () => {
  const { session, user } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!session) return;

    setLoading(true);
    setError(null);
    fetchProfile(session)
      .then(setProfile)
      .catch((err) => {
        setError(err.message || 'Unable to load profile.');
        setProfile({
          id: user?.id || '',
          email: user?.email || '',
          name: user?.user_metadata?.name || user?.user_metadata?.full_name || '',
        });
      })
      .finally(() => setLoading(false));
  }, [session, user]);

  const handleDeleteAccount = async () => {
    if (!session || deleting) return;

    const confirmed = window.confirm(
      'Delete your PaperLens account? This permanently removes your login and user data.',
    );
    if (!confirmed) return;

    setDeleting(true);
    setError(null);
    try {
      await deleteAccount(session);
      await supabase.auth.signOut();
      navigate('/login', { replace: true });
    } catch (err: any) {
      setError(err.message || 'Account deletion failed.');
    } finally {
      setDeleting(false);
    }
  };

  const displayName = profile?.name || 'No name saved';
  const displayEmail = profile?.email || user?.email || 'No email found';

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-[26px] font-bold text-[#EAF4FF]">Profile</h1>
        <p className="mt-1 text-[14px] text-[#566E8A]">Manage your PaperLens account details.</p>
      </div>

      {error && <Alert tone="danger">{error}</Alert>}

      <Card className="p-6">
        {loading ? (
          <div className="space-y-4">
            <div className="h-5 w-40 animate-pulse rounded bg-white/10" />
            <div className="h-12 w-full animate-pulse rounded-xl bg-white/10" />
            <div className="h-12 w-full animate-pulse rounded-xl bg-white/10" />
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex items-center gap-4">
              <div
                className="flex h-14 w-14 items-center justify-center rounded-2xl text-[#19D3F3]"
                style={{ background: 'rgba(25,211,243,0.12)', border: '1px solid rgba(25,211,243,0.25)' }}
              >
                <User size={24} strokeWidth={1.8} />
              </div>
              <div>
                <p className="text-[18px] font-semibold text-[#EAF4FF]">{displayName}</p>
                <p className="text-[13px] text-[#566E8A]">PaperLens account</p>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
                <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-[#566E8A]">
                  <User size={14} strokeWidth={1.8} />
                  Name
                </div>
                <p className="text-[14px] text-[#EAF4FF]">{displayName}</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
                <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-[#566E8A]">
                  <Mail size={14} strokeWidth={1.8} />
                  Email
                </div>
                <p className="break-all text-[14px] text-[#EAF4FF]">{displayEmail}</p>
              </div>
            </div>
          </div>
        )}
      </Card>

      <Card className="p-6" style={{ border: '1px solid rgba(248,113,113,0.18)' }}>
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-[16px] font-semibold text-[#EAF4FF]">Delete account</h2>
            <p className="mt-1 text-[13px] leading-relaxed text-[#94A7BD]">
              This removes your Supabase login. To use PaperLens again, you will need to create a new account.
            </p>
          </div>
          <Button variant="error" onClick={handleDeleteAccount} disabled={deleting}>
            <Trash2 size={15} strokeWidth={1.8} />
            {deleting ? 'Deleting...' : 'Delete Account'}
          </Button>
        </div>
      </Card>
    </div>
  );
};
