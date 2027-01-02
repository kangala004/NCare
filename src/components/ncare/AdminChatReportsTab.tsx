import { useEffect, useState } from 'react';
import { signInWithPopup, type User } from 'firebase/auth';
import {
  CheckCircle2,
  Flag,
  Loader2,
  ShieldCheck,
  X,
} from 'lucide-react';
import { auth, googleProvider } from '../../firebase';
import type {
  Language,
  ListingChatMessage,
  ListingChatReport,
} from '../../types';
import {
  markChatReportReviewed,
  subscribeChatReportsForAdmin,
  subscribeListingChatMessages,
} from '../../utils/listingChatSync';

interface AdminChatReportsTabProps {
  language: Language;
}

const ADMIN_EMAIL = 'mr.kangala004@gmail.com';

export function AdminChatReportsTab({ language }: AdminChatReportsTabProps) {
  const te = language === 'te';
  const [fbUser, setFbUser] = useState<User | null>(auth.currentUser);
  const [reports, setReports] = useState<ListingChatReport[]>([]);
  const [loading, setLoading] = useState(false);
  const [viewReport, setViewReport] = useState<ListingChatReport | null>(null);
  const [chatMsgs, setChatMsgs] = useState<ListingChatMessage[]>([]);

  useEffect(() => {
    const unsub = auth.onAuthStateChanged((u) => setFbUser(u));
    return () => unsub();
  }, []);

  const isFirebaseAdmin =
    Boolean(fbUser) &&
    fbUser?.emailVerified === true &&
    fbUser?.email?.toLowerCase() === ADMIN_EMAIL;

  useEffect(() => {
    if (!isFirebaseAdmin) {
      setReports([]);
      return;
    }
    setLoading(true);
    const unsub = subscribeChatReportsForAdmin(
      (list) => {
        setReports(list);
        setLoading(false);
      },
      () => setLoading(false)
    );
    return () => unsub();
  }, [isFirebaseAdmin]);

  useEffect(() => {
    if (!viewReport) {
      setChatMsgs([]);
      return;
    }
    const unsub = subscribeListingChatMessages(viewReport.chatId, setChatMsgs);
    return () => unsub();
  }, [viewReport]);

  if (!isFirebaseAdmin) {
    return (
      <div className="rounded-2xl border border-[#EAE0C8] bg-white p-5 text-center shadow-xs">
        <ShieldCheck className="mx-auto h-9 w-9 text-[#0B4D2E]" />
        <p className="mt-2 text-[14px] font-extrabold text-[#0B4D2E]">
          {te ? 'నిర్వాహక ఖాతాతో సైన్ ఇన్ చేయండి' : 'Sign in with Admin Account'}
        </p>
        <button
          type="button"
          onClick={() => void signInWithPopup(auth, googleProvider)}
          className="mt-3 min-h-[42px] rounded-xl bg-[#F97316] px-4 text-[12.5px] font-extrabold text-white"
        >
          {te ? 'సైన్ ఇన్ చేయండి' : 'Sign In'}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {loading ? (
        <div className="flex items-center justify-center rounded-2xl bg-white py-10 shadow-xs">
          <Loader2 className="h-5 w-5 animate-spin text-[#0B4D2E]" />
        </div>
      ) : reports.length === 0 ? (
        <div className="rounded-2xl border border-[#EAE0C8] bg-white p-6 text-center shadow-xs">
          <Flag className="mx-auto h-7 w-7 text-[#9CA3AF]" />
          <p className="mt-2 text-[12.5px] font-bold text-[#4B5C50]">
            {te ? 'చాట్ ఫిర్యాదులు లేవు.' : 'No chat reports.'}
          </p>
        </div>
      ) : (
        reports.map((rep) => (
          <div
            key={rep.id}
            className="space-y-2 rounded-2xl border border-[#EAE0C8] bg-white p-3.5 shadow-xs"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[13.5px] font-extrabold text-[#0B4D2E]">
                  {rep.reportedUserName}
                </p>
                <p className="text-[11px] font-semibold text-[#4B5C50]">
                  {rep.createdAtDate}
                </p>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                  rep.status === 'reviewed'
                    ? 'bg-[#ECFDF5] text-[#0B4D2E]'
                    : 'bg-[#FEF2F2] text-[#B91C1C]'
                }`}
              >
                {rep.status === 'reviewed'
                  ? te
                    ? 'పరిశీలించబడింది'
                    : 'Reviewed'
                  : te
                    ? 'కొత్త ఫిర్యాదు'
                    : 'Open'}
              </span>
            </div>
            <p className="rounded-xl bg-[#FFFDF0] px-2.5 py-1.5 text-[12px] font-semibold text-[#1A1F1C]">
              {rep.reason}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setViewReport(rep)}
                className="min-h-[36px] rounded-xl border border-[#0B4D2E] bg-white text-[11.5px] font-extrabold text-[#0B4D2E]"
              >
                {te ? 'చాట్ చూడండి' : 'View Chat'}
              </button>
              {rep.status === 'open' && (
                <button
                  type="button"
                  onClick={() => void markChatReportReviewed(rep.id)}
                  className="inline-flex min-h-[36px] items-center justify-center gap-1 rounded-xl bg-[#0B4D2E] text-[11.5px] font-extrabold text-white"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>{te ? 'పరిశీలించబడింది' : 'Mark Reviewed'}</span>
                </button>
              )}
            </div>
          </div>
        ))
      )}

      {viewReport && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center">
          <div className="max-h-[85dvh] w-full max-w-[430px] overflow-y-auto rounded-t-3xl bg-[#FFFDF0] p-4 sm:rounded-3xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-[15px] font-extrabold text-[#0B4D2E]">
                {te ? 'రిపోర్ట్ చేసిన చాట్' : 'Reported Chat History'}
              </h3>
              <button
                type="button"
                onClick={() => setViewReport(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#EAE0C8] bg-white text-[#0B4D2E]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2">
              {chatMsgs.length === 0 ? (
                <p className="py-6 text-center text-[12px] font-bold text-[#6B7280]">
                  {te ? 'సందేశాలు లేవు.' : 'No messages.'}
                </p>
              ) : (
                chatMsgs.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-xl border border-[#EAE0C8] bg-white p-2.5 text-[12px]"
                  >
                    <p className="text-[10px] font-extrabold text-[#4B5C50]">
                      {m.senderUid.slice(0, 8)} · {m.msgType}
                      {m.hiddenForUids.length > 0
                        ? te
                          ? ' (వినియోగదారు తొలగించారు)'
                          : ' (hidden by user)'
                        : ''}
                    </p>
                    {m.msgType === 'photo' && m.mediaDataUrl && (
                      <img src={m.mediaDataUrl} alt="" className="mt-1 max-h-40 rounded-lg" />
                    )}
                    {m.msgType === 'voice' && m.mediaDataUrl && (
                      <audio controls src={m.mediaDataUrl} className="mt-1 h-8 w-full" />
                    )}
                    <p className="mt-0.5 font-semibold text-[#1A1F1C]">{m.text}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
