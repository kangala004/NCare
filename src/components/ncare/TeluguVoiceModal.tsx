import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Mic,
  MicOff,
  Send,
  X,
} from 'lucide-react';
import type { Batch, Language, MoneyEntry } from '../../types';
import {
  parseTeluguVoiceCommand,
  type ParsedVoiceCommand,
} from '../../utils/teluguVoiceParser';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
  isFinal: boolean;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechCtor(): SpeechRecognitionCtor | null {
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

const EXAMPLE_COMMANDS_TE = [
  'ఈ రోజు 45 గుడ్లు',
  'నిన్న 38 గుడ్లు',
  '2 కోళ్లు చనిపోయాయి',
  'బరువు 1250 గ్రాములు',
  'ఖర్చు 600 మేత',
];

const EXAMPLE_COMMANDS_EN = [
  'Today 45 eggs',
  'Yesterday 38 eggs',
  '2 died',
  'Weight 1250 g',
  'Expense 600 feed',
];

interface TeluguVoiceModalProps {
  batches: Batch[];
  language: Language;
  onClose: () => void;
  onExecute: (cmd: ParsedVoiceCommand) => void;
}

export function TeluguVoiceModal({
  batches,
  language,
  onClose,
  onExecute,
}: TeluguVoiceModalProps) {
  const te = language === 'te';
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [autoSave, setAutoSave] = useState(true);
  const [parsed, setParsed] = useState<ParsedVoiceCommand | null>(null);
  const [savedCommand, setSavedCommand] = useState<ParsedVoiceCommand | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const latestTranscriptRef = useRef('');

  const speechSupported = typeof window !== 'undefined' && getSpeechCtor() !== null;

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore stop errors
      }
    };
  }, []);

  const applyTranscript = (text: string, shouldAutoSave: boolean) => {
    setTranscript(text);
    latestTranscriptRef.current = text;
    const cmd = parseTeluguVoiceCommand(text, batches);
    setParsed(cmd);
    setErrorMsg('');

    if (cmd && shouldAutoSave) {
      onExecute(cmd);
      setSavedCommand(cmd);
    }
  };

  const startListening = () => {
    const Ctor = getSpeechCtor();
    if (!Ctor) {
      setErrorMsg(
        te
          ? 'ఈ బ్రౌజర్‌లో వాయిస్ మైక్ లేదు. క్రింద ఉన్న బాక్స్‌లో టైప్ చేయండి లేదా ఉదాహరణ నొక్కండి.'
          : 'Voice mic is unavailable in this browser. Type below or tap an example.'
      );
      return;
    }

    setSavedCommand(null);
    setErrorMsg('');
    setParsed(null);
    setTranscript('');
    latestTranscriptRef.current = '';

    try {
      const recognition = new Ctor();
      recognition.lang = te ? 'te-IN' : 'en-IN';
      recognition.interimResults = true;
      recognition.continuous = false;

      recognition.onresult = (event) => {
        let finalText = '';
        let interimText = '';
        for (let i = 0; i < event.results.length; i++) {
          const item = event.results[i];
          const chunk = item[0]?.transcript || '';
          if (item.isFinal) {
            finalText += chunk;
          } else {
            interimText += chunk;
          }
        }
        const combined = (finalText || interimText).trim();
        setTranscript(combined);
        latestTranscriptRef.current = combined;
        setParsed(parseTeluguVoiceCommand(combined, batches));
      };

      recognition.onerror = (ev) => {
        setListening(false);
        const code = ev?.error || '';
        setErrorMsg(
          code === 'not-allowed'
            ? te
              ? 'మైక్ అనుమతి ఇవ్వండి లేదా క్రింద టైప్ చేసి సేవ్ చేయండి.'
              : 'Please allow microphone access or type your entry below.'
            : te
              ? 'వాయిస్ వినిపించలేదు. మళ్లీ ప్రయత్నించండి.'
              : 'Could not hear clearly. Please try again.'
        );
      };

      recognition.onend = () => {
        setListening(false);
        const finalText = latestTranscriptRef.current.trim();
        if (!finalText) return;
        const cmd = parseTeluguVoiceCommand(finalText, batches);
        setParsed(cmd);
        if (cmd && autoSave) {
          onExecute(cmd);
          setSavedCommand(cmd);
        } else if (!cmd) {
          setErrorMsg(
            te
              ? 'అర్థం కాలేదు. ఉదా: "ఈ రోజు 45 గుడ్లు" అని చెప్పండి.'
              : 'Could not understand. Try: "Today 45 eggs".'
          );
        }
      };

      recognitionRef.current = recognition;
      setListening(true);
      recognition.start();
    } catch {
      setListening(false);
      setErrorMsg(
        te
          ? 'మైక్ ప్రారంభించలేకపోయాము. క్రింద టైప్ చేయండి.'
          : 'Unable to start mic. Use text box below.'
      );
    }
  };

  const stopListening = () => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    setListening(false);
  };

  const handleManualSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cmd = parseTeluguVoiceCommand(transcript, batches);
    if (!cmd) {
      setErrorMsg(
        te
          ? 'సంఖ్యతో చెప్పండి లేదా రాయండి. ఉదా: "ఈ రోజు 45 గుడ్లు"'
          : 'Include a number and type. Example: "Today 45 eggs"'
      );
      return;
    }
    onExecute(cmd);
    setParsed(cmd);
    setSavedCommand(cmd);
    setErrorMsg('');
  };

  const handleConfirmSave = () => {
    if (!parsed) return;
    onExecute(parsed);
    setSavedCommand(parsed);
  };

  const getKindEmoji = (kind: ParsedVoiceCommand['kind'] | MoneyEntry['category']) => {
    if (kind === 'eggs') return '🥚';
    if (kind === 'death') return '💀';
    if (kind === 'weight') return '⚖️';
    return '💰';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[430px] rounded-t-[26px] bg-[#FFFBF0] p-5 shadow-2xl sm:rounded-[26px]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-[19px] font-extrabold text-[#14532D]">
              {te ? '🎤 తెలుగు వాయిస్ ఎంట్రీ' : '🎤 Telugu Voice Entry'}
            </h2>
            <p className="text-xs font-semibold text-[#4B5C50]">
              {te
                ? 'మాట్లాడగానే నేరుగా ఫోన్‌లో సేవ్ అవుతుంది'
                : 'Speak to auto-log eggs, deaths, weight or money'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[#374151] shadow-xs"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Big Mic Button */}
        <div className="mt-4 flex flex-col items-center">
          <button
            type="button"
            onClick={listening ? stopListening : startListening}
            className={`relative flex h-24 w-24 items-center justify-center rounded-full text-white shadow-[0_8px_24px_rgba(255,122,0,0.4)] transition-transform active:scale-95 ${
              listening ? 'bg-[#DC2626] animate-pulse' : 'bg-[#FF7A00]'
            }`}
          >
            {listening ? <MicOff className="h-10 w-10" /> : <Mic className="h-10 w-10" />}
          </button>
          <p className="mt-2.5 text-sm font-extrabold text-[#14532D]">
            {listening
              ? te ? 'వింటున్నాను... మాట్లాడండి!' : 'Listening... speak now!'
              : te ? 'నొక్కి "ఈ రోజు 45 గుడ్లు" అనండి' : 'Tap & say "Today 45 eggs"'}
          </p>

          {/* Auto-save toggle */}
          <label className="mt-2 inline-flex cursor-pointer items-center gap-2 rounded-full bg-white px-3 py-1 text-[11px] font-bold text-[#14532D] shadow-xs">
            <input
              type="checkbox"
              checked={autoSave}
              onChange={(e) => setAutoSave(e.target.checked)}
              className="h-3.5 w-3.5 accent-[#14532D]"
            />
            <span>{te ? 'చెప్పగానే ఆటో-సేవ్ చేయండి' : 'Auto-save when recognized'}</span>
          </label>
        </div>

        {/* Live Transcript / Fallback Text Entry */}
        <form onSubmit={handleManualSubmit} className="mt-4 flex items-center gap-2">
          <input
            type="text"
            value={transcript}
            onChange={(e) => {
              const val = e.target.value;
              setTranscript(val);
              setSavedCommand(null);
              setErrorMsg('');
              setParsed(parseTeluguVoiceCommand(val, batches));
            }}
            placeholder={
              te ? 'ఉదా: ఈ రోజు 45 గుడ్లు' : 'e.g. Today 45 eggs'
            }
            className="min-h-[48px] flex-1 rounded-2xl border border-[#EAE0C8] bg-white px-3.5 text-sm font-bold text-[#1A1F1C]"
          />
          <button
            type="submit"
            aria-label="Save spoken text"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#14532D] text-white"
          >
            <Send className="h-5 w-5" />
          </button>
        </form>

        {/* Error notice */}
        {errorMsg && (
          <p className="mt-2 rounded-xl bg-[#FEF2F2] px-3 py-2 text-xs font-bold text-[#B91C1C]">
            {errorMsg}
          </p>
        )}

        {/* Saved Success Confirmation */}
        {savedCommand && (
          <div className="mt-3 rounded-2xl border border-[#86EFAC] bg-[#DCFCE7] p-3.5">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-6 w-6 shrink-0 text-[#15803D]" />
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-[#14532D]">
                  {getKindEmoji(savedCommand.kind)}{' '}
                  {te ? 'సేవ్ అయింది!' : 'Saved!'}
                </p>
                <p className="text-xs font-bold text-[#166534]">
                  {te ? savedCommand.summaryTe : savedCommand.summaryEn}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Parsed Preview (when auto-save is off or user is still typing) */}
        {parsed && !savedCommand && (
          <div className="mt-3 flex items-center justify-between gap-2 rounded-2xl border border-[#FCD34D] bg-[#FFF3C4] p-3">
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-[#92400E]">
                {te ? 'గుర్తించిన వివరాలు:' : 'Detected Entry:'}
              </p>
              <p className="truncate text-sm font-extrabold text-[#1A1F1C]">
                {getKindEmoji(parsed.kind)} {te ? parsed.summaryTe : parsed.summaryEn}
              </p>
            </div>
            <button
              type="button"
              onClick={handleConfirmSave}
              className="min-h-[38px] shrink-0 rounded-xl bg-[#14532D] px-3 text-xs font-extrabold text-white"
            >
              {te ? 'సేవ్' : 'Save'}
            </button>
          </div>
        )}

        {/* 1-Tap Example Chips */}
        <div className="mt-4">
          <p className="mb-1.5 text-[11px] font-bold text-[#4B5C50]">
            {te ? 'త్వరగా పరీక్షించండి / ఉదాహరణలు:' : 'Tap an example to test:'}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {(te ? EXAMPLE_COMMANDS_TE : EXAMPLE_COMMANDS_EN).map((phrase) => (
              <button
                key={phrase}
                type="button"
                onClick={() => applyTranscript(phrase, true)}
                className="min-h-[34px] rounded-xl border border-[#EAE0C8] bg-white px-2.5 text-xs font-bold text-[#14532D] hover:border-[#FF7A00]"
              >
                “{phrase}”
              </button>
            ))}
          </div>
        </div>

        {!speechSupported && (
          <p className="mt-3 text-center text-[10.5px] font-semibold text-[#6B7280]">
            {te
              ? 'సూచన: Chrome బ్రౌజర్‌లో తెలుగు వాయిస్ మైక్ అత్యుత్తమంగా పనిచేస్తుంది.'
              : 'Tip: Use Chrome for best Telugu voice recognition.'}
          </p>
        )}
      </div>
    </div>
  );
}
