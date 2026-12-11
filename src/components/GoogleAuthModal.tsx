import React from 'react';
import { Loader2, Lock, X } from 'lucide-react';

interface GoogleAuthModalProps {
  isOpen: boolean;
  isSigningIn: boolean;
  actionPrompt: string | null;
  errorMsg: string | null;
  onGoogleSignIn: () => void;
  onDismiss: () => void;
}

export const GoogleAuthModal: React.FC<GoogleAuthModalProps> = ({
  isOpen,
  isSigningIn,
  actionPrompt,
  errorMsg,
  onGoogleSignIn,
  onDismiss,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="google-auth-title"
    >
      <div className="relative w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 sm:p-7 space-y-5">
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Close sign-in prompt"
          className="absolute right-4 top-4 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="space-y-2.5 text-center pt-1">
          <div className="mx-auto w-11 h-11 rounded-xl bg-[#F0FDFA] border border-[#99F6E4] flex items-center justify-center text-[#0F766E]">
            <Lock className="w-5 h-5" />
          </div>
          <p className="font-display text-xl font-bold tracking-tight text-slate-900">
            Pariksha<span className="text-[#0F766E]">Press</span>
          </p>
          <h2 id="google-auth-title" className="text-base font-semibold text-slate-900">
            Sign up or Sign in with Google
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed max-w-sm mx-auto">
            {actionPrompt
              ? actionPrompt
              : 'Continue with your Google account to generate B&W exam PDFs, save tests in My Tests, and check solved answer sheets.'}
          </p>
        </div>

        {errorMsg && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 text-center">
            {errorMsg}
          </div>
        )}

        <div className="space-y-3">
          <button
            type="button"
            onClick={onGoogleSignIn}
            disabled={isSigningIn}
            className="w-full flex items-center justify-center gap-3 px-4 py-3 rounded-xl border border-slate-300 bg-white hover:bg-[#F0FDFA]/60 hover:border-[#0F766E] text-sm font-semibold text-slate-900 shadow-xs transition-all disabled:opacity-60"
          >
            {isSigningIn ? (
              <Loader2 className="w-4 h-4 animate-spin text-[#0F766E]" />
            ) : (
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.37 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.37 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
            )}
            <span>{isSigningIn ? 'Signing in with Google...' : 'Continue with Google'}</span>
          </button>

          <button
            type="button"
            onClick={onDismiss}
            className="w-full py-2 text-xs font-medium text-slate-500 hover:text-slate-800 transition-colors"
          >
            Preview interface first (Sign-in required for any action)
          </button>
        </div>
      </div>
    </div>
  );
};
