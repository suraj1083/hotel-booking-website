import { Eye, EyeOff, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { hotelApi } from '../services/api';
import type { User } from '../types/hotel';

export type AuthModalMode = 'login' | 'register' | 'forgot' | 'reset';

interface AuthModalProps {
  initialMode?: AuthModalMode;
  resetToken?: string | null;
  onClose: () => void;
  onAuthenticated: (token: string, user: User) => void;
}

export function AuthModal({
  initialMode = 'login',
  resetToken = null,
  onClose,
  onAuthenticated,
}: AuthModalProps) {
  const [mode, setMode] = useState<AuthModalMode>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);

    try {
      if (mode === 'register') {
        const res = await hotelApi.registerCustomer({ name, email, phone, password });
        onAuthenticated(res.token, res.user);
        onClose();
      } else if (mode === 'login') {
        const res = await hotelApi.loginCustomer({ email, password });
        onAuthenticated(res.token, res.user);
        onClose();
      } else if (mode === 'forgot') {
        const res = await hotelApi.forgotPassword(email);
        setNotice(res.message);
      } else if (mode === 'reset') {
        if (!resetToken) {
          setError('Password reset token is missing.');
          return;
        }
        if (password !== confirmPassword) {
          setError('Passwords do not match.');
          return;
        }
        const res = await hotelApi.resetPassword({ token: resetToken, password });
        setNotice(res.message);
        setPassword('');
        setConfirmPassword('');
        setMode('login');
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to process request. Please verify your details.');
    } finally {
      setLoading(false);
    }
  };

  const titleByMode: Record<AuthModalMode, string> = {
    login: 'Welcome Back',
    register: 'Create Guest Account',
    forgot: 'Reset Your Password',
    reset: 'Choose a New Password',
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guest-auth-title"
    >
      <div className="w-full max-w-md bg-[#FFFFFF] border border-[#E3E1DA] shadow-2xl p-6 sm:p-8 relative">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sign in dialog"
          className="absolute top-4 right-4 w-10 h-10 flex items-center justify-center text-[#52555A] hover:text-[#131517] cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <p className="text-xs tracking-wider text-[#8E6D3B] font-medium mb-1">
          Aurelia Guest Registry
        </p>
        <h2 id="guest-auth-title" className="font-serif text-3xl text-[#131517] mb-5">
          {titleByMode[mode]}
        </h2>

        {(mode === 'login' || mode === 'register') && (
          <div className="flex border-b border-[#E3E1DA] mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
                setNotice('');
              }}
              className={`flex-1 pb-2.5 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'login'
                  ? 'border-b-2 border-[#131517] text-[#131517]'
                  : 'text-[#52555A] hover:text-[#131517]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
                setNotice('');
              }}
              className={`flex-1 pb-2.5 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'register'
                  ? 'border-b-2 border-[#131517] text-[#131517]'
                  : 'text-[#52555A] hover:text-[#131517]'
              }`}
            >
              Register
            </button>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mb-4 px-3.5 py-2.5 bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs"
          >
            {error}
          </div>
        )}

        {notice && (
          <div
            role="status"
            className="mb-4 px-3.5 py-2.5 bg-[#F0FDF4] border border-[#BBF7D0] text-[#15803D] text-xs"
          >
            {notice}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label htmlFor="auth-name" className="block text-xs font-medium text-[#52555A] mb-1.5">
                Full Name
              </label>
              <input
                id="auth-name"
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Elena Vance"
                className="w-full px-3.5 py-2.5 text-sm bg-[#F7F7F4] border border-[#E3E1DA] text-[#131517] focus:outline-none focus:border-[#8E6D3B]"
              />
            </div>
          )}

          {mode !== 'reset' && (
            <div>
              <label htmlFor="auth-email" className="block text-xs font-medium text-[#52555A] mb-1.5">
                Email Address
              </label>
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="guest@example.com"
                className="w-full px-3.5 py-2.5 text-sm bg-[#F7F7F4] border border-[#E3E1DA] text-[#131517] focus:outline-none focus:border-[#8E6D3B]"
              />
            </div>
          )}

          {mode === 'register' && (
            <div>
              <label htmlFor="auth-phone" className="block text-xs font-medium text-[#52555A] mb-1.5">
                Phone Number (Optional)
              </label>
              <input
                id="auth-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 555 234 5678"
                className="w-full px-3.5 py-2.5 text-sm bg-[#F7F7F4] border border-[#E3E1DA] text-[#131517] focus:outline-none focus:border-[#8E6D3B]"
              />
            </div>
          )}

          {mode !== 'forgot' && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="auth-password" className="block text-xs font-medium text-[#52555A]">
                  {mode === 'reset' ? 'New Password' : 'Password'}
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot');
                      setError('');
                      setNotice('');
                    }}
                    className="text-xs text-[#8E6D3B] hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="w-full px-3.5 py-2.5 pr-10 text-sm bg-[#F7F7F4] border border-[#E3E1DA] text-[#131517] focus:outline-none focus:border-[#8E6D3B]"
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#52555A] hover:text-[#131517] p-1 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          )}

          {mode === 'reset' && (
            <div>
              <label
                htmlFor="auth-confirm-password"
                className="block text-xs font-medium text-[#52555A] mb-1.5"
              >
                Confirm New Password
              </label>
              <input
                id="auth-confirm-password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="w-full px-3.5 py-2.5 text-sm bg-[#F7F7F4] border border-[#E3E1DA] text-[#131517] focus:outline-none focus:border-[#8E6D3B]"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-5 bg-[#131517] text-[#F7F7F4] text-sm font-medium hover:bg-[#2A2D31] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {loading
              ? 'Processing...'
              : mode === 'login'
                ? 'Sign In to Guest Portal'
                : mode === 'register'
                  ? 'Create Account'
                  : mode === 'forgot'
                    ? 'Send Password Reset Link'
                    : 'Update Password'}
          </button>

          {(mode === 'forgot' || mode === 'reset') && (
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
                setNotice('');
              }}
              className="w-full py-2 text-xs text-[#52555A] hover:text-[#131517] cursor-pointer"
            >
              Return to Sign In
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
