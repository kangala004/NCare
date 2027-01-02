import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Ban,
  Camera,
  Flag,
  Mic,
  ReceiptText,
  Send,
  ShieldAlert,
  Square,
  Trash2,
} from 'lucide-react';
import type {
  FarmerProfile,
  Language,
  ListingChatMessage,
  ListingChatThread,
  MarketAd,
} from '../../types';
import {
  compressChatPhotoFile,
  markListingChatRead,
  reportListingChat,
  sendListingChatMessage,
  softDeleteListingMessage,
  subscribeListingChatMessages,
  subscribeListingChatThread,
  toggleBlockChatUser,
} from '../../utils/listingChatSync';
import { DealReceiptRequestModal } from './DealReceiptRequestModal';
import { VerifiedSellerBadge } from './VerifiedSellerBadge';

interface ListingChatScreenProps {
  chatId: string;
  initialThread?: ListingChatThread | null;
  adForReceipt?: MarketAd | null;
  currentUid: string;
  farmerProfile?: FarmerProfile;
  language: Language;
  onBack: () => void;
}

const READY_MESSAGES = {
  en: [
    'Is this available?',
    'What is final price?',
    'Where is your village?',
    'Can you deliver?',
  ],
  te: [
    'ఇది అందుబాటులో ఉందా?',
    'చివరి ధర ఎంత?',
    'మీ గ్రామం ఎక్కడ?',
    'డెలివరీ చేయగలరా?',
  ],
};

function formatTime(ms: number): string {
  if (!ms) return '';
  try {
    return new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function ListingChatScreen({
  chatId,
  initialThread = null,
  adForReceipt = null,
  currentUid,
  farmerProfile,
  language,
  onBack,
}: ListingChatScreenProps) {
  const te = language === 'te';
  const [thread, setThread] = useState<ListingChatThread | null>(initialThread);
  const [messages, setMessages] = useState<ListingChatMessage[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordSec, setRecordSec] = useState(0);
  const [toast, setToast] = useState('');
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [showReceiptModal, setShowReceiptModal] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const recordStartRef = useRef<number>(0);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 3000);
  };

  useEffect(() => {
    const unsubThread = subscribeListingChatThread(chatId, (t) => {
      if (t) {
        setThread(t);
        void markListingChatRead(t, currentUid);
      }
    });
    const unsubMsgs = subscribeListingChatMessages(chatId, setMessages);
    return () => {
      unsubThread();
      unsubMsgs();
    };
  }, [chatId, currentUid]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  useEffect(() => {
    return () => {
      if (recordTimerRef.current) window.clearInterval(recordTimerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  const isBuyer = thread?.buyerUid === currentUid;
  const otherName = thread
    ? isBuyer
      ? thread.sellerName
      : thread.buyerName
    : '';
  const showVerifiedOnOther = Boolean(thread && isBuyer && thread.sellerVerified);
  const myName = farmerProfile?.name || (isBuyer ? thread?.buyerName : thread?.sellerName) || '';
  const isSold = thread?.adStatus === 'sold';
  const isBlocked = Boolean(thread && thread.blockedByUids.length > 0);
  const iBlocked = Boolean(thread && thread.blockedByUids.includes(currentUid));

  const visibleMessages = messages.filter((m) => !m.hiddenForUids.includes(currentUid));

  const handleSendText = async (overrideText?: string) => {
    if (!thread) return;
    const msg = (overrideText ?? text).trim();
    if (!msg) return;
    setSending(true);
    try {
      await sendListingChatMessage({
        thread,
        senderUid: currentUid,
        senderName: myName,
        msgType: 'text',
        text: msg,
      });
      if (!overrideText) setText('');
    } catch {
      showToast(te ? 'సందేశం పంపడం విఫలమైంది.' : 'Could not send message.');
    } finally {
      setSending(false);
    }
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (!file || !thread) return;
    setSending(true);
    try {
      const dataUrl = await compressChatPhotoFile(file);
      await sendListingChatMessage({
        thread,
        senderUid: currentUid,
        senderName: myName,
        msgType: 'photo',
        text: te ? 'ఫోటో' : 'Photo',
        mediaDataUrl: dataUrl,
      });
    } catch {
      showToast(
        te
          ? 'ఫోటో పంపడం విఫలమైంది. చిన్న ఫోటో ఎంచుకోండి.'
          : 'Could not send photo. Try a smaller image.'
      );
    } finally {
      setSending(false);
    }
  };

  const startVoiceRecord = async () => {
    if (!thread || recording) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      showToast(
        te
          ? 'ఈ పరికరంలో వాయిస్ రికార్డింగ్ అందుబాటులో లేదు.'
          : 'Voice recording is not supported on this device.'
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      recordChunksRef.current = [];
      recordStartRef.current = Date.now();
      setRecordSec(0);
      setRecording(true);
      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordChunksRef.current.push(ev.data);
      };
      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        if (recordTimerRef.current) window.clearInterval(recordTimerRef.current);
        setRecording(false);
        const durationSec = Math.max(1, Math.round((Date.now() - recordStartRef.current) / 1000));
        const blob = new Blob(recordChunksRef.current, { type: mr.mimeType || 'audio/webm' });
        if (blob.size === 0) return;
        const reader = new FileReader();
        reader.onload = async () => {
          const dataUrl = String(reader.result || '');
          if (dataUrl.length > 350000) {
            showToast(
              te
                ? 'వాయిస్ నోట్ చాలా పెద్దదిగా ఉంది. చిన్న రికార్డింగ్ పంపండి.'
                : 'Voice note is too long. Please record a shorter clip.'
            );
            return;
          }
          setSending(true);
          try {
            await sendListingChatMessage({
              thread,
              senderUid: currentUid,
              senderName: myName,
              msgType: 'voice',
              text: te ? 'వాయిస్ నోట్' : 'Voice note',
              mediaDataUrl: dataUrl,
              audioDurationSec: durationSec,
            });
          } catch {
            showToast(te ? 'వాయిస్ నోట్ పంపడం విఫలమైంది.' : 'Could not send voice note.');
          } finally {
            setSending(false);
          }
        };
        reader.readAsDataURL(blob);
      };
      mediaRecorderRef.current = mr;
      mr.start();
      recordTimerRef.current = window.setInterval(() => {
        const secs = Math.floor((Date.now() - recordStartRef.current) / 1000);
        setRecordSec(secs);
        if (secs >= 20 && mr.state === 'recording') {
          mr.stop();
        }
      }, 400);
    } catch {
      setRecording(false);
      showToast(
        te
          ? 'మైక్రోఫోన్ అనుమతి ఇవ్వండి.'
          : 'Please allow microphone access.'
      );
    }
  };

  const stopVoiceRecord = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
  };

  const handleToggleBlock = async () => {
    if (!thread) return;
    try {
      const nowBlocked = await toggleBlockChatUser(thread, currentUid);
      showToast(
        nowBlocked
          ? te
            ? 'వినియోగదారు బ్లాక్ చేయబడ్డారు.'
            : 'User blocked.'
          : te
            ? 'బ్లాక్ తొలగించబడింది.'
            : 'User unblocked.'
      );
    } catch {
      showToast(te ? 'చర్య విఫలమైంది.' : 'Action failed.');
    }
  };

  const handleSubmitReport = async () => {
    if (!thread || reportReason.trim().length < 3) return;
    try {
      await reportListingChat(thread, currentUid, reportReason);
      setShowReportModal(false);
      setReportReason('');
      showToast(
        te
          ? 'ఫిర్యాదు నిర్వాహకులకు పంపబడింది.'
          : 'Report submitted to Admin.'
      );
    } catch {
      showToast(te ? 'ఫిర్యాదు పంపడం విఫలమైంది.' : 'Could not submit report.');
    }
  };

  const handleSoftDelete = async (msgId: string) => {
    try {
      await softDeleteListingMessage(chatId, msgId, currentUid);
    } catch {
      showToast(te ? 'తొలగింపు విఫలమైంది.' : 'Could not delete message.');
    }
  };

  const adObjForModal: MarketAd | null =
    adForReceipt ||
    (thread
      ? {
          id: thread.adId,
          titleTe: thread.adTitleTe,
          titleEn: thread.adTitleEn,
          category: 'nattu-kodi',
          badge: 'Healthy',
          price: thread.adPrice,
          priceUnit: 'piece',
          age: '',
          weight: '',
          quantity: 1,
          village: '',
          mandal: '',
          distanceKm: 0,
          descriptionTe: '',
          descriptionEn: '',
          photos: [thread.adPhoto],
          ownerName: thread.sellerName,
          ownerPhone: '',
          ownerVillage: '',
          ownerTotalAds: 1,
          status: thread.adStatus,
          isMine: thread.sellerUid === currentUid,
          ownerUid: thread.sellerUid,
          createdAt: '',
        }
      : null);

  return (
    <div className="flex min-h-screen flex-col bg-[#FFFDF0] pb-[calc(64px+env(safe-area-inset-bottom,0px))]">
      {/* Sticky Header with Ad Photo, Title, Price & Actions */}
      <header className="sticky top-0 z-30 border-b border-[#EAE0C8] bg-[#FFFDF0]/95 px-3 py-2.5 backdrop-blur-md">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={onBack}
              aria-label={te ? 'వెనుకకు' : 'Back'}
              className="flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-full border border-[#EAE0C8] bg-white text-[#0B4D2E]"
            >
              <ArrowLeft className="h-4.5 w-4.5" />
            </button>
            {thread && (
              <img
                src={thread.adPhoto}
                alt={te ? thread.adTitleTe : thread.adTitleEn || thread.adTitleTe}
                className="h-10 w-10 shrink-0 rounded-xl object-cover bg-[#F4EFE0]"
              />
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-1">
                <p className="truncate text-[13px] font-extrabold text-[#0B4D2E]">
                  {otherName || (te ? 'చాట్' : 'Chat')}
                </p>
                {showVerifiedOnOther && (
                  <VerifiedSellerBadge verified language={language} size="xs" />
                )}
              </div>
              {thread && (
                <p className="truncate text-[10.5px] font-bold text-[#4B5C50]">
                  {te ? thread.adTitleTe : thread.adTitleEn || thread.adTitleTe} ·{' '}
                  <span className="text-[#F97316]">
                    ₹{thread.adPrice.toLocaleString('en-IN')}
                  </span>
                </p>
              )}
            </div>
          </div>

          {thread && (
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => void handleToggleBlock()}
                title={iBlocked ? (te ? 'అన్‌బ్లాక్' : 'Unblock') : te ? 'బ్లాక్' : 'Block'}
                className={`flex h-8 w-8 items-center justify-center rounded-full border ${
                  iBlocked
                    ? 'border-[#DC2626] bg-[#FEF2F2] text-[#DC2626]'
                    : 'border-[#EAE0C8] bg-white text-[#4B5C50]'
                }`}
              >
                <Ban className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setReportReason('');
                  setShowReportModal(true);
                }}
                title={te ? 'రిపోర్ట్' : 'Report'}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#EAE0C8] bg-white text-[#B91C1C]"
              >
                <Flag className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        {/* Safety Message Banner */}
        <div className="mt-2 flex items-start gap-1.5 rounded-xl border border-[#FDBA74] bg-[#FFF7ED] px-2.5 py-1.5 text-[10.5px] font-bold leading-snug text-[#9A3412]">
          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C2410C]" />
          <span>
            {te
              ? 'బహిరంగ ప్రదేశంలో కలవండి. చెల్లించే ముందు పక్షులను తనిఖీ చేయండి. అడ్వాన్స్ డబ్బు పంపకండి.'
              : 'Meet in a public place. Check birds before paying. Do not send advance payment.'}
          </span>
        </div>

        {/* Request Deal Receipt shortcut inside Chat */}
        {thread && isBuyer && !isSold && !isBlocked && (
          <button
            type="button"
            onClick={() => setShowReceiptModal(true)}
            className="mt-1.5 flex min-h-[34px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#0B4D2E] bg-white text-[11.5px] font-extrabold text-[#0B4D2E]"
          >
            <ReceiptText className="h-3.5 w-3.5" />
            <span>
              {te ? 'ఒప్పంద రసీదు అభ్యర్థించండి' : 'Request Deal Receipt'}
            </span>
          </button>
        )}
      </header>

      {/* Messages List */}
      <div className="flex-1 space-y-2.5 px-3 py-3">
        {visibleMessages.map((msg) => {
          if (msg.msgType === 'system') {
            return (
              <div key={msg.id} className="text-center">
                <span className="inline-block rounded-full border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-1 text-[11px] font-extrabold text-[#B91C1C]">
                  {te ? 'ఈ వస్తువు అమ్ముడైంది.' : 'This item is sold out.'}
                </span>
              </div>
            );
          }

          const mine = msg.senderUid === currentUid;
          return (
            <div
              key={msg.id}
              className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[82%] rounded-2xl px-3 py-2 shadow-xs ${
                  mine
                    ? 'bg-[#0B4D2E] text-white'
                    : 'border border-[#EAE0C8] bg-white text-[#1A1F1C]'
                }`}
              >
                {msg.msgType === 'photo' && msg.mediaDataUrl && (
                  <img
                    src={msg.mediaDataUrl}
                    alt={te ? 'చాట్ ఫోటో' : 'Chat photo'}
                    className="mb-1 max-h-56 rounded-xl object-cover"
                  />
                )}
                {msg.msgType === 'voice' && msg.mediaDataUrl && (
                  <div className="min-w-[180px] space-y-1">
                    <audio controls src={msg.mediaDataUrl} className="h-9 w-full" />
                    <p
                      className={`text-[10px] font-bold ${
                        mine ? 'text-white/80' : 'text-[#4B5C50]'
                      }`}
                    >
                      {te ? 'వాయిస్ నోట్' : 'Voice note'}
                      {msg.audioDurationSec ? ` · ${msg.audioDurationSec}s` : ''}
                    </p>
                  </div>
                )}
                {msg.msgType === 'text' && (
                  <p className="whitespace-pre-wrap break-words text-[13px] font-semibold">
                    {msg.text}
                  </p>
                )}
              </div>
              <div className="mt-0.5 flex items-center gap-1.5 px-1 text-[9.5px] font-semibold text-[#6B7280]">
                <span>{formatTime(msg.createdAtMs)}</span>
                <button
                  type="button"
                  onClick={() => void handleSoftDelete(msg.id)}
                  aria-label={te ? 'నా కోసం తొలగించు' : 'Delete for me'}
                  className="text-[#9CA3AF] hover:text-[#B91C1C]"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      {toast && (
        <div className="mx-3 mb-2 rounded-xl bg-[#0B4D2E] px-3 py-1.5 text-center text-[11.5px] font-bold text-[#FFFDF0]">
          {toast}
        </div>
      )}

      {/* Ready Messages & Input Bar */}
      <div className="sticky bottom-[calc(64px+env(safe-area-inset-bottom,0px))] border-t border-[#EAE0C8] bg-[#FFFDF0] px-3 py-2">
        {isSold ? (
          <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2.5 text-center text-[12px] font-extrabold text-[#B91C1C]">
            {te ? 'ఈ వస్తువు అమ్ముడైంది.' : 'This item is sold out.'}
          </div>
        ) : isBlocked ? (
          <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2.5 text-center text-[12px] font-extrabold text-[#B91C1C]">
            {iBlocked
              ? te
                ? 'మీరు ఈ వినియోగదారుని బ్లాక్ చేశారు.'
                : 'You blocked this user.'
              : te
                ? 'ఈ చాట్ తాత్కాలికంగా బ్లాక్ చేయబడింది.'
                : 'This chat is blocked.'}
          </div>
        ) : (
          <div className="space-y-2">
            {/* Quick Ready Chips */}
            <div className="flex gap-1.5 overflow-x-auto pb-0.5">
              {(te ? READY_MESSAGES.te : READY_MESSAGES.en).map((chip) => (
                <button
                  key={chip}
                  type="button"
                  disabled={sending}
                  onClick={() => void handleSendText(chip)}
                  className="shrink-0 rounded-full border border-[#0B4D2E]/30 bg-white px-3 py-1 text-[11px] font-bold text-[#0B4D2E]"
                >
                  {chip}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handlePhotoChange(e)}
                className="hidden"
              />
              <button
                type="button"
                disabled={sending || recording}
                onClick={() => fileInputRef.current?.click()}
                aria-label={te ? 'ఫోటో పంపండి' : 'Send photo'}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#EAE0C8] bg-white text-[#0B4D2E]"
              >
                <Camera className="h-4.5 w-4.5" />
              </button>

              {recording ? (
                <button
                  type="button"
                  onClick={stopVoiceRecord}
                  className="flex h-10 shrink-0 items-center gap-1 rounded-full bg-[#DC2626] px-3 text-[11.5px] font-extrabold text-white"
                >
                  <Square className="h-3.5 w-3.5 fill-white" />
                  <span className="tabular-nums">{recordSec}s</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={sending}
                  onClick={() => void startVoiceRecord()}
                  aria-label={te ? 'వాయిస్ నోట్' : 'Voice note'}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#EAE0C8] bg-white text-[#F97316]"
                >
                  <Mic className="h-4.5 w-4.5" />
                </button>
              )}

              <input
                type="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSendText();
                  }
                }}
                placeholder={te ? 'సందేశం రాయండి...' : 'Type a message...'}
                className="min-h-[40px] flex-1 rounded-full border border-[#D7CCB0] bg-white px-3.5 text-[13px] font-semibold text-[#1A1F1C] focus:border-[#0B4D2E] focus:outline-none"
              />

              <button
                type="button"
                disabled={sending || !text.trim()}
                onClick={() => void handleSendText()}
                aria-label={te ? 'పంపు' : 'Send'}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F97316] text-white shadow-xs disabled:opacity-50"
              >
                <Send className="h-4.5 w-4.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Report Modal */}
      {showReportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-[380px] space-y-3 rounded-3xl bg-[#FFFDF0] p-4 shadow-xl">
            <h3 className="text-[15px] font-extrabold text-[#0B4D2E]">
              {te ? 'వినియోగదారుని రిపోర్ట్ చేయండి' : 'Report User'}
            </h3>
            <textarea
              rows={3}
              maxLength={300}
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              placeholder={
                te
                  ? 'దయచేసి కారణాన్ని టైప్ చేయండి...'
                  : 'Type reason for reporting this user...'
              }
              className="w-full rounded-xl border border-[#D7CCB0] bg-white p-2.5 text-[12.5px] font-semibold text-[#1A1F1C]"
            />
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setShowReportModal(false)}
                className="min-h-[40px] rounded-xl border border-[#EAE0C8] bg-white text-[12px] font-extrabold text-[#4B5C50]"
              >
                {te ? 'రద్దు' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => void handleSubmitReport()}
                className="min-h-[40px] rounded-xl bg-[#B91C1C] text-[12px] font-extrabold text-white"
              >
                {te ? 'రిపోర్ట్ పంపు' : 'Submit Report'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Request Deal Receipt inside Chat */}
      {showReceiptModal && adObjForModal && (
        <DealReceiptRequestModal
          ad={adObjForModal}
          buyerUid={currentUid}
          farmerProfile={farmerProfile}
          language={language}
          onClose={() => setShowReceiptModal(false)}
          onSubmitted={() => {
            setShowReceiptModal(false);
            showToast(
              te
                ? 'రసీదు అభ్యర్థన విక్రేతకు పంపబడింది.'
                : 'Receipt request sent to seller.'
            );
          }}
        />
      )}
    </div>
  );
}
