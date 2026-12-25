import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  type Timestamp,
} from 'firebase/firestore';
import {
  ArrowLeft,
  Check,
  Edit3,
  Loader2,
  LogOut,
  MapPin,
  MessageCircle,
  Send,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../../firebase';
import type { FarmerProfile, Language } from '../../types';

export type ChatRoomId = 'general' | 'disease' | 'market' | 'feed';

interface CommunityMessageDoc {
  id: string;
  roomId: ChatRoomId;
  authorId: string;
  authorName: string;
  village?: string;
  text: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

const CHAT_ROOMS: Array<{
  id: ChatRoomId;
  te: string;
  en: string;
  emoji: string;
}> = [
  { id: 'general', te: 'సాధారణ చర్చ', en: 'General', emoji: '🐓' },
  { id: 'disease', te: 'రోగాలు & టీకాలు', en: 'Health', emoji: '💊' },
  { id: 'market', te: 'ధరలు & మార్కెట్', en: 'Prices', emoji: '💰' },
  { id: 'feed', te: 'దాణా & పెంపకం', en: 'Feed', emoji: '🌽' },
];

const CHAT_PROFILE_KEY = 'ncare_chat_display_prefs_v1';

function readChatPrefs(): { name?: string; village?: string } {
  try {
    const raw = window.localStorage.getItem(CHAT_PROFILE_KEY);
    return raw ? (JSON.parse(raw) as { name?: string; village?: string }) : {};
  } catch {
    return {};
  }
}

function saveChatPrefs(name: string, village: string) {
  try {
    window.localStorage.setItem(
      CHAT_PROFILE_KEY,
      JSON.stringify({ name: name.trim(), village: village.trim() })
    );
  } catch {
    // ignore storage quota errors
  }
}

function formatMessageTime(ts?: Timestamp | null): string {
  if (!ts || typeof ts.toDate !== 'function') return '';
  try {
    const d = ts.toDate();
    return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function isQuotaError(err: unknown): boolean {
  const msg = String(err || '').toLowerCase();
  return msg.includes('quota') || msg.includes('resource-exhausted');
}

interface CommunityChatScreenProps {
  language: Language;
  farmerProfile?: FarmerProfile;
  onBack: () => void;
}

export function CommunityChatScreen({
  language,
  farmerProfile,
  onBack,
}: CommunityChatScreenProps) {
  const te = language === 'te';
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState('');

  const [activeRoom, setActiveRoom] = useState<ChatRoomId>('general');
  const [messages, setMessages] = useState<CommunityMessageDoc[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [chatError, setChatError] = useState('');

  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');

  const savedPrefs = useRef(readChatPrefs());
  const [displayName, setDisplayName] = useState(
    savedPrefs.current.name || farmerProfile?.name || ''
  );
  const [village, setVillage] = useState(savedPrefs.current.village || '');
  const [showProfileEdit, setShowProfileEdit] = useState(false);

  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        setDisplayName((prev) => {
          if (prev.trim()) return prev;
          return (
            farmerProfile?.name?.trim() ||
            nextUser.displayName?.trim() ||
            (te ? 'రైతు' : 'Farmer')
          );
        });
      }
    });
    return unsub;
  }, [farmerProfile?.name, te]);

  useEffect(() => {
    if (!authReady || !user) {
      setMessages([]);
      return;
    }

    const path = `chatRooms/${activeRoom}/messages`;
    setLoadingMsgs(true);
    setChatError('');

    const q = query(
      collection(db, 'chatRooms', activeRoom, 'messages'),
      orderBy('createdAt', 'desc'),
      limit(60)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: CommunityMessageDoc[] = snapshot.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              roomId: (data.roomId as ChatRoomId) || activeRoom,
              authorId: String(data.authorId || ''),
              authorName: String(data.authorName || (te ? 'రైతు' : 'Farmer')),
              village: typeof data.village === 'string' ? data.village : undefined,
              text: String(data.text || ''),
              createdAt: (data.createdAt as Timestamp | null) ?? null,
              updatedAt: (data.updatedAt as Timestamp | null) ?? null,
            };
          })
          .reverse();
        setMessages(list);
        setLoadingMsgs(false);
        window.setTimeout(() => {
          endRef.current?.scrollIntoView({ behavior: 'smooth' });
        }, 60);
      },
      (err) => {
        setLoadingMsgs(false);
        if (isQuotaError(err)) {
          setChatError(
            te
              ? 'ఈరోజు డేటాబేస్ పరిమితి ముగిసింది. రేపు మళ్లీ ప్రయత్నించండి.'
              : 'Daily database quota exceeded. Please try again tomorrow.'
          );
        } else {
          setChatError(
            te
              ? 'సందేశాలు లోడ్ కాలేదు. నెట్‌వర్క్ చెక్ చేసి మళ్లీ ప్రయత్నించండి.'
              : 'Could not load messages. Check connection and retry.'
          );
        }
        try {
          handleFirestoreError(err, OperationType.LIST, path);
        } catch {
          // structured error already logged for diagnostics
        }
      }
    );

    return unsubscribe;
  }, [authReady, user, activeRoom, te]);

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = String((err as { code?: string })?.code || '');
      if (code === 'auth/popup-closed-by-user') {
        setAuthError(te ? 'లాగిన్ విండో మూసివేయబడింది.' : 'Sign-in popup closed.');
      } else {
        setAuthError(
          te
            ? 'Google లాగిన్ కాలేదు. మళ్లీ ప్రయత్నించండి.'
            : 'Google sign-in failed. Please try again.'
        );
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      setMessages([]);
    } catch {
      // ignore sign-out error
    }
  };

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || sending) return;
    const cleanText = draft.trim().slice(0, 600);
    if (!cleanText) return;

    const cleanName = (
      displayName.trim() ||
      farmerProfile?.name?.trim() ||
      user.displayName?.trim() ||
      'Farmer'
    ).slice(0, 60);
    const cleanVillage = village.trim().slice(0, 60);
    const path = `chatRooms/${activeRoom}/messages`;

    saveChatPrefs(cleanName, cleanVillage);
    setSending(true);
    setChatError('');

    try {
      const payload: {
        roomId: ChatRoomId;
        authorId: string;
        authorName: string;
        village?: string;
        text: string;
        createdAt: ReturnType<typeof serverTimestamp>;
      } = {
        roomId: activeRoom,
        authorId: user.uid,
        authorName: cleanName,
        text: cleanText,
        createdAt: serverTimestamp(),
      };
      if (cleanVillage) {
        payload.village = cleanVillage;
      }
      await addDoc(collection(db, 'chatRooms', activeRoom, 'messages'), payload);
      setDraft('');
    } catch (err) {
      if (isQuotaError(err)) {
        setChatError(
          te
            ? 'ఈరోజు డేటాబేస్ పరిమితి ముగిసింది. రేపు మళ్లీ ప్రయత్నించండి.'
            : 'Daily database quota exceeded. Please try again tomorrow.'
        );
      } else {
        setChatError(
          te ? 'మెసేజ్ పంపడం విఫలమైంది.' : 'Failed to send message.'
        );
      }
      try {
        handleFirestoreError(err, OperationType.CREATE, path);
      } catch {
        // already logged
      }
    } finally {
      setSending(false);
    }
  };

  const handleSaveEdit = async (msg: CommunityMessageDoc) => {
    if (!user || msg.authorId !== user.uid) return;
    const cleanText = editingText.trim().slice(0, 600);
    if (!cleanText) return;
    const path = `chatRooms/${msg.roomId}/messages/${msg.id}`;
    try {
      await updateDoc(doc(db, 'chatRooms', msg.roomId, 'messages', msg.id), {
        text: cleanText,
        updatedAt: serverTimestamp(),
      });
      setEditingId(null);
      setEditingText('');
    } catch (err) {
      setChatError(te ? 'సవరణ విఫలమైంది.' : 'Failed to update message.');
      try {
        handleFirestoreError(err, OperationType.UPDATE, path);
      } catch {
        // already logged
      }
    }
  };

  const handleDeleteMsg = async (msg: CommunityMessageDoc) => {
    if (!user || msg.authorId !== user.uid) return;
    const path = `chatRooms/${msg.roomId}/messages/${msg.id}`;
    try {
      await deleteDoc(doc(db, 'chatRooms', msg.roomId, 'messages', msg.id));
    } catch (err) {
      setChatError(te ? 'తొలగింపు విఫలమైంది.' : 'Failed to delete message.');
      try {
        handleFirestoreError(err, OperationType.DELETE, path);
      } catch {
        // already logged
      }
    }
  };

  const roomMeta = CHAT_ROOMS.find((r) => r.id === activeRoom) || CHAT_ROOMS[0];

  return (
    <div className="min-h-screen bg-[#FFFBF0] pb-40">
      {/* Sticky Cream Header */}
      <header className="sticky top-0 z-30 border-b border-[#EAE0C8] bg-[#FFF8E1]/95 px-3.5 pb-2.5 pt-3 backdrop-blur-md">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={onBack}
              aria-label={te ? 'వెనుకకు' : 'Back'}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#EAE0C8] bg-white text-[#14532D] shadow-xs"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-[19px] font-extrabold leading-tight text-[#14532D]">
                రైతుల కమ్యూనిటీ చాట్
              </h1>
              <p className="truncate text-[11px] font-semibold text-[#4B5C50]">
                Naatu Kodi Farmers Live Chat
              </p>
            </div>
          </div>

          {user && (
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowProfileEdit((s) => !s)}
                className="rounded-full border border-[#14532D]/20 bg-white px-2.5 py-1 text-[10.5px] font-extrabold text-[#14532D]"
              >
                {displayName.trim() || (te ? 'పేరు' : 'Name')}
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                aria-label={te ? 'లాగౌట్' : 'Sign out'}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#EAE0C8] bg-white text-[#4B5C50]"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Editable Display Name & Village Drawer (no PII stored in Firestore) */}
        {user && showProfileEdit && (
          <div className="mt-2.5 rounded-2xl border border-[#EAE0C8] bg-white p-2.5 shadow-sm">
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                maxLength={60}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder={te ? 'మీ పేరు' : 'Display name'}
                className="min-h-[38px] rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] px-2.5 text-xs font-bold text-[#1A1F1C]"
              />
              <input
                type="text"
                maxLength={60}
                value={village}
                onChange={(e) => setVillage(e.target.value)}
                placeholder={te ? 'గ్రామం (ఐచ్ఛికం)' : 'Village (optional)'}
                className="min-h-[38px] rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] px-2.5 text-xs font-bold text-[#1A1F1C]"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                saveChatPrefs(displayName, village);
                setShowProfileEdit(false);
              }}
              className="mt-2 w-full rounded-xl bg-[#14532D] py-1.5 text-[11px] font-extrabold text-white"
            >
              {te ? 'పేరు సేవ్ చేయండి' : 'Save Chat Name'}
            </button>
          </div>
        )}

        {/* 4 Farmer Discussion Rooms */}
        {user && (
          <div className="-mx-3.5 mt-2.5 flex gap-1.5 overflow-x-auto px-3.5 pb-0.5">
            {CHAT_ROOMS.map((room) => {
              const active = activeRoom === room.id;
              return (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => setActiveRoom(room.id)}
                  className={`flex shrink-0 flex-col items-center rounded-2xl border px-3 py-1.5 text-center transition-colors ${
                    active
                      ? 'border-[#14532D] bg-[#14532D] text-white shadow-xs'
                      : 'border-[#EAE0C8] bg-white text-[#1A1F1C]'
                  }`}
                >
                  <span className="text-[11.5px] font-extrabold leading-tight">
                    {room.emoji} {room.te}
                  </span>
                  <span
                    className={`text-[9px] font-semibold leading-tight ${
                      active ? 'text-[#FFE082]' : 'text-[#6B7280]'
                    }`}
                  >
                    {room.en}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </header>

      <div className="px-3.5 pt-3">
        {!authReady ? (
          <div className="ncare-card flex items-center justify-center gap-2 p-8 text-sm font-bold text-[#14532D]">
            <Loader2 className="h-5 w-5 animate-spin text-[#FF7A00]" />
            <span>{te ? 'సిద్ధమవుతోంది...' : 'Loading chat...'}</span>
          </div>
        ) : !user ? (
          /* Google Sign-In Gate strictly for Live Community Chat */
          <section className="ncare-card space-y-4 p-5 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#FFF8E1] text-[#14532D] ring-4 ring-[#FF7A00]/20">
              <Users className="h-8 w-8" />
            </div>

            <div>
              <h2 className="text-[19px] font-extrabold text-[#14532D]">
                {te
                  ? 'నాటు కోళ్ల రైతులతో కలవండి!'
                  : 'Connect with Naatu Kodi Farmers!'}
              </h2>
              <p className="mt-1.5 text-xs font-semibold leading-relaxed text-[#4B5C50]">
                {te
                  ? 'రోగాలు, టీకాలు, దాణా మరియు మార్కెట్ ధరలపై ఇతర రైతులతో రియల్-టైమ్‌లో చర్చించండి. మీ ఫోన్ నంబర్ లేదా ఈమెయిల్ చాట్‌లో కనిపించదు.'
                  : 'Discuss poultry health, vaccines, feed & market rates in real time with fellow farmers. Your email and phone number stay private.'}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 text-left">
              {CHAT_ROOMS.map((r) => (
                <div
                  key={r.id}
                  className="rounded-xl border border-[#EAE0C8] bg-[#FFFDF7] px-2.5 py-2"
                >
                  <p className="text-xs font-extrabold text-[#14532D]">
                    {r.emoji} {r.te}
                  </p>
                  <p className="text-[10px] font-semibold text-[#6B7280]">{r.en}</p>
                </div>
              ))}
            </div>

            {authError && (
              <p className="rounded-xl border border-[#FCA5A5] bg-[#FEE2E2] px-3 py-2 text-xs font-bold text-[#B91C1C]">
                {authError}
              </p>
            )}

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={signingIn}
              className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#FF7A00] text-[15px] font-extrabold text-white shadow-[0_8px_20px_rgba(255,122,0,0.35)] disabled:opacity-60"
            >
              {signingIn ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <MessageCircle className="h-5 w-5" />
              )}
              <span>
                {signingIn
                  ? te ? 'లాగిన్ అవుతోంది...' : 'Signing in...'
                  : te ? 'Google తో చాట్‌లో చేరండి' : 'Join Chat with Google'}
              </span>
            </button>
          </section>
        ) : (
          /* Live Message Stream */
          <div className="space-y-2.5">
            {chatError && (
              <div className="rounded-xl border border-[#FCA5A5] bg-[#FEE2E2] px-3 py-2 text-xs font-extrabold text-[#B91C1C]">
                {chatError}
              </div>
            )}

            {loadingMsgs ? (
              <div className="ncare-card flex items-center justify-center gap-2 p-6 text-xs font-bold text-[#14532D]">
                <Loader2 className="h-4 w-4 animate-spin text-[#FF7A00]" />
                <span>{te ? 'సందేశాలు వస్తున్నాయి...' : 'Loading messages...'}</span>
              </div>
            ) : messages.length === 0 ? (
              <div className="ncare-card p-6 text-center">
                <p className="text-3xl" aria-hidden="true">{roomMeta.emoji}</p>
                <p className="mt-2 text-sm font-extrabold text-[#14532D]">
                  {te
                    ? `${roomMeta.te} లో మొదటి మెసేజ్ పంపండి!`
                    : `Start the conversation in ${roomMeta.en}!`}
                </p>
                <p className="mt-1 text-xs font-semibold text-[#6B7280]">
                  {te
                    ? 'మీ అనుభవం లేదా సందేహం కింద రాసి పంపండి.'
                    : 'Share a tip or ask a question below.'}
                </p>
              </div>
            ) : (
              messages.map((msg) => {
                const isMine = msg.authorId === user.uid;
                const isEditing = editingId === msg.id;

                return (
                  <div
                    key={msg.id}
                    className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                  >
                    <article
                      className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 shadow-xs ${
                        isMine
                          ? 'rounded-br-md bg-[#14532D] text-white'
                          : 'rounded-bl-md border border-[#EAE0C8] bg-white text-[#1A1F1C]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p
                          className={`text-[11px] font-extrabold ${
                            isMine ? 'text-[#FFE082]' : 'text-[#14532D]'
                          }`}
                        >
                          {msg.authorName}
                        </p>
                        {msg.village && (
                          <span
                            className={`inline-flex items-center gap-0.5 text-[9.5px] font-bold ${
                              isMine ? 'text-white/80' : 'text-[#6B7280]'
                            }`}
                          >
                            <MapPin className="h-2.5 w-2.5" />
                            {msg.village}
                          </span>
                        )}
                      </div>

                      {isEditing ? (
                        <div className="mt-1.5 space-y-1.5">
                          <input
                            type="text"
                            maxLength={600}
                            value={editingText}
                            onChange={(e) => setEditingText(e.target.value)}
                            className="w-full rounded-lg bg-white px-2 py-1 text-xs font-semibold text-[#1A1F1C] focus:outline-none"
                          />
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleSaveEdit(msg)}
                              aria-label="Save edit"
                              className="inline-flex items-center gap-0.5 rounded-lg bg-[#FF7A00] px-2 py-0.5 text-[10px] font-extrabold text-white"
                            >
                              <Check className="h-3 w-3" />
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(null);
                                setEditingText('');
                              }}
                              aria-label="Cancel edit"
                              className="inline-flex items-center rounded-lg bg-white/20 px-1.5 py-0.5 text-white"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className="mt-1 whitespace-pre-wrap break-words text-[13.5px] font-medium leading-snug">
                          {msg.text}
                        </p>
                      )}

                      <div className="mt-1 flex items-center justify-end gap-2">
                        <span
                          className={`text-[9.5px] font-semibold tabular-nums ${
                            isMine ? 'text-white/70' : 'text-[#6B7280]'
                          }`}
                        >
                          {formatMessageTime(msg.createdAt)}
                          {msg.updatedAt ? (te ? ' · సవరించబడింది' : ' · edited') : ''}
                        </span>
                        {isMine && !isEditing && (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(msg.id);
                                setEditingText(msg.text);
                              }}
                              aria-label="Edit message"
                              className="text-white/75 hover:text-white"
                            >
                              <Edit3 className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteMsg(msg)}
                              aria-label="Delete message"
                              className="text-white/75 hover:text-[#FCA5A5]"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    </article>
                  </div>
                );
              })
            )}
            <div ref={endRef} />
          </div>
        )}
      </div>

      {/* Fixed Message Composer above Bottom Navigation */}
      {user && (
        <form
          onSubmit={handleSend}
          className="fixed bottom-[74px] left-1/2 z-30 flex w-full max-w-[430px] -translate-x-1/2 items-center gap-2 border-t border-[#EAE0C8] bg-[#FFF8E1]/95 px-3 py-2.5 backdrop-blur-md"
        >
          <input
            type="text"
            maxLength={600}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={
              te
                ? `${roomMeta.te} లో మెసేజ్ రాయండి...`
                : `Message ${roomMeta.en}...`
            }
            className="min-h-[44px] flex-1 rounded-full border border-[#EAE0C8] bg-white px-4 text-[13.5px] font-semibold text-[#1A1F1C] placeholder:text-[#6B7280] focus:border-[#14532D] focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending || !draft.trim()}
            aria-label={te ? 'పంపండి' : 'Send'}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#FF7A00] text-white shadow-sm disabled:opacity-50"
          >
            {sending ? (
              <Loader2 className="h-4.5 w-4.5 animate-spin" />
            ) : (
              <Send className="h-4.5 w-4.5" />
            )}
          </button>
        </form>
      )}
    </div>
  );
}
