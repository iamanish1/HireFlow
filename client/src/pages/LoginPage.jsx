import { ArrowRight, BriefcaseBusiness, Eye, EyeOff, ShieldCheck, UserRound, Users } from 'lucide-react';
import { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { useQuery } from '@tanstack/react-query';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '../context/AuthContext.jsx';
import { Brand } from '../components/layout.jsx';
import { Button, ErrorState, Field, IconButton, Select } from '../components/ui.jsx';
import { demoOptions, services } from '../services/index.js';
import { isMock } from '../services/session.js';
import { loginSchema } from '../utils/forms.js';
import { errorText, label } from '../utils/recruitment.js';

const setupSchema = loginSchema.extend({
  name: z.string().trim().min(1, 'Enter your name').max(100),
  password: loginSchema.shape.password.refine((value) => value.length >= 12, 'Use at least 12 characters'),
  role: z.enum(['recruiter', 'candidate']),
});

export default function LoginPage() {
  const { user, restoring, restoreError, retrySession, login, register, logout } = useAuth();
  const { state } = useLocation();
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState(null);
  const [creating, setCreating] = useState(false);
  const signup = useQuery({
    queryKey: ['signup-options'], queryFn: services.getSignupOptions,
    enabled: creating && !isMock,
  });
  const form = useForm({
    resolver: zodResolver(creating ? setupSchema : loginSchema),
    defaultValues: { name: '', email: '', password: '', role: 'candidate' },
  });
  if (user) return <Navigate replace to={user.role !== 'candidate' && state?.from?.startsWith('/') && !state.from.startsWith('//')
    ? state.from : '/dashboard'} />;

  async function signIn({ email, password }, source = 'form') {
    setBusy(source);
    setError(null);
    try { await login({ email, password }); }
    catch (failure) { setError(failure); }
    finally { setBusy(''); }
  }
  async function setUpAccount(fields) {
    if (!signup.data?.data.roles.includes(fields.role)) return;
    setBusy('form');
    setError(null);
    try { await register(fields); }
    catch (failure) { setError(failure); }
    finally { setBusy(''); }
  }
  function toggleSetup() {
    form.reset({ name: '', email: form.getValues('email'), password: '', role: 'candidate' });
    setError(null);
    setVisible(false);
    setCreating(!creating);
  }
  return <div className="grid min-h-dvh bg-white lg:grid-cols-[.92fr_1fr]">
    <aside className="flex flex-col bg-sidebar px-6 py-5 text-canvas lg:min-h-dvh lg:px-14 lg:py-10 xl:px-20">
      <Brand light />
      <div className="my-auto hidden max-w-[420px] py-14 lg:block">
        <h1 className="text-[36px] leading-[1.15]">Your recruitment workspace</h1>
        <p className="mt-4 max-w-sm text-base leading-7 text-sidebar-muted">Manage openings, track candidates, and keep hiring decisions tied to the evidence.</p>
        <div className="mt-10 grid gap-0 rounded-xl border border-sidebar-border bg-white/3">
          {[[BriefcaseBusiness, 'Track job openings'], [Users, 'Move candidates through your pipeline'], [ShieldCheck, 'Review AI-proposed changes']].map(([Icon, text]) =>
            <div key={text} className="flex items-center gap-3 border-b border-sidebar-border px-4 py-3.5 last:border-0">
              <span className="grid size-8 place-items-center rounded-md bg-primary-500/20 text-primary-200"><Icon size={16} aria-hidden /></span>
              <span className="text-sm font-medium">{text}</span>
            </div>)}
        </div>
      </div>
    </aside>
    <main className="grid place-items-center px-6 py-10 sm:py-16">
      <div className="w-full max-w-[390px]">
        <h1>{creating ? 'Create your HireFlow account' : 'Sign in to HireFlow'}</h1>
        <p className="mt-2 text-muted">{creating ? 'Choose your account type and create your sign-in credentials.' : 'Use your account to sign in to HireFlow.'}</p>
        {restoring ? <p role="status" className="mt-6 text-muted">Checking session…</p> : restoreError ?
          <div className="mt-6"><ErrorState error={restoreError} retry={retrySession} /><Button className="mt-3" onClick={logout}>Clear session</Button></div> :
          <>
            <form className="mt-8 grid gap-4" noValidate onSubmit={form.handleSubmit((input) => creating ? setUpAccount(input) : signIn(input))}>
              {creating && <Field label="Full name" required error={form.formState.errors.name?.message}>{(props) =>
                <input {...props} {...form.register('name')} className="control" autoComplete="name" />}
              </Field>}
              <Field label="Email address" required error={form.formState.errors.email?.message}>{(props) =>
                <input {...props} {...form.register('email')} className="control" autoComplete="username" type="email" placeholder="you@company.com" />}
              </Field>
              <Field label="Password" required error={form.formState.errors.password?.message}>{(props) =>
                <div className="relative">
                  <input {...props} {...form.register('password')} className="control pr-12" autoComplete={creating ? 'new-password' : 'current-password'} type={visible ? 'text' : 'password'} />
                  <IconButton icon={visible ? EyeOff : Eye} label={visible ? 'Hide password' : 'Show password'}
                    onClick={() => setVisible(!visible)} className="absolute right-1 top-0.5" />
                </div>}
              </Field>
              {creating && signup.isError && <ErrorState error={signup.error} retry={signup.refetch} title="Could not load sign-up options" />}
              {creating && <Field label="Account type" required error={form.formState.errors.role?.message}
                hint={signup.isSuccess && !signup.data.data.roles.includes('recruiter')
                  ? 'Recruiters need a workspace account. If you already have one, go back to sign in.'
                  : undefined}>{(props) =>
                <Select {...props} {...form.register('role')} options={signup.data?.data.roles ?? ['candidate']} disabled={!signup.isSuccess} />}
              </Field>}
              {error && <p role="alert" className="rounded-lg bg-danger-bg p-3 text-danger">{errorText(error)}</p>}
              <Button type="submit" variant="primary" busy={busy === 'form'} disabled={!!busy || (creating && !signup.isSuccess)} icon={ArrowRight}>
                {creating ? 'Create account' : 'Sign in'}
              </Button>
            </form>
            {!isMock && <Button className="mt-4 w-full" onClick={toggleSetup} disabled={!!busy}>
              {creating ? 'Back to sign in' : 'Create an account'}
            </Button>}
            {demoOptions().length > 0 && <div className="mt-7 border-t border-line pt-5">
              <h2 className="text-sm">Demo access</h2>
              <p className="mb-3 mt-1 text-xs text-muted">Choose a role to explore the workspace with fictional data.</p>
              <div className="grid grid-cols-2 gap-2">{demoOptions().map((account) => <Button key={account.role} icon={UserRound}
                busy={busy === account.role} disabled={!!busy} onClick={() => signIn(account, account.role)}>{label(account.role)}</Button>)}</div>
            </div>}
          </>}
      </div>
    </main>
  </div>;
}
