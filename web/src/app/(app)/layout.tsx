import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { requireUser } from "@/lib/supabase/server";
import { teamsWaiting } from "@/lib/teams";
import { signOut } from "@/app/actions";
import { SignInButton } from "./sign-in";
import { Notifications, type Notification } from "./notifications";
import { GlobalSearch } from "./global-search";
import { NavTabs, TabBar } from "./nav-tabs";
import { AccountMenu } from "./account-menu";
import { SentryUser } from "./sentry-user";
import { SaveTimezone } from "./save-timezone";
import { Feedback } from "../feedback";
import { Avatar, SubmitButton, RowKeys, MonoLabel } from "@/components/ui";

// `feedback`: the button beside the search. Members have it from sm up, and in the account menu on phones.
function Header({ counts = {}, profileHref = "/profile", account, feedback }: { counts?: Record<string, number>; profileHref?: string; account?: ReactNode; feedback?: ReactNode }) {
  return (
    <>
      <header className="border-b border-border">
        <div className="mx-auto flex h-15 max-w-wide items-center gap-4 px-4 sm:gap-12 sm:px-12">
          <span className="flex items-center gap-2">
            <Link href="/opportunities" className="flex items-center gap-2 text-xl font-bold tracking-tighter">
              <span aria-hidden className="h-3 w-3 rounded-sm bg-accent" />
              schub
            </Link>
            <MonoLabel tone="muted">Beta</MonoLabel>
          </span>
          <NavTabs counts={counts} />
          <span className="flex-1" />
          {feedback}
          <GlobalSearch />
          {account}
        </div>
      </header>
      <TabBar counts={counts} profileHref={profileHref} />
    </>
  );
}

const menuItem = "block px-4 py-2 text-foreground hover:bg-foreground/5";

// Things waiting on you: connection requests, applications to your teams and invitations to you. Guests get a sign-in button.
async function NavWithCounts() {
  const { supabase, userId, isGuest } = await requireUser();
  if (isGuest) return <Header account={<SignInButton label="Sign in" />} feedback={<Feedback variant="quiet" size="sm" />} />;
  const [requests, teamsCount, me, notifications, unread, access] = await Promise.all([
    supabase.from("connections").select("id, sender:profiles!sender_id!inner(id)", { count: "exact", head: true }).eq("receiver_id", userId).eq("status", "pending").is("sender.hidden_at", null),
    // Applications to your teams and invitations to you (lib/teams.ts)
    teamsWaiting(supabase, userId),
    supabase.from("profiles").select("name, avatar_url").eq("id", userId).maybeSingle(),
    supabase.from("notifications").select("id, message, read, created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(20),
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("read", false),
    // Admins get an "Admin" item, whether or not they've entered their code yet (supabase/admin.sql)
    supabase.rpc("admin_access"),
  ]);
  const name = me.data?.name ?? "";
  const account = (
    <span className="flex items-center gap-4 text-sm">
      <SentryUser id={userId} />
      <SaveTimezone userId={userId} />
      <Notifications items={(notifications.data ?? []) as Notification[]} unread={(unread.count ?? 0) > 0} />
      <AccountMenu avatar={<Avatar url={me.data?.avatar_url ?? ""} name={name} size="md" />}>
        <Link href={`/u/${userId}`} className={menuItem}>Your profile</Link>
        <Link href="/settings" className={menuItem}>Settings</Link>
        {access.data && access.data !== "none" && <Link href="/admin" className={menuItem}>Admin</Link>}
        <Feedback variant="bare" className={`${menuItem} w-full text-left sm:hidden`} />
        <form action={signOut} className="border-t border-border pt-1 mt-1"><SubmitButton variant="bare" className={`${menuItem} w-full text-left`}>Sign out</SubmitButton></form>
      </AccountMenu>
    </span>
  );
  return <Header counts={{ "/people": requests.count ?? 0, "/teams": teamsCount }} profileHref={`/u/${userId}`} account={account} feedback={<Feedback variant="quiet" size="sm" showFrom="sm" />} />;
}

// A suspended member can still browse; the database refuses everything they try to write (supabase/admin.sql)
async function SuspendedNotice() {
  const { supabase, userId, isGuest } = await requireUser();
  if (isGuest) return null;
  const { data } = await supabase.from("suspensions").select("reason").eq("user_id", userId).maybeSingle();
  if (!data) return null;
  return (
    <div role="status" className="mt-4 rounded-md border border-danger p-3 text-sm">
      <span className="font-medium">Your account is suspended.</span>{" "}
      <span className="text-ink2">You can still look around, but you can&apos;t post, edit, connect or apply. Reason: {data.reason}</span>
    </div>
  );
}

async function ProfileNudge() {
  const { supabase, userId, isGuest } = await requireUser();
  if (isGuest) return null;
  const { data: me } = await supabase.from("profiles").select("name").eq("id", userId).maybeSingle();
  if (me?.name) return null;
  return (
    <Link href="/profile" className="mt-4 block rounded-md border border-border p-3 text-sm">
      <span className="font-medium">Finish your profile.</span>{" "}
      <span className="text-muted">Add your name and skills so people can find you and you get matched.</span>
    </Link>
  );
}

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <Suspense fallback={<Header />}><NavWithCounts /></Suspense>
      <RowKeys />
      <div className="mx-auto max-w-page px-4 sm:px-6">
        <Suspense><SuspendedNotice /></Suspense>
        <Suspense><ProfileNudge /></Suspense>
        {/* Room at the bottom for the phone tab bar */}
        <main className="pt-8 pb-bar sm:pt-12 sm:pb-20">{children}</main>
      </div>
    </>
  );
}
