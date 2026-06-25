import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import { useNavigate } from 'react-router-dom';
import { Mail, Lock, BookOpen, Eye, EyeOff, User } from 'lucide-react';
export const Login: React.FC = () => {
  const [name, setName]           = useState('');
  const [email, setEmail]         = useState('');
  const [password, setPassword]   = useState('');
  const [showPass, setShowPass]   = useState(false);
  const [isSignUp, setIsSignUp]   = useState(false);
  const [loading, setLoading]     = useState(false);
  const [error, setError]         = useState<string | null>(null);
  const [message, setMessage]     = useState<string | null>(null);
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      if (!email || !password) {
        throw new Error('Please enter a valid email and password.');
      }

      if (isSignUp) {
        if (!name.trim()) {
          throw new Error('Please enter your name.');
        }

        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              name: name.trim(),
            },
          },
        });
        if (error) throw error;
        
        if (data.session === null) {
          setMessage('Account created! Please check your email to confirm your account.');
          return;
        }
        
        navigate('/dashboard');
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        navigate('/dashboard');
      }
    } catch (err: any) {
      setError(err.message || 'An error occurred during authentication.');
    } finally {
      setLoading(false);
    }
  };
  const inputCls: React.CSSProperties = {
    background:  '#071728',
    border:      '1px solid rgba(255,255,255,0.09)',
    color:       '#EAF4FF',
    borderRadius: 12,
    padding:     '12px 14px 12px 42px',
    width:       '100%',
    fontSize:    14,
    fontFamily:  'Inter, sans-serif',
    outline:     'none',
    transition:  'border 200ms, box-shadow 200ms',
  };

  const focusIn  = (e: React.FocusEvent<HTMLInputElement>) => {
    e.target.style.border    = '1px solid rgba(25,211,243,0.55)';
    e.target.style.boxShadow = '0 0 0 3px rgba(25,211,243,0.10)';
  };
  const focusOut = (e: React.FocusEvent<HTMLInputElement>) => {
    e.target.style.border    = '1px solid rgba(255,255,255,0.09)';
    e.target.style.boxShadow = 'none';
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6" style={{ background: '#020B18' }}>
      <div className="w-full max-w-[420px]">
        <div className="flex flex-col items-center mb-10">
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center mb-5"
               style={{ background: 'rgba(25,211,243,0.12)', border: '1.5px solid rgba(25,211,243,0.30)' }}>
            <BookOpen size={22} strokeWidth={1.75} color="#19D3F3" />
          </div>
          <h1 className="text-[28px] font-bold text-[#EAF4FF] tracking-tight">
            PaperLens
          </h1>
          <p className="text-[14px] text-[#566E8A] mt-1.5">
            {isSignUp ? 'Sign up to start your RAG-powered research' : 'Sign in to your research workspace'}
          </p>
        </div>
        <div className="rounded-[22px] p-8"
             style={{ background: '#06192C', border: '1px solid rgba(255,255,255,0.08)', boxShadow: '0 8px 40px rgba(0,0,0,0.45)' }}>
          <form onSubmit={handleSubmit} className="space-y-5">

            {error && (
              <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl text-[13px] font-medium text-[#F87171]"
                   style={{ background: 'rgba(248,113,113,0.08)', border: '1px solid rgba(248,113,113,0.20)' }}>
                {error}
              </div>
            )}

            {message && (
              <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl text-[13px] font-medium text-[#10B981]"
                   style={{ background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.20)' }}>
                {message}
              </div>
            )}
            {isSignUp && (
              <div className="space-y-1.5">
                <label className="block text-[11px] font-semibold uppercase tracking-widest text-[#566E8A]">
                  Name
                </label>
                <div className="relative">
                  <User size={15} strokeWidth={1.75} color="#566E8A"
                        className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text" placeholder="Your name" required={isSignUp}
                    value={name} onChange={e => setName(e.target.value)}
                    style={inputCls} onFocus={focusIn} onBlur={focusOut}
                  />
                </div>
              </div>
            )}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold uppercase tracking-widest text-[#566E8A]">
                Email Address
              </label>
              <div className="relative">
                <Mail size={15} strokeWidth={1.75} color="#566E8A"
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email" placeholder="name@university.edu" required
                  value={email} onChange={e => setEmail(e.target.value)}
                  style={inputCls} onFocus={focusIn} onBlur={focusOut}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-[11px] font-semibold uppercase tracking-widest text-[#566E8A]">
                  Password
                </label>
                {!isSignUp && (
                  <button type="button" className="text-[12px] font-semibold text-[#19D3F3] hover:opacity-75 transition-opacity">
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock size={15} strokeWidth={1.75} color="#566E8A"
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showPass ? 'text' : 'password'} placeholder="********" required
                  value={password} onChange={e => setPassword(e.target.value)}
                  style={{ ...inputCls, paddingRight: 44 }}
                  onFocus={focusIn} onBlur={focusOut}
                />
                <button
                  type="button"
                  onClick={() => setShowPass(p => !p)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#566E8A] hover:text-[#94A7BD] transition-colors"
                >
                  {showPass ? <EyeOff size={15} strokeWidth={1.75} /> : <Eye size={15} strokeWidth={1.75} />}
                </button>
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl text-[14px] font-bold transition-all duration-200 active:scale-[0.98] disabled:opacity-60 mt-2"
              style={{ background: '#19D3F3', color: '#020B18' }}
            >
              {loading ? 'Authenticating...' : isSignUp ? 'Create Account' : 'Sign In'}
            </button>
          </form>

          <div className="mt-6 pt-5 text-center" style={{ borderTop: '1px solid rgba(255,255,255,0.07)' }}>
            <p className="text-[13px] text-[#566E8A]">
              {isSignUp ? 'Already have an account?' : "Don't have an account?"}
              <button
                type="button"
                className="ml-1.5 text-[#19D3F3] font-semibold hover:opacity-75 transition-opacity"
                onClick={() => setIsSignUp(s => !s)}
              >
                {isSignUp ? 'Sign In' : 'Sign Up'}
              </button>
            </p>
          </div>
        </div>

        <p className="text-center text-[12px] text-[#566E8A] mt-8">
          2026 PaperLens AI Research
        </p>
      </div>
    </div>
  );
};
