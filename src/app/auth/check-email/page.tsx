import Link from 'next/link';
import { MailCheck, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';

export default function CheckEmailPage() {
  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-background relative overflow-hidden">
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[500px] h-[300px] bg-gradient-to-b from-primary/10 to-transparent blur-3xl pointer-events-none" />

      <Card className="w-full max-w-md border-border/80 bg-card/80 backdrop-blur-xl shadow-2xl">
        <CardHeader className="items-center text-center gap-4 pb-2">
          <div className="w-full flex justify-end">
            <LanguageSwitcher />
          </div>

          <div className="w-16 h-16 rounded-3xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shadow-xl shadow-emerald-950/40">
            <MailCheck className="w-8 h-8" />
          </div>

          <div>
            <CardTitle className="text-2xl font-bold tracking-tight">
              Check Your Email
            </CardTitle>
            <CardDescription className="pt-2 leading-relaxed">
              We have sent an activation link to your email address. Please click the link to confirm your account and access the Dartify dashboard.
            </CardDescription>
          </div>
        </CardHeader>

        <CardContent className="pt-2">
          <div className="w-full p-4 rounded-xl bg-muted/40 border border-border/80 text-xs text-muted-foreground text-left">
            <p className="font-semibold text-foreground mb-1.5">Didn&apos;t receive the email?</p>
            <ul className="list-disc list-inside space-y-1">
              <li>Check your spam or junk folder</li>
              <li>Ensure the email address you entered was correct</li>
              <li>Wait a couple of minutes for delivery</li>
            </ul>
          </div>
        </CardContent>

        <CardFooter className="justify-center border-t border-border/50 bg-muted/20 py-4">
          <Button asChild variant="ghost" size="sm" className="gap-2 text-muted-foreground hover:text-foreground">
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
