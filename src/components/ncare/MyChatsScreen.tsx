import { useEffect, useState } from 'react';
import { ArrowLeft, MessageSquare } from 'lucide-react';
import type { Language, ListingChatThread } from '../../types';
import { subscribeMyListingChats } from '../../utils/listingChatSync';
import { VerifiedSellerBadge } from './VerifiedSellerBadge';

interface MyChatsScreenProps {
  uid?: string;
  language: Language;
  onBack: () => void;
  onOpenLogin: () => void;
  onOpenChat: (thread: ListingChatThread) => void;
}

function formatShortTime(ms: number): string {
  if (!ms) return '';
  try {
    const d = new Date(ms);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function MyChatsScreen({
  uid,
  language,
  onBack,
  onOpenLogin,
  onOpenChat,
}: MyChatsScreenProps) {
  const te = language === 'te';
  const [threads, setThreads] = useState<ListingChatThread[]>([]);

  useEffect(() => {
    if (!uid) {
      setThreads([]);
      return;
    }
    const unsub = subscribeMyListingChats(uid, (list) => setThreads(list));
    return () => unsub();
  }, [uid]);

  return (
    <div className="min-h-screen bg-[#FFFDF0] pb-28">
      <header className="sticky top-0 z-30 flex items-center gap-2.5 border-b border-[#EAE0C8] bg-[#FFFDF0]/95 px-3.5 py-3 backdrop-blur-md">
        <button
          type="button"
          onClick={onBack}
          aria-label={te ? 'వెనుకకు' : 'Back'}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#EAE0C8] bg-white text-[#0B4D2E] shadow-xs"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="truncate text-[18px] font-extrabold text-[#0B4D2E]">
          {te ? 'నా చాట్‌లు' : 'My Chats'}
        </h1>
      </header>

      <div className="space-y-2.5 px-3.5 pt-3">
        {!uid ? (
          <div className="rounded-2xl border border-[#EAE0C8] bg-white p-6 text-center shadow-xs">
            <MessageSquare className="mx-auto h-9 w-9 text-[#0B4D2E]" />
            <p className="mt-2 text-[14px] font-extrabold text-[#0B4D2E]">
              {te ? 'మీ చాట్‌లు చూడటానికి లాగిన్ చేయండి' : 'Login to view your chats'}
            </p>
            <button
              type="button"
              onClick={onOpenLogin}
              className="mt-3 min-h-[44px] rounded-xl bg-[#F97316] px-5 text-[13.5px] font-extrabold text-white"
            >
              {te ? 'లాగిన్ చేయండి' : 'Login'}
            </button>
          </div>
        ) : threads.length === 0 ? (
          <div className="rounded-2xl border border-[#EAE0C8] bg-white p-6 text-center shadow-xs">
            <MessageSquare className="mx-auto h-8 w-8 text-[#9CA3AF]" />
            <p className="mt-2 text-[13px] font-bold text-[#4B5C50]">
              {te ? 'ఇంకా చాట్‌లు లేవు.' : 'No chats yet.'}
            </p>
          </div>
        ) : (
          threads.map((t) => {
            const isBuyer = t.buyerUid === uid;
            const otherName = isBuyer ? t.sellerName : t.buyerName;
            const unread = isBuyer ? t.unreadByBuyer : t.unreadBySeller;
            const preview =
              t.lastMessageText === 'This item is sold out.'
                ? te
                  ? 'ఈ వస్తువు అమ్ముడైంది.'
                  : 'This item is sold out.'
                : t.lastMessageText === 'Photo'
                  ? te
                    ? 'ఫోటో'
                    : 'Photo'
                  : t.lastMessageText === 'Voice note'
                    ? te
                      ? 'వాయిస్ నోట్'
                      : 'Voice note'
                    : t.lastMessageText || (te ? 'చాట్ ప్రారంభించండి' : 'Start chatting');

            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onOpenChat(t)}
                className="flex w-full items-center gap-3 rounded-2xl border border-[#EAE0C8] bg-white p-3 text-left shadow-xs active:scale-[0.99]"
              >
                <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-[#F4EFE0]">
                  <img
                    src={t.adPhoto}
                    alt={te ? t.adTitleTe : t.adTitleEn || t.adTitleTe}
                    className="h-full w-full object-cover"
                  />
                  {t.adStatus === 'sold' && (
                    <span className="absolute inset-x-0 bottom-0 bg-[#DC2626] text-center text-[8px] font-extrabold text-white">
                      {te ? 'అమ్ముడైంది' : 'SOLD'}
                    </span>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-1">
                      <p className="truncate text-[13.5px] font-extrabold text-[#0B4D2E]">
                        {otherName}
                      </p>
                      {isBuyer && t.sellerVerified && (
                        <VerifiedSellerBadge verified language={language} size="xs" />
                      )}
                    </div>
                    <span className="shrink-0 text-[10px] font-semibold text-[#6B7280]">
                      {formatShortTime(t.lastMessageAtMs)}
                    </span>
                  </div>
                  <p className="truncate text-[11px] font-bold text-[#4B5C50]">
                    {te ? t.adTitleTe : t.adTitleEn || t.adTitleTe}
                  </p>
                  <div className="mt-0.5 flex items-center justify-between gap-2">
                    <p className="truncate text-[11.5px] font-semibold text-[#6B7280]">
                      {preview}
                    </p>
                    {unread > 0 && (
                      <span className="flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full bg-[#F97316] px-1.5 text-[10px] font-extrabold text-white">
                        {unread}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
