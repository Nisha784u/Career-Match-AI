import { LogOut, Mail, User as UserIcon } from 'lucide-react';
import { useAuth } from '@workspace/replit-auth-web';
import { Button, Card } from '@/components/ui';
import { initials } from '@/lib/format';

export default function Settings() {
  const { user, logout } = useAuth();
  const fullName = [user?.firstName, user?.lastName].filter(Boolean).join(' ') || 'Your account';

  return (
    <div className="mx-auto max-w-3xl px-5 py-8 lg:px-10">
      <h1 className="font-display text-2xl font-bold tracking-tight">Settings</h1>
      <p className="mt-1 text-sm text-muted-foreground">Manage your account.</p>

      <Card className="mt-8">
        <div className="flex items-center gap-4">
          {user?.profileImageUrl ? (
            <img
              src={user.profileImageUrl}
              alt={fullName}
              className="size-14 rounded-full object-cover"
              data-testid="img-profile"
            />
          ) : (
            <div className="grid size-14 place-items-center rounded-full bg-primary/10 text-lg font-bold text-primary">
              {initials(fullName)}
            </div>
          )}
          <div>
            <div className="font-display text-base font-semibold" data-testid="text-profile-name">
              {fullName}
            </div>
            {user?.email && (
              <div className="mt-0.5 flex items-center gap-1.5 text-sm text-muted-foreground">
                <Mail size={13} /> {user.email}
              </div>
            )}
          </div>
        </div>
      </Card>

      <Card className="mt-4">
        <div className="flex items-center gap-2.5">
          <div className="grid size-9 place-items-center rounded-xl bg-primary/10 text-primary">
            <UserIcon size={16} />
          </div>
          <div>
            <div className="text-sm font-semibold">Account</div>
            <div className="text-xs text-muted-foreground">Signed in with email and password</div>
          </div>
        </div>
        <Button
          onClick={logout}
          className="mt-4 border border-rose-200 bg-transparent text-rose-600 hover:bg-rose-50"
          data-testid="button-logout"
        >
          <LogOut size={15} /> Sign out
        </Button>
      </Card>
    </div>
  );
}
