import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BatteryCharging,
  Bell,
  BellRing,
  CheckCircle2,
  Clock,
  Moon,
  Repeat,
  ShieldAlert,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { Language } from '../../types';
import {
  buildSampleVoiceText,
  isQuietHoursNow,
  loadReminderSettings,
  saveReminderSettings,
  speakReminderVoice,
  type ReminderSettings,
} from '../../utils/voiceReminderEngine';

interface ReminderSettingsScreenProps {
  language: Language;
  onBack: () => void;
}

function ToggleSwitch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
        checked ? 'bg-[#0B4D2E]' : 'bg-[#D1D5DB]'
      }`}
    >
      <span
        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  );
}

export function ReminderSettingsScreen({ language, onBack }: ReminderSettingsScreenProps) {
  const te = language === 'te';
  const [settings, setSettings] = useState<ReminderSettings>(() => loadReminderSettings());
  const [toast, setToast] = useState('');
  const [notifStatus, setNotifStatus] = useState<'unsupported' | 'default' | 'granted' | 'denied'>(
    () => {
      if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
      return window.Notification.permission;
    }
  );

  useEffect(() => {
    const syncHandler = () => setSettings(loadReminderSettings());
    window.addEventListener('kodimitra-reminder-settings-updated', syncHandler);
    window.addEventListener('svfarms-health-synced', syncHandler);
    return () => {
      window.removeEventListener('kodimitra-reminder-settings-updated', syncHandler);
      window.removeEventListener('svfarms-health-synced', syncHandler);
    };
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 2600);
  };

  const updateSettings = (patch: Partial<ReminderSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveReminderSettings(next, true);
      return next;
    });
  };

  const handleTestVoice = () => {
    const text = buildSampleVoiceText(language);
    speakReminderVoice(text, language, Math.max(settings.voiceVolume, 10), { playChime: true });
    showToast(te ? 'నమూనా వాయిస్ ప్లే అవుతోంది' : 'Playing sample voice');
  };

  const handleRequestPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotifStatus('unsupported');
      return;
    }
    try {
      const result = await window.Notification.requestPermission();
      setNotifStatus(result);
      if (result === 'granted') {
        showToast(te ? 'నోటిఫికేషన్ అనుమతి మంజూరైంది' : 'Notification permission granted');
      } else {
        showToast(
          te
            ? 'అనుమతి లేకుండా వాయిస్ రిమైండర్ పనిచేయదు.'
            : 'Voice reminder will not work without permission.'
        );
      }
    } catch {
      showToast(te ? 'అనుమతి కోరడం సాధ్యం కాలేదు' : 'Could not request permission');
    }
  };

  const quietActiveNow = isQuietHoursNow(settings);

  return (
    <div className="min-h-[calc(100vh-140px)] space-y-3.5 rounded-[22px] bg-[#FFFDF0] pb-20 pt-1">
      {/* Header */}
      <div className="flex items-center gap-2.5 px-1">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl border border-[#0B4D2E]/20 bg-white px-3 text-xs font-extrabold text-[#0B4D2E] shadow-xs active:scale-[0.98]"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={2.5} />
          <span>{te ? 'వెనుకకు' : 'Back'}</span>
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[19px] font-extrabold leading-tight text-[#0B4D2E]">
            {te ? 'రిమైండర్ సెట్టింగ్‌లు' : 'Reminder Settings'}
          </h1>
        </div>
      </div>

      {/* Voice & Text Toggles Card */}
      <section className="rounded-[20px] border border-[#0B4D2E]/12 bg-white p-4 shadow-[0_3px_12px_rgba(11,77,46,0.06)]">
        <h2 className="text-[14px] font-extrabold text-[#0B4D2E]">
          {te ? 'వాయిస్ మరియు టెక్స్ట్ అలర్ట్‌లు' : 'Voice & Text Alerts'}
        </h2>

        <div className="mt-3 divide-y divide-[#0B4D2E]/10">
          <div className="flex items-center justify-between gap-3 py-3">
            <div className="flex min-w-0 items-start gap-2.5">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFF7ED] text-[#F97316]">
                <Volume2 className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[13.5px] font-extrabold text-[#0B4D2E]">
                  {te ? 'వాయిస్ రిమైండర్' : 'Voice Reminder'}
                </p>
                <p className="text-[11px] font-semibold text-[#4B5C50]">
                  {te
                    ? 'టెక్స్ట్ అలర్ట్ తర్వాత 1 నిమిషానికి వాయిస్ వినిపిస్తుంది'
                    : 'Speaks 1 minute after text alert'}
                </p>
              </div>
            </div>
            <ToggleSwitch
              checked={settings.voiceEnabled}
              onChange={(checked) => updateSettings({ voiceEnabled: checked })}
              label={te ? 'వాయిస్ రిమైండర్' : 'Voice Reminder'}
            />
          </div>

          <div className="flex items-center justify-between gap-3 py-3">
            <div className="flex min-w-0 items-start gap-2.5">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#ECFDF3] text-[#0B4D2E]">
                <Bell className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[13.5px] font-extrabold text-[#0B4D2E]">
                  {te ? 'టెక్స్ట్ రిమైండర్' : 'Text Reminder'}
                </p>
                <p className="text-[11px] font-semibold text-[#4B5C50]">
                  {te
                    ? 'రిమైండర్ సమయానికి నోటిఫికేషన్ చూపుతుంది'
                    : 'Shows notification at scheduled time'}
                </p>
              </div>
            </div>
            <ToggleSwitch
              checked={settings.textEnabled}
              onChange={(checked) => updateSettings({ textEnabled: checked })}
              label={te ? 'టెక్స్ట్ రిమైండర్' : 'Text Reminder'}
            />
          </div>

          <div className="flex items-center justify-between gap-3 py-3">
            <div className="flex min-w-0 items-start gap-2.5">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFF7ED] text-[#F97316]">
                <Repeat className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[13.5px] font-extrabold text-[#0B4D2E]">
                  {te ? 'వాయిస్ పునరావృతం' : 'Repeat Voice'}
                </p>
                <p className="text-[11px] font-semibold text-[#4B5C50]">
                  {te
                    ? 'పూర్తి నొక్కకపోతే 1, 5, 15 నిమిషాలకు (గరిష్టం 3 సార్లు)'
                    : 'If not Done: repeats at 1, 5, 15 min (max 3 times)'}
                </p>
              </div>
            </div>
            <ToggleSwitch
              checked={settings.repeatVoiceEnabled}
              onChange={(checked) => updateSettings({ repeatVoiceEnabled: checked })}
              label={te ? 'వాయిస్ పునరావృతం' : 'Repeat Voice'}
            />
          </div>
        </div>
      </section>

      {/* Voice Volume + Test Voice Card */}
      <section className="rounded-[20px] border border-[#0B4D2E]/12 bg-white p-4 shadow-[0_3px_12px_rgba(11,77,46,0.06)]">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[14px] font-extrabold text-[#0B4D2E]">
            {te ? 'వాయిస్ వాల్యూమ్' : 'Voice Volume'}
          </h2>
          <span className="rounded-xl bg-[#FFF7ED] px-2.5 py-1 text-xs font-extrabold text-[#F97316] tabular-nums">
            {settings.voiceVolume}%
          </span>
        </div>

        <p className="mt-1 text-[11px] font-semibold text-[#4B5C50]">
          {te
            ? 'రిమైండర్ వాయిస్ కోసం ప్రత్యేక శబ్ద స్థాయి'
            : 'Dedicated volume level for reminder voice alerts'}
        </p>

        <div className="mt-3 flex items-center gap-3">
          <VolumeX className="h-4.5 w-4.5 shrink-0 text-[#4B5C50]" />
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={settings.voiceVolume}
            onChange={(e) => updateSettings({ voiceVolume: Number(e.target.value) })}
            aria-label={te ? 'వాయిస్ వాల్యూమ్' : 'Voice Volume'}
            className="h-2.5 flex-1 cursor-pointer appearance-none rounded-full bg-[#EFECE4] accent-[#F97316]"
          />
          <Volume2 className="h-4.5 w-4.5 shrink-0 text-[#0B4D2E]" />
        </div>

        <button
          type="button"
          onClick={handleTestVoice}
          className="mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#F97316] px-4 text-sm font-extrabold text-white shadow-[0_4px_14px_rgba(249,115,22,0.3)] active:scale-[0.98]"
        >
          <Volume2 className="h-5 w-5" />
          <span>{te ? 'వాయిస్ పరీక్షించు' : 'Test Voice'}</span>
        </button>
      </section>

      {/* Quiet Hours Card */}
      <section className="rounded-[20px] border border-[#0B4D2E]/12 bg-white p-4 shadow-[0_3px_12px_rgba(11,77,46,0.06)]">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-start gap-2.5">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0B4D2E]/10 text-[#0B4D2E]">
              <Moon className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[14px] font-extrabold text-[#0B4D2E]">
                {te ? 'నిశ్శబ్ద సమయం' : 'Quiet Hours'}
              </p>
              <p className="text-[11px] font-semibold text-[#4B5C50]">
                {te
                  ? 'ఈ సమయంలో వాయిస్ వినిపించదు, టెక్స్ట్ నోటిఫికేషన్ మాత్రమే వస్తుంది'
                  : 'No voice plays during Quiet Hours, text notification only'}
              </p>
            </div>
          </div>
          <ToggleSwitch
            checked={settings.quietHoursEnabled}
            onChange={(checked) => updateSettings({ quietHoursEnabled: checked })}
            label={te ? 'నిశ్శబ్ద సమయం' : 'Quiet Hours'}
          />
        </div>

        <div className="mt-3 grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-[11px] font-extrabold text-[#0B4D2E]">
              {te ? 'ప్రారంభ సమయం' : 'Start Time'}
            </label>
            <input
              type="time"
              value={settings.quietStart}
              disabled={!settings.quietHoursEnabled}
              onChange={(e) => updateSettings({ quietStart: e.target.value || '22:00' })}
              className="min-h-[44px] w-full rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-3 text-sm font-bold text-[#0B4D2E] disabled:opacity-50"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-extrabold text-[#0B4D2E]">
              {te ? 'ముగింపు సమయం' : 'End Time'}
            </label>
            <input
              type="time"
              value={settings.quietEnd}
              disabled={!settings.quietHoursEnabled}
              onChange={(e) => updateSettings({ quietEnd: e.target.value || '06:00' })}
              className="min-h-[44px] w-full rounded-xl border border-[#0B4D2E]/20 bg-[#FFFDF0] px-3 text-sm font-bold text-[#0B4D2E] disabled:opacity-50"
            />
          </div>
        </div>

        {quietActiveNow && (
          <div className="mt-3 flex items-center gap-2 rounded-xl bg-[#FFF7ED] px-3 py-2 text-[11.5px] font-bold text-[#C2410C]">
            <Clock className="h-4 w-4 shrink-0" />
            <span>
              {te
                ? 'ప్రస్తుతం నిశ్శబ్ద సమయం నడుస్తోంది. టెక్స్ట్ మాత్రమే వస్తుంది.'
                : 'Quiet Hours are active now. Text notifications only.'}
            </span>
          </div>
        )}
      </section>

      {/* Permissions & Reliability Card */}
      <section className="rounded-[20px] border border-[#0B4D2E]/12 bg-white p-4 shadow-[0_3px_12px_rgba(11,77,46,0.06)]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BellRing className="h-5 w-5 text-[#F97316]" />
            <h2 className="text-[14px] font-extrabold text-[#0B4D2E]">
              {te ? 'అనుమతులు మరియు విశ్వసనీయత' : 'Permissions & Reliability'}
            </h2>
          </div>
          {notifStatus === 'granted' ? (
            <span className="inline-flex items-center gap-1 rounded-xl bg-[#ECFDF3] px-2.5 py-1 text-[10.5px] font-extrabold text-[#0B4D2E]">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#16A34A]" />
              {te ? 'అనుమతించబడింది' : 'Allowed'}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-xl bg-[#FFF7ED] px-2.5 py-1 text-[10.5px] font-extrabold text-[#C2410C]">
              <AlertTriangle className="h-3.5 w-3.5 text-[#F97316]" />
              {te ? 'అవసరం' : 'Required'}
            </span>
          )}
        </div>

        {notifStatus !== 'granted' && (
          <div className="mt-3 rounded-2xl border border-[#F97316]/35 bg-[#FFF7ED] p-3">
            <div className="flex items-start gap-2">
              <ShieldAlert className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[#F97316]" />
              <p className="text-[12px] font-extrabold leading-snug text-[#C2410C]">
                {te
                  ? 'అనుమతి లేకుండా వాయిస్ రిమైండర్ పనిచేయదు.'
                  : 'Voice reminder will not work without permission.'}
              </p>
            </div>
            {notifStatus !== 'unsupported' && (
              <button
                type="button"
                onClick={handleRequestPermission}
                className="mt-2.5 min-h-[42px] w-full rounded-xl bg-[#F97316] text-xs font-extrabold text-white active:scale-[0.98]"
              >
                {te ? 'నోటిఫికేషన్ అనుమతి ఇవ్వండి' : 'Allow Notification Permission'}
              </button>
            )}
          </div>
        )}

        <div className="mt-3 space-y-2 rounded-2xl bg-[#FFFDF0] p-3 border border-[#0B4D2E]/10">
          <div className="flex items-start gap-2">
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#0B4D2E]" />
            <p className="text-[11.5px] font-semibold leading-snug text-[#0B4D2E]">
              {te
                ? 'ఖచ్చితమైన అలారం అనుమతి: సమయానికి రిమైండర్ రావడానికి ఫోన్ సెట్టింగ్‌లలో అలారం మరియు రిమైండర్ అనుమతిని ఆన్ ఉంచండి.'
                : 'Exact Alarm Permission: Keep Alarms & Reminders allowed in phone Settings so alerts trigger on time.'}
            </p>
          </div>
          <div className="flex items-start gap-2">
            <BatteryCharging className="mt-0.5 h-4 w-4 shrink-0 text-[#0B4D2E]" />
            <p className="text-[11.5px] font-semibold leading-snug text-[#0B4D2E]">
              {te
                ? 'బ్యాటరీ ఆప్టిమైజేషన్ ఆఫ్ చేయండి: యాప్ మూసివేసినప్పుడు అలర్ట్‌లు ఆగిపోకుండా ఉండటానికి బ్యాటరీ ఆప్టిమైజేషన్‌ను ఆఫ్ చేయండి.'
                : 'Disable Battery Optimization: Turn off battery optimization for this app so background reminders are not delayed.'}
            </p>
          </div>
        </div>
      </section>

      {toast && (
        <div className="pointer-events-none fixed bottom-20 left-1/2 z-50 w-[max-content] max-w-[90vw] -translate-x-1/2 rounded-full bg-[#0B4D2E] px-4 py-2 text-center text-xs font-extrabold text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
