import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { parseEther } from 'ethers';
import { Check, Copy, Download, QrCode, Share2 } from 'lucide-react';
import { TATA_CHAIN_CONFIG } from '../config/chain';

type QrPayloadMode = 'address' | 'eip681';

interface AddressQrCardProps {
  address: string;
  isContract?: boolean;
}

export function AddressQrCard({ address, isContract = false }: AddressQrCardProps) {
  const [mode, setMode] = useState<QrPayloadMode>('address');
  const [amountInput, setAmountInput] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [qrError, setQrError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  const { payload, amountError } = useMemo(() => {
    if (mode === 'address') {
      return { payload: address, amountError: null };
    }

    const baseUri = `ethereum:${address}@${TATA_CHAIN_CONFIG.chainIdDecimal}`;
    const trimmed = amountInput.trim();
    if (!trimmed) {
      return { payload: baseUri, amountError: null };
    }

    try {
      const wei = parseEther(trimmed);
      if (wei <= 0n) {
        return { payload: baseUri, amountError: 'Enter an amount greater than 0 TATA.' };
      }
      return { payload: `${baseUri}?value=${wei.toString()}`, amountError: null };
    } catch {
      return { payload: baseUri, amountError: 'Invalid TATA amount format.' };
    }
  }, [address, amountInput, mode]);

  useEffect(() => {
    let active = true;
    setQrError(null);

    QRCode.toDataURL(payload, {
      width: 240,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (active) {
          setQrDataUrl(url);
        }
      })
      .catch((err) => {
        if (active) {
          setQrDataUrl(null);
          setQrError(err instanceof Error ? err.message : 'Unable to generate QR code');
        }
      });

    return () => {
      active = false;
    };
  }, [payload]);

  const handleCopyPayload = async () => {
    try {
      await navigator.clipboard?.writeText(payload);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setShareFeedback('Clipboard permission denied.');
      setTimeout(() => setShareFeedback(null), 2000);
    }
  };

  const handleShare = async () => {
    const shareText =
      mode === 'eip681' && amountInput.trim() && !amountError
        ? `Send ${amountInput.trim()} TATA on ${TATA_CHAIN_CONFIG.chainName} (Chain ID ${TATA_CHAIN_CONFIG.chainIdDecimal}) to ${address}`
        : `My ${TATA_CHAIN_CONFIG.chainName} (TATA) wallet address: ${address}`;
    const shareUrl = typeof window !== 'undefined' ? window.location.href : undefined;

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${TATA_CHAIN_CONFIG.chainName} Wallet Address`,
          text: shareText,
          url: shareUrl,
        });
        setShareFeedback('Shared');
        setTimeout(() => setShareFeedback(null), 1800);
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return;
        }
      }
    }

    try {
      await navigator.clipboard?.writeText(payload);
      setShareFeedback('Copied to share');
      setTimeout(() => setShareFeedback(null), 1800);
    } catch {
      setShareFeedback('Unable to share');
      setTimeout(() => setShareFeedback(null), 1800);
    }
  };

  const downloadFilename = `tata-${isContract ? 'contract' : 'wallet'}-${address.slice(2, 8).toLowerCase()}.png`;

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900">
          <img
            src={TATA_CHAIN_CONFIG.logoUrl}
            alt="TATA"
            className="w-4 h-4 rounded-full object-cover shrink-0"
          />
          <QrCode className="w-4 h-4 text-teal-700" />
          <span>Scan &amp; Share Address</span>
        </div>
        <span className="text-[11px] font-mono text-slate-500">
          Chain {TATA_CHAIN_CONFIG.chainIdDecimal}
        </span>
      </div>

      {/* Mode Switcher */}
      <div className="grid grid-cols-2 gap-1 p-1 bg-slate-200/70 rounded-md text-xs font-medium">
        <button
          type="button"
          onClick={() => setMode('address')}
          className={`py-1.5 px-2 rounded transition-colors ${
            mode === 'address'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Wallet Address
        </button>
        <button
          type="button"
          onClick={() => setMode('eip681')}
          className={`py-1.5 px-2 rounded transition-colors ${
            mode === 'eip681'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Payment URI
        </button>
      </div>

      {mode === 'eip681' && (
        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1">
            Request Amount (TATA, optional)
          </label>
          <input
            type="number"
            step="any"
            min="0"
            value={amountInput}
            onChange={(e) => setAmountInput(e.target.value)}
            placeholder="e.g. 10.5"
            className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
          />
          {amountError && <p className="mt-1 text-[11px] text-red-700">{amountError}</p>}
        </div>
      )}

      {/* QR Canvas Preview */}
      <div className="flex flex-col items-center justify-center bg-white border border-slate-200 rounded-md p-3">
        {qrDataUrl ? (
          <img
            src={qrDataUrl}
            alt={`QR code for ${address}`}
            className="w-44 h-44 object-contain"
          />
        ) : (
          <div className="w-44 h-44 flex items-center justify-center text-xs text-slate-500 text-center">
            {qrError || 'Generating QR code...'}
          </div>
        )}
        <div className="mt-2 w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded text-[10px] font-mono text-slate-600 break-all text-center">
          {payload}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => void handleCopyPayload()}
          className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-md transition-colors"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>

        <button
          type="button"
          onClick={() => void handleShare()}
          className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-md transition-colors"
        >
          <Share2 className="w-3.5 h-3.5" />
          <span>{shareFeedback ? 'Done' : 'Share'}</span>
        </button>

        {qrDataUrl ? (
          <a
            href={qrDataUrl}
            download={downloadFilename}
            className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Save</span>
          </a>
        ) : (
          <button
            type="button"
            disabled
            className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-teal-700 opacity-50 rounded-md"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Save</span>
          </button>
        )}
      </div>

      {shareFeedback && (
        <div className="text-[11px] text-center text-teal-800 font-medium">{shareFeedback}</div>
      )}
    </div>
  );
}
