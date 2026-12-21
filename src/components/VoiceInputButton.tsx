import { useEffect, useRef, useState } from 'react';
import { Mic, Square } from 'lucide-react';
import type { Language } from '../types';

interface SpeechRecognitionEventLike {
  results: {
    [index: number]: {
      [index: number]: {
        transcript: string;
      };
      isFinal?: boolean;
    };
    length: number;
  };
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface VoiceInputButtonProps {
  language: Language;
  label: string;
  listeningLabel: string;
  unsupportedLabel: string;
  onTranscript: (text: string) => void;
}

export function VoiceInputButton({
  language,
  label,
  listeningLabel,
  unsupportedLabel,
  onTranscript,
}: VoiceInputButtonProps) {
  const [isListening, setIsListening] = useState(false);
  const [unsupported, setUnsupported] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore teardown errors
      }
    };
  }, []);

  const handleToggle = () => {
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRecognitionCtor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRecognitionCtor) {
      setUnsupported(true);
      return;
    }

    if (isListening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore stop errors
      }
      setIsListening(false);
      return;
    }

    try {
      const recognition = new SpeechRecognitionCtor();
      recognition.lang = language === 'te' ? 'te-IN' : 'en-IN';
      recognition.continuous = false;
      recognition.interimResults = false;

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        const parts: string[] = [];
        for (let i = 0; i < event.results.length; i++) {
          const item = event.results[i]?.[0]?.transcript;
          if (item) parts.push(item.trim());
        }
        if (parts.length > 0) {
          onTranscript(parts.join(' '));
        }
      };

      recognition.onerror = () => {
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      setUnsupported(false);
      setIsListening(true);
      recognition.start();
    } catch {
      setIsListening(false);
      setUnsupported(true);
    }
  };

  return (
    <div className="space-y-1.5">
      <button
        type="button"
        onClick={handleToggle}
        className={`inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
          isListening
            ? 'bg-[#B91C1C] text-white hover:bg-[#991B1B]'
            : 'bg-[#1F6B43]/10 text-[#1F6B43] border border-[#1F6B43]/25 hover:bg-[#1F6B43]/15'
        }`}
        aria-pressed={isListening}
      >
        {isListening ? (
          <>
            <Square className="h-4 w-4 fill-current shrink-0" />
            <span>{listeningLabel}</span>
          </>
        ) : (
          <>
            <Mic className="h-5 w-5 shrink-0" />
            <span>{label}</span>
          </>
        )}
      </button>
      {unsupported && (
        <p className="text-xs text-[#B45309]">{unsupportedLabel}</p>
      )}
    </div>
  );
}
