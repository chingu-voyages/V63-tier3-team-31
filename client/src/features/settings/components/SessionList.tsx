import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Monitor, Smartphone } from "lucide-react";
import { showApiError, showMessage } from "@/lib/showMessage";
import { listSessions, revokeOtherSessions, revokeSession, type AccountSession } from "../services/accountService";
import { SESSIONS_KEY } from "../queryKeys";
import SettingsCard from "./SettingsCard";

const MOBILE_SYSTEMS = new Set(["iOS", "Android"]);

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

function deviceName(session: AccountSession) {
  return `${session.browser} on ${session.os}`;
}

export default function SessionList() {
  const queryClient = useQueryClient();
  const sessionsQuery = useQuery({ queryKey: SESSIONS_KEY, queryFn: listSessions });
  const refresh = () => queryClient.invalidateQueries({ queryKey: SESSIONS_KEY });

  const revokeOne = useMutation({
    mutationFn: (session: AccountSession) => revokeSession(session.id),
    onSuccess: (_data, session) => showMessage("success", `Signed out ${deviceName(session)}`),
    onError: (error) => showApiError(error),
    onSettled: refresh,
  });

  const revokeAll = useMutation({
    mutationFn: revokeOtherSessions,
    onSuccess: () => showMessage("success", "Signed out of all other devices"),
    onError: (error) => showApiError(error),
    onSettled: refresh,
  });

  const sessions = sessionsQuery.data ?? [];
  const hasOthers = sessions.some((session) => !session.current);

  return (
    <SettingsCard title="Where you're signed in" description="Sessions end after 7 days without activity.">
      {sessionsQuery.isPending ? (
        <p className="text-sm text-slate-500">Loading your sessions…</p>
      ) : sessionsQuery.isError ? (
        <p className="text-sm text-red-600">Couldn't load your sessions. Please try again.</p>
      ) : (
        <>
          <ul className="divide-y divide-border rounded-xl border border-border">
            {sessions.map((session) => {
              const name = deviceName(session);
              const Icon = MOBILE_SYSTEMS.has(session.os) ? Smartphone : Monitor;
              return (
                <li key={session.id} aria-label={name} className="flex items-center gap-3 px-4 py-3">
                  <Icon className="size-5 shrink-0 text-slate-500" />
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-slate-900">
                      {name}
                      {session.current && (
                        <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700">
                          This device
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-slate-500">
                      Last active {dateFormat.format(new Date(session.lastActiveAt))} · Signed in{" "}
                      {dateFormat.format(new Date(session.createdAt))}
                    </p>
                  </div>
                  {!session.current && (
                    <button
                      type="button"
                      aria-label={`Sign out ${name}`}
                      disabled={revokeOne.isPending}
                      onClick={() => revokeOne.mutate(session)}
                      className="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-60"
                    >
                      Sign out
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
          {hasOthers && (
            <button
              type="button"
              disabled={revokeAll.isPending}
              onClick={() => revokeAll.mutate()}
              className="mt-4 inline-flex h-10 items-center rounded-lg border border-slate-300 px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              Sign out of all other devices
            </button>
          )}
        </>
      )}
    </SettingsCard>
  );
}
