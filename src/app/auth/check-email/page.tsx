import Link from 'next/link';
import { MailCheck, ArrowLeft } from 'lucide-react';

export default function CheckEmailPage() {
  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-zinc-950 font-[family-name:var(--font-geist-sans)]">
      <div className="w-full max-w-md bg-zinc-900/80 border border-zinc-800 rounded-3xl p-8 shadow-2xl backdrop-blur flex flex-col items-center text-center gap-6">
        <div className="w-16 h-16 rounded-3xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shadow-xl shadow-emerald-950/40">
          <MailCheck className="w-8 h-8" />
        </div>

        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-bold tracking-tight text-zinc-100">
            Check Your Email
          </h1>
          <p className="text-sm text-zinc-400 leading-relaxed">
            We have sent an activation link to your email address. Please click the link to confirm your account and access the Dartify dashboard.
          </p>
        </div>

        <div className="w-full p-4 rounded-2xl bg-zinc-950 border border-zinc-800/80 text-xs text-zinc-500 text-left">
          <p className="font-semibold text-zinc-400 mb-1">Didn&apos;t receive the email?</p>
          <ul className="list-disc list-inside space-y-1">
            <li>Check your spam or junk folder</li>
            <li>Ensure the email address you entered was correct</li>
            <li>Wait a couple of minutes for delivery</li>
          </ul>
        </div>

        <Link
          href="/auth/login"
          className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-400 hover:text-zinc-200 transition-colors pt-2"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Sign In
        </Link>
      </div>
    </div>
  );
}
