import { useEffect, useState, type FormEvent } from 'react';
import { Eye, EyeOff, X } from 'lucide-react';
import { useI18n } from '../contexts/LanguageContext';
import {
  loginAccount,
  registerAccount,
  resetAccountPassword,
  sendForgotPasswordEmail,
  type AuthUser,
} from '../utils/paystackClient';
import { isValidBillingEmail } from '../utils/plans';

export type AuthModalMode = 'login' | 'register' | 'forgot' | 'reset';

interface AuthModalProps {
  isOpen: boolean;
  initialMode: AuthModalMode;
  subtitle?: string;
  onClose: () => void;
  onAuthenticated: (user: AuthUser, options?: { isNewRegistration?: boolean }) => void;
}

export function AuthModal({
  isOpen,
  initialMode,
  subtitle,
  onClose,
  onAuthenticated,
}: AuthModalProps) {
  const { t } = useI18n();
  const [mode, setMode] = useState<AuthModalMode>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setMode(initialMode);
    setError(null);
    setInfoMessage(null);
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setShowConfirmPassword(false);
  }, [isOpen, initialMode]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, loading, onClose]);

  if (!isOpen) return null;

  const heading =
    mode === 'login'
      ? t.auth.loginTitle
      : mode === 'register'
        ? t.auth.registerTitle
        : mode === 'forgot'
          ? t.auth.forgotTitle
          : t.auth.resetTitle;

  const description =
    subtitle ||
    (mode === 'login'
      ? t.auth.loginDesc
      : mode === 'register'
        ? t.auth.registerDesc
        : mode === 'forgot'
          ? t.auth.forgotDesc
          : t.auth.resetDesc);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    if (mode === 'reset') {
      if (password.length < 8) {
        setError(t.auth.errPasswordLen);
        return;
      }
      if (password !== confirmPassword) {
        setError(t.auth.errPasswordMatch);
        return;
      }
      setLoading(true);
      try {
        const res = await resetAccountPassword(password);
        onAuthenticated(res.user);
        onClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : t.auth.errUpdatePassword);
      } finally {
        setLoading(false);
      }
      return;
    }

    const cleanEmail = email.trim();
    if (!isValidBillingEmail(cleanEmail)) {
      setError(t.auth.errEmail);
      return;
    }

    if (mode === 'forgot') {
      setLoading(true);
      try {
        const res = await sendForgotPasswordEmail(cleanEmail);
        setInfoMessage(res.message);
      } catch (err) {
        setError(err instanceof Error ? err.message : t.auth.errResetEmail);
      } finally {
        setLoading(false);
      }
      return;
    }

    if (password.length < 8) {
      setError(t.auth.errPasswordLen);
      return;
    }

    if (mode === 'register') {
      if (password !== confirmPassword) {
        setError(t.auth.errPasswordMatch);
        return;
      }
      setLoading(true);
      try {
        const res = await registerAccount({
          email: cleanEmail,
          password,
          fullName: fullName.trim() || undefined,
        });
        onAuthenticated(res.user, { isNewRegistration: true });
        onClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : t.auth.errCreateAccount);
      } finally {
        setLoading(false);
      }
      return;
    }

    setLoading(true);
    try {
      const res = await loginAccount({ email: cleanEmail, password });
      onAuthenticated(res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.auth.errSignIn);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-black/70 backdrop-blur-[2px]"
    >
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xl space-y-5 text-start">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h2
              id="auth-modal-title"
              className="text-base font-bold text-slate-900 dark:text-white"
            >
              {heading}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {description}
            </p>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={onClose}
            aria-label={t.auth.close}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {(mode === 'login' || mode === 'register') && (
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
                setShowPassword(false);
                setShowConfirmPassword(false);
              }}
              className={`flex-1 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                mode === 'login'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.auth.signInTab}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
                setShowPassword(false);
                setShowConfirmPassword(false);
              }}
              className={`flex-1 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                mode === 'register'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.auth.createAccountTab}
            </button>
          </div>
        )}

        <form noValidate onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'register' && (
            <div className="space-y-1">
              <label
                htmlFor="auth-fullname"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                {t.auth.fullNameLabel}
              </label>
              <input
                id="auth-fullname"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={t.auth.fullNamePlaceholder}
                disabled={loading}
                className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          )}

          {mode !== 'reset' && (
            <div className="space-y-1">
              <label
                htmlFor="auth-email"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                {t.auth.emailLabel}
              </label>
              <input
                id="auth-email"
                type="email"
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t.auth.emailPlaceholder}
                disabled={loading}
                className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          )}

          {mode !== 'forgot' && (
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  {mode === 'reset' ? t.auth.newPasswordLabel : t.auth.passwordLabel}
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot');
                      setError(null);
                      setInfoMessage(null);
                    }}
                    className="text-[11px] text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    {t.auth.forgotPassword}
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  dir="ltr"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t.auth.passwordPlaceholder}
                  disabled={loading}
                  className="w-full ps-3 pe-9 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  disabled={loading}
                  aria-label={showPassword ? t.auth.hidePassword : t.auth.showPassword}
                  aria-pressed={showPassword}
                  className="absolute inset-y-0 end-0 flex items-center px-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-e-lg"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>
          )}

          {(mode === 'register' || mode === 'reset') && (
            <div className="space-y-1">
              <label
                htmlFor="auth-confirm-password"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                {t.auth.confirmPasswordLabel}
              </label>
              <div className="relative">
                <input
                  id="auth-confirm-password"
                  type={showConfirmPassword ? 'text' : 'password'}
                  dir="ltr"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder={t.auth.confirmPasswordPlaceholder}
                  disabled={loading}
                  className="w-full ps-3 pe-9 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  disabled={loading}
                  aria-label={
                    showConfirmPassword
                      ? t.auth.hideConfirmPassword
                      : t.auth.showConfirmPassword
                  }
                  aria-pressed={showConfirmPassword}
                  className="absolute inset-y-0 end-0 flex items-center px-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-e-lg"
                >
                  {showConfirmPassword ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 px-3 py-2 text-xs text-rose-700 dark:text-rose-300"
            >
              <p>{error}</p>
            </div>
          )}

          {infoMessage && (
            <div
              role="status"
              className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300"
            >
              <p>{infoMessage}</p>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            {mode === 'forgot' ? (
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              >
                {t.auth.backToSignIn}
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={loading}
                onClick={onClose}
                className="px-3.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg"
              >
                {t.auth.cancel}
              </button>
              <button
                type="submit"
                disabled={loading}
                className="px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                {loading
                  ? t.auth.pleaseWait
                  : mode === 'login'
                    ? t.auth.submitLogin
                    : mode === 'register'
                      ? t.auth.submitRegister
                      : mode === 'forgot'
                        ? t.auth.submitForgot
                        : t.auth.submitReset}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
