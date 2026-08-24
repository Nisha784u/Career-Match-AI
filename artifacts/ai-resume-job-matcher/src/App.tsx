import { type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ApiError } from '@workspace/api-client-react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import { ThemeProvider } from '@/components/theme-provider';
import { useAuth } from '@workspace/replit-auth-web';
import { AppShell } from '@/components/AppShell';
import { LoadingBlock } from '@/components/ui';
import NotFound from '@/pages/not-found';
import Landing from '@/pages/landing';
import Dashboard from '@/pages/dashboard';
import Resumes from '@/pages/resumes';
import Jobs from '@/pages/jobs';
import JobDetail from '@/pages/job-detail';
import Interview from '@/pages/interview';
import Applications from '@/pages/applications';
import Settings from '@/pages/settings';
import {
  Route,
  Switch,
  useLocation,
  Router as WouterRouter,
} from 'wouter';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failureCount, error) => {
        // A 401 means the session is gone — retrying with the same
        // cookie will only fail again, so surface the error immediately.
        if (error instanceof ApiError && error.status === 401) return false;
        return failureCount < 1;
      },
      refetchOnWindowFocus: false,
    },
  },
});

function AuthedShell({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading, login, register } = useAuth();

  if (isLoading) {
    return (
      <div className="grid min-h-[100dvh] place-items-center bg-background px-6">
        <LoadingBlock label="Checking your session" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Landing onLogin={login} onRegister={register} />;
  }

  return (
    <AppShell>
      <PageTransition>{children}</PageTransition>
    </AppShell>
  );
}

function PageTransition({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  const reduce = useReducedMotion();

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={location}
        initial={{ opacity: 0, y: reduce ? 0 : 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: reduce ? 0 : -8 }}
        transition={{ duration: reduce ? 0 : 0.22, ease: [0.16, 1, 0.3, 1] }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

function Router() {
  return (
    // Keep a shared shell (sidebar, navbar) outside the boundary so it
    // survives a page crash.
    <RoutedErrorBoundary>
      <Switch>
        <Route path="/">
          {() => (
            <AuthedShell>
              <Dashboard />
            </AuthedShell>
          )}
        </Route>
        <Route path="/dashboard">
          {() => (
            <AuthedShell>
              <Dashboard />
            </AuthedShell>
          )}
        </Route>
        <Route path="/resumes">
          {() => (
            <AuthedShell>
              <Resumes />
            </AuthedShell>
          )}
        </Route>
        <Route path="/jobs">
          {() => (
            <AuthedShell>
              <Jobs />
            </AuthedShell>
          )}
        </Route>
        <Route path="/jobs/:id">
          {(params) => (
            <AuthedShell>
              <JobDetail key={params.id} id={params.id} />
            </AuthedShell>
          )}
        </Route>
        <Route path="/interview">
          {() => (
            <AuthedShell>
              <Interview />
            </AuthedShell>
          )}
        </Route>
        <Route path="/applications">
          {() => (
            <AuthedShell>
              <Applications />
            </AuthedShell>
          )}
        </Route>
        <Route path="/settings">
          {() => (
            <AuthedShell>
              <Settings />
            </AuthedShell>
          )}
        </Route>
        <Route component={NotFound} />
      </Switch>
    </RoutedErrorBoundary>
  );
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function App() {
  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
            <Router />
          </WouterRouter>
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
