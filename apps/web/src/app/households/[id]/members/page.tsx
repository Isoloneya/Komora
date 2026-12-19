'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { Check, Copy, Link2, Shield, Trash2, UserMinus, Users } from 'lucide-react';
import { HouseholdShell } from '@/components/HouseholdShell';
import { useAuth } from '@/lib/hooks/useAuth';
import { useMembers } from '@/lib/hooks/useMembers';

export default function MembersPage() {
  const params = useParams<{ id: string }>();
  const householdId = params?.id ?? '';

  const { user } = useAuth();
  const {
    members,
    invites,
    isOwner,
    loading,
    error,
    createInvite,
    removeMember,
    revokeInvite,
  } = useMembers(householdId);

  const [actionError, setActionError] = useState<string | null>(null);
  const [creatingInvite, setCreatingInvite] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const origin =
    typeof window !== 'undefined'
      ? window.location.origin
      : process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000';

  const handleCreateInvite = async () => {
    setActionError(null);
    setCreatingInvite(true);
    const { error: err } = await createInvite();
    setCreatingInvite(false);
    if (err) setActionError(err);
  };

  const handleCopy = async (id: string, token: string) => {
    const url = `${origin}/invite/${token}`;
    await navigator.clipboard.writeText(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleRemoveMember = async (userId: string, label: string) => {
    if (!window.confirm(`Видалити учасника ${label} з домогосподарства?`)) return;
    setActionError(null);
    const err = await removeMember(userId);
    if (err) setActionError(err);
  };

  return (
    <HouseholdShell householdId={householdId}>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Учасники та запрошення</h1>
          <p className="mt-1 text-sm text-slate-500">
            Запрошуйте співмешканців за посиланням. Керування учасниками доступне власнику.
          </p>
        </div>

        {isOwner && (
          <button
            type="button"
            onClick={handleCreateInvite}
            disabled={creatingInvite}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            <Link2 className="h-4 w-4" />
            {creatingInvite ? 'Генерація...' : 'Створити посилання-запрошення'}
          </button>
        )}
      </div>

      {(error || actionError) && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error || actionError}
        </div>
      )}

      {/* Список учасників */}
      <section className="mb-8">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-700">
          <Users className="h-4 w-4" />
          Учасники ({members.length})
        </h2>

        {loading ? (
          <div className="h-24 animate-pulse rounded-2xl bg-white" />
        ) : (
          <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white shadow-sm">
            {members.map((member) => {
              const label =
                member.profile?.full_name || member.profile?.email || member.user_id.slice(0, 8);
              const isSelf = member.user_id === user?.id;

              return (
                <li
                  key={member.user_id}
                  className="flex items-center justify-between gap-3 px-5 py-4"
                >
                  <div>
                    <p className="font-medium text-slate-900">
                      {label} {isSelf && <span className="text-xs text-slate-400">(Ви)</span>}
                    </p>
                    {member.profile?.email && (
                      <p className="text-xs text-slate-500">{member.profile.email}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        member.role === 'owner'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      <Shield className="h-3 w-3" />
                      {member.role === 'owner' ? 'Власник' : 'Учасник'}
                    </span>

                    {/* Видалення учасників доступне лише owner (AC-12) */}
                    {isOwner && !isSelf && (
                      <button
                        type="button"
                        onClick={() => handleRemoveMember(member.user_id, label)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        title="Видалити учасника"
                        aria-label={`Видалити ${label}`}
                      >
                        <UserMinus className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Активні запрошення (лише для owner, AC-12) */}
      {isOwner && (
        <section>
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-700">
            <Link2 className="h-4 w-4" />
            Посилання-запрошення ({invites.length})
          </h2>

          {invites.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
              Активних запрошень ще немає. Натисніть «Створити посилання-запрошення» вище.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white shadow-sm">
              {invites.map((invite) => {
                const inviteUrl = `${origin}/invite/${invite.token}`;
                const expired = new Date(invite.expires_at).getTime() < Date.now();

                return (
                  <li
                    key={invite.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-mono text-xs text-slate-700">{inviteUrl}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {expired
                          ? 'Строк дії минув'
                          : `Дійсне до ${new Date(invite.expires_at).toLocaleDateString('uk-UA')}`}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleCopy(invite.id, invite.token)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        {copiedId === invite.id ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                            Скопійовано
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            Копіювати
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => revokeInvite(invite.id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        title="Відкликати запрошення"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
    </HouseholdShell>
  );
}
