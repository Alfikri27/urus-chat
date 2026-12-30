'use client';

import { useMemo, useState } from 'react';
import type { WaSession } from '@/lib/types';
import { formatWibConnectedSince, getInitials } from '@/lib/mock-data';

function last4(phone: string) {
  const digits = String(phone || '').replace(/\D/g, '');
  return digits.slice(-4) || '----';
}

function AccountCard({
  session,
  onConnect,
}: {
  session: WaSession;
  onConnect: (id: string) => void;
}) {
  const connected = session.status === 'connected';
  const displayName = session.profileName || session.name || 'WhatsApp';
  const [photoFailed, setPhotoFailed] = useState(false);
  const showPhoto = Boolean(session.profilePicUrl) && !photoFailed;

  return (
    <div
      data-testid={`wa-account-card-${session.id}`}
      className={`w-full min-w-0 rounded-[12px] border p-[10px] ${
        connected ? 'border-[#BBF7D0] bg-[#F0FDF4]' : 'border-[#FCA5A5] bg-[#FEF2F2]'
      }`}
    >
      <div className="flex min-w-0 items-center gap-[10px]">
        {showPhoto ? (
          <img
            src={session.profilePicUrl || ''}
            alt={displayName}
            onError={() => setPhotoFailed(true)}
            className="h-9 w-9 shrink-0 rounded-full object-cover"
          />
        ) : (
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[16px] font-bold ${
              connected ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-[#FEE2E2] text-[#B91C1C]'
            }`}
          >
            {getInitials(displayName).slice(0, 1)}
          </div>
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-[2px] lg:flex-row lg:items-center lg:gap-5">
          <div className="flex min-w-0 items-center gap-1.5">
            <p className="truncate text-[13px] font-bold text-[#111827]">{displayName}</p>
            <span
              className={`shrink-0 rounded-full px-2 py-[3px] text-[10px] font-semibold ${
                connected ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-[#FEE2E2] text-[#B91C1C]'
              }`}
            >
              {connected ? 'Terhubung' : session.status === 'connecting' ? 'Menyambung' : 'Terputus'}
            </span>
          </div>
          <p className="truncate text-[11px] font-medium text-[#374151]">{session.phone || 'Nomor belum tersedia'}</p>
          <p className={`min-w-0 break-words text-[11px] ${connected ? 'text-[#4B5563]' : 'text-[#B91C1C]'}`}>
            {connected
              ? `Tersambung sejak ${
                  session.connectedSince ? formatWibConnectedSince(session.connectedSince) : '-'
                }`
              : session.status === 'connecting'
                ? 'Sedang menyambungkan ulang. Pesan belum bisa dikirim.'
                : 'Hubungkan ulang WhatsApp untuk menerima pesan.'}
          </p>
          {!connected && (session.lastError || session.lastDisconnectAt) && (
            <p className="min-w-0 break-words text-[11px] text-[#991B1B]" data-testid={`wa-disconnect-reason-${session.id}`}>
              {session.lastDisconnectAt ? `Putus ${formatWibConnectedSince(session.lastDisconnectAt)}` : 'Putus'}
              {session.lastDisconnectCode != null ? ` · kode ${session.lastDisconnectCode}` : ''}
              {session.lastError ? ` · ${session.lastError}` : ''}
              {session.needsRescan ? ' · perlu scan QR' : ''}
            </p>
          )}
        </div>
        {!connected && (
          <button
            type="button"
            onClick={() => onConnect(session.id)}
            className="ml-auto hidden shrink-0 rounded-lg bg-[#16A34A] px-3 py-[7px] text-[10px] font-semibold text-white lg:inline-flex"
          >
            Sambungkan
          </button>
        )}
      </div>
      {!connected && (
        <button
          type="button"
          onClick={() => onConnect(session.id)}
          className="mt-1.5 inline-flex rounded-lg bg-[#16A34A] px-3 py-[7px] text-[10px] font-semibold text-white lg:hidden"
        >
          Sambungkan
        </button>
      )}
    </div>
  );
}

export function WaAccountBanner({
  sessions,
  selectedSessionId,
  onSelectSession,
  onConnect,
}: {
  sessions: WaSession[];
  selectedSessionId: string;
  onSelectSession: (id: string) => void;
  onConnect: (id: string) => void;
}) {
  const list = sessions.length ? sessions : [];
  const visible = useMemo(() => {
    if (!selectedSessionId || selectedSessionId === 'all') return list;
    return list.filter((s) => s.id === selectedSessionId);
  }, [list, selectedSessionId]);

  if (!list.length) return null;

  return (
    <div className="w-full min-w-0 max-w-full shrink-0 overflow-x-hidden px-3 pt-3" data-testid="wa-account-banner">
      {list.length > 1 && (
        <div className="mb-2 flex max-w-full flex-wrap gap-1.5" data-testid="wa-account-chips">
          <button
            type="button"
            onClick={() => onSelectSession('all')}
            className={`rounded-full border px-[10px] py-[5px] text-[11px] font-medium ${
              selectedSessionId === 'all' || !selectedSessionId
                ? 'border-[#16A34A] bg-[#DCFCE7] text-[#15803D]'
                : 'border-[#E5E7EB] bg-white text-[#374151]'
            }`}
          >
            Semua nomor
          </button>
          {list.map((session) => {
            const active = selectedSessionId === session.id;
            const label = `${session.profileName || session.name} · ${last4(session.phone)}`;
            return (
              <button
                key={session.id}
                type="button"
                onClick={() => onSelectSession(session.id)}
                className={`rounded-full border px-[10px] py-[5px] text-[11px] font-medium ${
                  active ? 'border-[#16A34A] bg-[#DCFCE7] text-[#15803D]' : 'border-[#E5E7EB] bg-white text-[#374151]'
                }`}
              >
                ● {label}
              </button>
            );
          })}
        </div>
      )}
      <div className="flex flex-col gap-2">
        {(list.length > 1 && (!selectedSessionId || selectedSessionId === 'all') ? list : visible).map((session) => (
          <AccountCard key={session.id} session={session} onConnect={onConnect} />
        ))}
      </div>
    </div>
  );
}
