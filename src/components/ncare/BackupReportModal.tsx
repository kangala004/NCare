import { useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  MessageCircle,
  Upload,
  X,
} from 'lucide-react';
import type { Language, NCareStore } from '../../types';
import {
  buildWhatsAppFarmReport,
  computeFarmSummary,
  downloadFarmJsonBackup,
  exportFarmExcelCsv,
  parseFarmJsonBackup,
} from '../../utils/farmReport';

interface BackupReportModalProps {
  store: NCareStore;
  language: Language;
  onRestore: (nextStore: NCareStore) => void;
  onClose: () => void;
}

export function BackupReportModal({
  store,
  language,
  onRestore,
  onClose,
}: BackupReportModalProps) {
  const te = language === 'te';
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [copied, setCopied] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [pendingRestore, setPendingRestore] = useState<NCareStore | null>(null);

  const summary = computeFarmSummary(store);
  const reportText = buildWhatsAppFarmReport(store, te);
  const waUrl = `https://wa.me/?text=${encodeURIComponent(reportText)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(reportText);
      setCopied(true);
      setStatusMsg(te ? 'రిపోర్ట్ కాపీ అయింది!' : 'Report copied!');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setErrorMsg(te ? 'కాపీ చేయలేకపోయాం.' : 'Could not copy report.');
    }
  };

  const handleExcelDownload = () => {
    exportFarmExcelCsv(store);
    setErrorMsg('');
    setStatusMsg(te ? 'Excel/CSV రిపోర్ట్ డౌన్‌లోడ్ అయింది!' : 'Excel/CSV report downloaded!');
  };

  const handleBackupDownload = () => {
    downloadFarmJsonBackup(store);
    setErrorMsg('');
    setStatusMsg(te ? 'బ్యాకప్ ఫైల్ ఫోన్‌లో సేవ్ అయింది!' : 'Backup file downloaded!');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    setStatusMsg('');
    try {
      const text = await file.text();
      const restored = parseFarmJsonBackup(text);
      if (!restored) {
        setErrorMsg(
          te
            ? 'సరైన KodiMitra బ్యాకప్ ఫైల్ (.json) ఎంచుకోండి.'
            : 'Invalid KodiMitra backup (.json) file.'
        );
        return;
      }
      setPendingRestore(restored);
    } catch {
      setErrorMsg(te ? 'ఫైల్ చదవడం కుదరలేదు.' : 'Could not read backup file.');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const confirmRestore = () => {
    if (!pendingRestore) return;
    onRestore(pendingRestore);
    setPendingRestore(null);
    setErrorMsg('');
    setStatusMsg(te ? 'ఫామ్ డేటా విజయవంతంగా రీస్టోర్ అయింది!' : 'Farm data restored!');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[88vh] w-full max-w-[430px] overflow-y-auto rounded-t-[20px] bg-[#FFFBF0] p-4 shadow-2xl sm:rounded-[20px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-[16px] font-extrabold text-[#14532D]">
              {te ? 'బ్యాకప్ & రిపోర్ట్' : 'Backup & Report'}
            </h2>
            <p className="text-[10.5px] font-semibold text-[#4B5C50]">
              {te ? 'Excel / WhatsApp రిపోర్ట్ & JSON బ్యాకప్' : 'Export Excel, WhatsApp summary & JSON backup'}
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

        {/* Compact Summary Strip */}
        <div className="grid grid-cols-3 gap-2 rounded-2xl border border-[#EAE0C8] bg-white p-2.5 text-center">
          <div>
            <p className="text-[9.5px] font-bold text-[#4B5C50]">{te ? 'కోళ్లు' : 'Birds'}</p>
            <p className="text-[15px] font-extrabold text-[#14532D] tabular-nums">
              {summary.totalAlive}
            </p>
          </div>
          <div className="border-x border-[#F0E8D4]">
            <p className="text-[9.5px] font-bold text-[#4B5C50]">{te ? 'ఈ నెల గుడ్లు' : 'Month Eggs'}</p>
            <p className="text-[15px] font-extrabold text-[#14532D] tabular-nums">
              {summary.monthEggs}
            </p>
          </div>
          <div>
            <p className="text-[9.5px] font-bold text-[#4B5C50]">
              {summary.monthProfit >= 0 ? (te ? 'లాభం' : 'Profit') : (te ? 'నష్టం' : 'Loss')}
            </p>
            <p
              className={`text-[14px] font-extrabold tabular-nums ${
                summary.monthProfit >= 0 ? 'text-[#15803D]' : 'text-[#DC2626]'
              }`}
            >
              ₹{Math.abs(summary.monthProfit).toLocaleString('en-IN')}
            </p>
          </div>
        </div>

        {/* Share & Export Buttons */}
        <div className="mt-3 space-y-2">
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#FF7A00] text-[13px] font-extrabold text-white shadow-xs"
          >
            <MessageCircle className="h-4 w-4" />
            <span>{te ? 'WhatsApp లో రిపోర్ట్ షేర్ చేయండి' : 'Share Report on WhatsApp'}</span>
          </a>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleExcelDownload}
              className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#14532D] px-2 text-[12px] font-extrabold text-white shadow-xs"
            >
              <FileSpreadsheet className="h-4 w-4 shrink-0" />
              <span>{te ? 'Excel / CSV' : 'Excel / CSV'}</span>
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#14532D]/25 bg-white px-2 text-[12px] font-extrabold text-[#14532D]"
            >
              {copied ? <Check className="h-4 w-4 text-[#15803D]" /> : <Copy className="h-4 w-4" />}
              <span>{copied ? (te ? 'కాపీ అయింది' : 'Copied') : (te ? 'కాపీ చేయండి' : 'Copy Text')}</span>
            </button>
          </div>
        </div>

        {/* Backup & Restore Section */}
        <div className="mt-3 rounded-2xl border border-[#EAE0C8] bg-white p-3">
          <p className="text-[12px] font-extrabold text-[#14532D]">
            {te ? 'ఫోన్ బ్యాకప్ (JSON)' : 'Device Backup (JSON)'}
          </p>
          <p className="mt-0.5 text-[10px] font-semibold text-[#4B5C50]">
            {te
              ? 'ఫోన్ మారినప్పుడు లేదా డేటా పోకుండా ఉండటానికి బ్యాకప్ సేవ్ చేసి, తర్వాత రీస్టోర్ చేసుకోండి.'
              : 'Save a full backup file and restore anytime on a new phone.'}
          </p>

          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleBackupDownload}
              className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#14532D]/25 bg-[#F0FDF4] px-2 text-[11.5px] font-extrabold text-[#14532D]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{te ? 'బ్యాకప్ సేవ్' : 'Save Backup'}</span>
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#FF7A00]/40 bg-[#FFF8EB] px-2 text-[11.5px] font-extrabold text-[#92400E]"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>{te ? 'రీస్టోర్ చేయండి' : 'Restore File'}</span>
            </button>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            className="hidden"
          />

          {pendingRestore && (
            <div className="mt-2.5 rounded-xl border border-[#FDBA74] bg-[#FFF7ED] p-2.5">
              <p className="text-[11px] font-bold text-[#9A3412]">
                {te
                  ? `బ్యాకప్‌లో ${pendingRestore.batches.length} బ్యాచ్‌లు, ${pendingRestore.moneyEntries.length} లెక్కలు ఉన్నాయి. ప్రస్తుత డేటాను మార్చాలా?`
                  : `Found ${pendingRestore.batches.length} batches and ${pendingRestore.moneyEntries.length} money entries. Replace current data?`}
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPendingRestore(null)}
                  className="min-h-[34px] rounded-lg border border-[#EAE0C8] bg-white text-[11px] font-extrabold text-[#4B5C50]"
                >
                  {te ? 'రద్దు' : 'Cancel'}
                </button>
                <button
                  type="button"
                  onClick={confirmRestore}
                  className="min-h-[34px] rounded-lg bg-[#14532D] text-[11px] font-extrabold text-white"
                >
                  {te ? 'రీస్టోర్ చేయి' : 'Confirm Restore'}
                </button>
              </div>
            </div>
          )}
        </div>

        {statusMsg && (
          <p className="mt-2.5 rounded-xl border border-[#86EFAC] bg-[#DCFCE7] px-3 py-2 text-center text-[11px] font-extrabold text-[#14532D]">
            {statusMsg}
          </p>
        )}
        {errorMsg && (
          <p className="mt-2.5 rounded-xl border border-[#FCA5A5] bg-[#FEE2E2] px-3 py-2 text-center text-[11px] font-extrabold text-[#B91C1C]">
            {errorMsg}
          </p>
        )}
      </div>
    </div>
  );
}
