import {
  arrayUnion,
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../firebase';
import type {
  ListingChatMessage,
  ListingChatMessageType,
  ListingChatReport,
  ListingChatThread,
  MarketAd,
} from '../types';
import { getTodayISO } from './storage';

const CHATS_COL = 'listingChats';
const MESSAGES_SUB = 'messages';
const REPORTS_COL = 'listingChatReports';
const NOTIFS_COL = 'appNotifications';

export function buildListingChatId(adId: string, buyerUid: string): string {
  return `${adId}__${buyerUid}`;
}

function mapChatThread(id: string, d: Record<string, unknown>): ListingChatThread {
  return {
    id: String(d.id || id),
    adId: String(d.adId || ''),
    adTitleEn: String(d.adTitleEn || ''),
    adTitleTe: String(d.adTitleTe || ''),
    adPhoto: String(d.adPhoto || ''),
    adPrice: typeof d.adPrice === 'number' ? d.adPrice : 0,
    adStatus: d.adStatus === 'sold' ? 'sold' : 'active',
    buyerUid: String(d.buyerUid || ''),
    buyerName: String(d.buyerName || ''),
    sellerUid: String(d.sellerUid || ''),
    sellerName: String(d.sellerName || ''),
    sellerVerified: Boolean(d.sellerVerified),
    lastMessageText: String(d.lastMessageText || ''),
    lastMessageAtMs: typeof d.lastMessageAtMs === 'number' ? d.lastMessageAtMs : 0,
    lastSenderUid: String(d.lastSenderUid || ''),
    unreadByBuyer: typeof d.unreadByBuyer === 'number' ? d.unreadByBuyer : 0,
    unreadBySeller: typeof d.unreadBySeller === 'number' ? d.unreadBySeller : 0,
    blockedByUids: Array.isArray(d.blockedByUids) ? d.blockedByUids.map(String) : [],
    hiddenForUids: Array.isArray(d.hiddenForUids) ? d.hiddenForUids.map(String) : [],
    reported: Boolean(d.reported),
  };
}

function mapChatMessage(id: string, d: Record<string, unknown>): ListingChatMessage {
  const t = String(d.msgType || 'text');
  const msgType: ListingChatMessageType =
    t === 'photo' || t === 'voice' || t === 'system' ? t : 'text';
  return {
    id: String(d.id || id),
    senderUid: String(d.senderUid || ''),
    msgType,
    text: String(d.text || ''),
    mediaDataUrl: d.mediaDataUrl ? String(d.mediaDataUrl) : undefined,
    audioDurationSec:
      typeof d.audioDurationSec === 'number' ? d.audioDurationSec : undefined,
    hiddenForUids: Array.isArray(d.hiddenForUids) ? d.hiddenForUids.map(String) : [],
    createdAtMs: typeof d.createdAtMs === 'number' ? d.createdAtMs : 0,
  };
}

async function shrinkPhotoDataUrl(raw: string, maxSide = 420, quality = 0.6): Promise<string> {
  if (!raw) return '/assets/kodimitra/kodimitra_emblem_notext.png';
  if (!raw.startsWith('data:image/')) return raw.slice(0, 2000);
  if (raw.length <= 150000) return raw;
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(raw.slice(0, 150000));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const out = canvas.toDataURL('image/jpeg', quality);
        resolve(out.length <= 240000 ? out : '/assets/kodimitra/kodimitra_emblem_notext.png');
      } catch {
        resolve('/assets/kodimitra/kodimitra_emblem_notext.png');
      }
    };
    img.onerror = () => resolve('/assets/kodimitra/kodimitra_emblem_notext.png');
    img.src = raw;
  });
}

export async function compressChatPhotoFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const compressed = await shrinkPhotoDataUrl(String(reader.result || ''), 560, 0.62);
        if (compressed.length > 340000) {
          reject(new Error('IMAGE_TOO_LARGE'));
          return;
        }
        resolve(compressed);
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export async function getOrCreateListingChat(params: {
  ad: MarketAd;
  buyerUid: string;
  buyerName: string;
  sellerVerified: boolean;
}): Promise<ListingChatThread> {
  const { ad, buyerUid, buyerName, sellerVerified } = params;
  if (!ad.ownerUid) throw new Error('NO_SELLER');
  if (ad.ownerUid === buyerUid) throw new Error('OWN_AD');

  const chatId = buildListingChatId(ad.id, buyerUid);
  const ref = doc(db, CHATS_COL, chatId);
  const snap = await getDoc(ref);
  if (snap.exists()) {
    return mapChatThread(snap.id, snap.data() as Record<string, unknown>);
  }

  if (ad.status === 'sold') {
    throw new Error('AD_SOLD');
  }

  const nowMs = Date.now();
  const safePhoto = await shrinkPhotoDataUrl(ad.photos?.[0] || '');
  const docData = {
    id: chatId,
    adId: ad.id,
    adTitleEn: (ad.titleEn || ad.titleTe || 'Poultry').trim().slice(0, 160),
    adTitleTe: (ad.titleTe || ad.titleEn || 'కోడి').trim().slice(0, 160),
    adPhoto: safePhoto,
    adPrice: Math.max(0, Math.round(ad.price || 0)),
    adStatus: 'active' as const,
    buyerUid,
    buyerName: (buyerName || 'Buyer').trim().slice(0, 80),
    sellerUid: ad.ownerUid,
    sellerName: (ad.ownerName || 'Seller').trim().slice(0, 80),
    sellerVerified,
    lastMessageText: '',
    lastMessageAtMs: nowMs,
    lastSenderUid: buyerUid,
    unreadByBuyer: 0,
    unreadBySeller: 0,
    blockedByUids: [] as string[],
    hiddenForUids: [] as string[],
    reported: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  await setDoc(ref, docData);
  return {
    ...docData,
    blockedByUids: [],
    hiddenForUids: [],
  };
}

export function subscribeMyListingChats(
  uid: string,
  onUpdate: (threads: ListingChatThread[], totalUnread: number) => void
): Unsubscribe {
  let asBuyer: ListingChatThread[] = [];
  let asSeller: ListingChatThread[] = [];

  const emit = () => {
    const map = new Map<string, ListingChatThread>();
    for (const t of [...asBuyer, ...asSeller]) {
      if (!t.hiddenForUids.includes(uid)) {
        map.set(t.id, t);
      }
    }
    const merged = Array.from(map.values()).sort(
      (a, b) => (b.lastMessageAtMs || 0) - (a.lastMessageAtMs || 0)
    );
    const totalUnread = merged.reduce((sum, t) => {
      return sum + (t.buyerUid === uid ? t.unreadByBuyer : t.unreadBySeller);
    }, 0);
    onUpdate(merged, totalUnread);
  };

  const unsubBuyer = onSnapshot(
    query(collection(db, CHATS_COL), where('buyerUid', '==', uid), limit(80)),
    (snap) => {
      asBuyer = snap.docs.map((d) => mapChatThread(d.id, d.data() as Record<string, unknown>));
      emit();
    },
    () => {
      asBuyer = [];
      emit();
    }
  );

  const unsubSeller = onSnapshot(
    query(collection(db, CHATS_COL), where('sellerUid', '==', uid), limit(80)),
    (snap) => {
      asSeller = snap.docs.map((d) => mapChatThread(d.id, d.data() as Record<string, unknown>));
      emit();
    },
    () => {
      asSeller = [];
      emit();
    }
  );

  return () => {
    unsubBuyer();
    unsubSeller();
  };
}

export function subscribeListingChatThread(
  chatId: string,
  onUpdate: (thread: ListingChatThread | null) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, CHATS_COL, chatId),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      onUpdate(mapChatThread(snap.id, snap.data() as Record<string, unknown>));
    },
    () => onUpdate(null)
  );
}

export function subscribeListingChatMessages(
  chatId: string,
  onUpdate: (messages: ListingChatMessage[]) => void
): Unsubscribe {
  const q = query(
    collection(db, CHATS_COL, chatId, MESSAGES_SUB),
    orderBy('createdAtMs', 'asc'),
    limit(200)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) =>
        mapChatMessage(d.id, d.data() as Record<string, unknown>)
      );
      onUpdate(list);
    },
    () => onUpdate([])
  );
}

export async function sendListingChatMessage(params: {
  thread: ListingChatThread;
  senderUid: string;
  senderName: string;
  msgType: Exclude<ListingChatMessageType, 'system'>;
  text: string;
  mediaDataUrl?: string;
  audioDurationSec?: number;
}): Promise<void> {
  const { thread, senderUid, senderName, msgType, text, mediaDataUrl, audioDurationSec } = params;
  if (thread.adStatus === 'sold') throw new Error('AD_SOLD');
  if (thread.blockedByUids.length > 0) throw new Error('BLOCKED');

  const nowMs = Date.now();
  const today = getTodayISO();
  const msgId = `m-${nowMs}-${Math.random().toString(36).slice(2, 6)}`;
  const recipientUid = senderUid === thread.buyerUid ? thread.sellerUid : thread.buyerUid;
  const preview =
    msgType === 'photo'
      ? 'Photo'
      : msgType === 'voice'
        ? 'Voice note'
        : text.trim().slice(0, 120);

  const msgPayload: Record<string, unknown> = {
    id: msgId,
    senderUid,
    msgType,
    text: text.trim().slice(0, 1000),
    hiddenForUids: [],
    createdAtMs: nowMs,
    createdAt: serverTimestamp(),
  };
  if (mediaDataUrl) msgPayload.mediaDataUrl = mediaDataUrl;
  if (typeof audioDurationSec === 'number') {
    msgPayload.audioDurationSec = Math.max(0, Math.min(60, Math.round(audioDurationSec)));
  }

  const chatUpdate: Record<string, unknown> = {
    lastMessageText: preview,
    lastMessageAtMs: nowMs,
    lastSenderUid: senderUid,
    updatedAt: serverTimestamp(),
  };
  if (senderUid === thread.buyerUid) {
    chatUpdate.unreadBySeller = increment(1);
  } else {
    chatUpdate.unreadByBuyer = increment(1);
  }

  const notifRef = doc(
    db,
    NOTIFS_COL,
    `chat-${nowMs}-${Math.random().toString(36).slice(2, 6)}`
  );

  const batch = writeBatch(db);
  batch.set(doc(db, CHATS_COL, thread.id, MESSAGES_SUB, msgId), msgPayload);
  batch.update(doc(db, CHATS_COL, thread.id), chatUpdate);
  batch.set(notifRef, {
    recipientUid,
    senderUid,
    type: 'approval',
    titleEn: `New message from ${senderName || 'User'}`,
    titleTe: `${senderName || 'వినియోగదారు'} నుండి కొత్త సందేశం`,
    bodyEn: preview || 'Sent you a message.',
    bodyTe:
      msgType === 'photo'
        ? 'మీకు ఫోటో పంపారు.'
        : msgType === 'voice'
          ? 'మీకు వాయిస్ నోట్ పంపారు.'
          : preview || 'మీకు కొత్త సందేశం వచ్చింది.',
    refId: thread.id,
    isRead: false,
    createdAtDate: today,
    createdAtMs: nowMs,
    createdAt: serverTimestamp(),
  });
  await batch.commit();
}

export async function markListingChatRead(
  thread: ListingChatThread,
  uid: string
): Promise<void> {
  const field = uid === thread.buyerUid ? 'unreadByBuyer' : 'unreadBySeller';
  const curUnread = uid === thread.buyerUid ? thread.unreadByBuyer : thread.unreadBySeller;
  if (curUnread <= 0) return;
  try {
    await updateDoc(doc(db, CHATS_COL, thread.id), {
      [field]: 0,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // non-fatal
  }
}

/** Per-user soft delete: opposite user and Admin still see the message. */
export async function softDeleteListingMessage(
  chatId: string,
  msgId: string,
  uid: string
): Promise<void> {
  await updateDoc(doc(db, CHATS_COL, chatId, MESSAGES_SUB, msgId), {
    hiddenForUids: arrayUnion(uid),
  });
}

export async function toggleBlockChatUser(
  thread: ListingChatThread,
  uid: string
): Promise<boolean> {
  const currentlyBlocked = thread.blockedByUids.includes(uid);
  const nextBlocked = currentlyBlocked
    ? thread.blockedByUids.filter((u) => u !== uid)
    : [...thread.blockedByUids, uid];
  await updateDoc(doc(db, CHATS_COL, thread.id), {
    blockedByUids: nextBlocked,
    updatedAt: serverTimestamp(),
  });
  return !currentlyBlocked;
}

export async function reportListingChat(
  thread: ListingChatThread,
  reporterUid: string,
  reason: string
): Promise<void> {
  const cleanReason = reason.trim().slice(0, 300);
  if (cleanReason.length < 3) throw new Error('REASON_REQUIRED');
  const nowMs = Date.now();
  const today = getTodayISO();
  const reportId = `rep-${nowMs}-${Math.random().toString(36).slice(2, 6)}`;
  const reportedUserUid =
    reporterUid === thread.buyerUid ? thread.sellerUid : thread.buyerUid;
  const reportedUserName =
    reporterUid === thread.buyerUid ? thread.sellerName : thread.buyerName;

  const batch = writeBatch(db);
  batch.set(doc(db, REPORTS_COL, reportId), {
    id: reportId,
    chatId: thread.id,
    adId: thread.adId,
    reportedByUid: reporterUid,
    reportedUserUid,
    reportedUserName,
    reason: cleanReason,
    status: 'open',
    createdAtDate: today,
    createdAtMs: nowMs,
    createdAt: serverTimestamp(),
  });
  batch.update(doc(db, CHATS_COL, thread.id), {
    reported: true,
    updatedAt: serverTimestamp(),
  });
  await batch.commit();
}

/**
 * Broadcasts "This item is sold out." to every buyer who chatted on this ad.
 * Marks every chat thread adStatus = 'sold' and pushes both a system message and notification.
 */
export async function broadcastAdSoldOutToChats(
  sellerUid: string,
  adId: string
): Promise<number> {
  const snap = await getDocs(
    query(
      collection(db, CHATS_COL),
      where('sellerUid', '==', sellerUid),
      where('adId', '==', adId),
      limit(100)
    )
  );
  if (snap.empty) return 0;

  const nowMs = Date.now();
  const today = getTodayISO();
  const batch = writeBatch(db);
  let count = 0;

  snap.forEach((docSnap) => {
    const thread = mapChatThread(docSnap.id, docSnap.data() as Record<string, unknown>);
    if (thread.adStatus === 'sold') return;
    count += 1;

    const sysMsgId = `sold-${nowMs}-${Math.random().toString(36).slice(2, 6)}`;
    batch.update(doc(db, CHATS_COL, thread.id), {
      adStatus: 'sold',
      lastMessageText: 'This item is sold out.',
      lastMessageAtMs: nowMs,
      lastSenderUid: sellerUid,
      unreadByBuyer: increment(1),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, CHATS_COL, thread.id, MESSAGES_SUB, sysMsgId), {
      id: sysMsgId,
      senderUid: sellerUid,
      msgType: 'system',
      text: 'This item is sold out.',
      hiddenForUids: [],
      createdAtMs: nowMs,
      createdAt: serverTimestamp(),
    });
    batch.set(
      doc(db, NOTIFS_COL, `sold-n-${nowMs}-${Math.random().toString(36).slice(2, 6)}`),
      {
        recipientUid: thread.buyerUid,
        senderUid: sellerUid,
        type: 'approval',
        titleEn: 'Item Sold Out',
        titleTe: 'వస్తువు అమ్ముడైంది',
        bodyEn: 'This item is sold out.',
        bodyTe: 'ఈ వస్తువు అమ్ముడైంది.',
        refId: thread.id,
        isRead: false,
        createdAtDate: today,
        createdAtMs: nowMs,
        createdAt: serverTimestamp(),
      }
    );
  });

  if (count > 0) {
    await batch.commit();
  }
  return count;
}

export function subscribeChatReportsForAdmin(
  onUpdate: (reports: ListingChatReport[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  return onSnapshot(
    query(collection(db, REPORTS_COL), limit(100)),
    (snap) => {
      const list: ListingChatReport[] = snap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: String(data.id || d.id),
          chatId: String(data.chatId || ''),
          adId: String(data.adId || ''),
          reportedByUid: String(data.reportedByUid || ''),
          reportedUserUid: String(data.reportedUserUid || ''),
          reportedUserName: String(data.reportedUserName || ''),
          reason: String(data.reason || ''),
          status: data.status === 'reviewed' ? 'reviewed' : 'open',
          createdAtDate: String(data.createdAtDate || ''),
          createdAtMs: typeof data.createdAtMs === 'number' ? data.createdAtMs : 0,
        };
      });
      list.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
      onUpdate(list);
    },
    (err) => onError?.(err)
  );
}

export async function markChatReportReviewed(reportId: string): Promise<void> {
  await updateDoc(doc(db, REPORTS_COL, reportId), {
    status: 'reviewed',
  });
}
