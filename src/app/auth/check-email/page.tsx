import Link from 'next/link';
import { MailCheck, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';

export default function CheckEmailPage() {
  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-background antialiased relative">
      <Card className="w-full max-w-md border border-border/70 bg-card/50 backdrop-blur-md shadow-2xl rounded-3xl">
        <CardHeader className="p-8 pb-4 items-center text-center gap-5">
          <div className="w-full flex items-center justify-between">
            <Link href="/" className="flex items-center gap-2.5 group">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-primary to-rose-600 flex items-center justify-center text-sm shadow-xs group-hover:scale-105 transition-transform">
                🎯
              </div>
              <span className="font-bold text-lg tracking-tight">Dartify</span>
            </Link>
            <LanguageSwitcher />
          </div>

          <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 shadow-inner mt-2">
            <MailCheck className="w-8 h-8" />
          </div>

          <div className="flex flex-col gap-1.5">
            <CardTitle className="text-2xl font-bold tracking-tight">
              Check Your Email
            </CardTitle>
            <CardDescription className="text-sm leading-relaxed text-muted-foreground/90">
              We have sent an activation link to your email address. Please click the link to confirm your account and access the Dartify dashboard.
            </CardDescription>
          </div>
        </CardHeader>

        <CardContent className="p-8 pt-2">
          <div className="w-full p-4 rounded-2xl bg-muted/30 border border-border/60 text-xs text-muted-foreground text-left">
            <p className="font-semibold text-foreground mb-1.5">Didn&apos;t receive the email?</p>
            <ul className="list-disc list-inside space-y-1">
              <li>Check your spam or junk folder</li>
              <li>Ensure the email address you entered was correct</li>
              <li>Wait a couple of minutes for delivery</li>
            </ul>
          </div>
        </CardContent>

        <CardFooter className="p-8 pt-0 justify-center border-t border-border/40 py-5">
          <Button asChild variant="ghost" size="sm" className="rounded-xl gap-2 text-xs font-semibold text-muted-foreground hover:text-foreground">
            <Link href="/auth/login">
              <ArrowLeft className="w-4 h-4" />
              Back to Sign In
            </Link>
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
