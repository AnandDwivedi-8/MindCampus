import { useEffect, useRef } from 'react';
import { AlertTriangle, Check, Copy, Phone, ShieldAlert, X } from 'lucide-react';
import { useState } from 'react';

export default function CrisisModal({ isOpen, onClose, crisisData }) {
  const resources = crisisData || {};
  const numbers = resources.emergency_numbers?.length
    ? resources.emergency_numbers
    : [{ label: 'Local emergency services', number: '112', tel: '112' }];
  const actions = resources.actions?.length
    ? resources.actions
    : ['If you may act soon, call local emergency services or go to the nearest emergency department.'];
  const dialogRef = useRef(null);
  const [callMessage, setCallMessage] = useState('');

  useEffect(() => {
    if (!isOpen) return undefined;

    const previousFocus = document.activeElement;
    const dialog = dialogRef.current;
    const focusableSelector =
      'button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const focusFirstElement = () => dialog?.querySelector(focusableSelector)?.focus();
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab' || !dialog) return;

      const focusableElements = [...dialog.querySelectorAll(focusableSelector)];
      if (!focusableElements.length) return;
      const first = focusableElements[0];
      const last = focusableElements[focusableElements.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKeyDown);
    focusFirstElement();

    return () => {
      document.body.style.overflow = '';
      document.removeEventListener('keydown', handleKeyDown);
      if (previousFocus instanceof HTMLElement) previousFocus.focus();
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const primaryNumber = numbers[0]?.number || '112';
  const primaryTel = numbers[0]?.tel || primaryNumber;
  const handleCallNow = async (event) => {
    if (!/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)) {
      event.preventDefault();
      try {
        await navigator.clipboard.writeText(primaryNumber);
        setCallMessage(`Number ${primaryNumber} copied. Use a phone or calling app to place the call.`);
      } catch {
        setCallMessage(`Call ${primaryNumber} from your phone or a calling app.`);
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="w-full max-w-lg rounded-3xl border border-red-500/50 bg-slate-900/95 p-6 shadow-2xl shadow-red-900/30"
        role="dialog"
        aria-modal="true"
        aria-labelledby="crisis-title"
        aria-describedby="crisis-description"
      >
        <div className="mb-5 flex items-start justify-between gap-3 rounded-2xl border border-red-400/40 bg-red-500/10 p-3 text-red-100">
          <div className="flex items-center gap-3">
            <ShieldAlert className="h-6 w-6 text-red-400" />
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-red-300">Emergency Support</p>
              <h3 id="crisis-title" className="text-xl font-bold">Immediate help is available</h3>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close emergency support dialog" className="rounded-lg p-1 text-red-200 hover:bg-red-500/20">
            <X className="h-5 w-5" />
          </button>
        </div>

        <p id="crisis-description" className="mb-4 text-sm leading-6 text-slate-200">
          You do not have to handle this alone. If you are in immediate danger, call emergency services now.
        </p>

        <div className="space-y-3 text-sm text-slate-200" aria-label="Emergency contacts">
          {numbers.map((resource) => (
            <div key={resource.tel} className="flex items-center justify-between rounded-xl border border-slate-700 bg-slate-800/60 px-3 py-2">
              <span className="flex items-center gap-2 font-medium text-white">
                <Phone className="h-4 w-4 text-red-400" /> {resource.label}
              </span>
              <a href={`tel:${resource.tel}`} className="font-semibold text-red-300 underline">
                {resource.number}
              </a>
            </div>
          ))}
        </div>

        <div className="mt-6 rounded-2xl border border-amber-400/40 bg-amber-500/10 p-4 text-sm text-amber-100">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 text-amber-400" />
            <div>
              <p className="font-semibold">Right now</p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                {actions.map((action) => <li key={action}>{action}</li>)}
              </ul>
            </div>
          </div>
          <p className="mt-4 text-xs text-slate-400">
            {resources.disclaimer || 'Numbers vary by location. If a number is unavailable, contact your local emergency service.'}
          </p>
          {callMessage && (
            <p className="mt-3 flex items-center gap-2 text-xs text-emerald-200" role="status">
              <Check className="h-4 w-4" />
              {callMessage}
            </p>
          )}
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-700"
          >
            Stay Here
          </button>
          <a
            href={`tel:${primaryTel}`}
            onClick={handleCallNow}
            className="rounded-xl bg-gradient-to-r from-red-500 to-rose-500 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-red-500/25"
          >
            <Phone className="mr-2 inline h-4 w-4" />
            Call {primaryNumber}
          </a>
          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(primaryNumber);
                setCallMessage(`Number ${primaryNumber} copied to your clipboard.`);
              } catch {
                setCallMessage(`Call ${primaryNumber} from your phone or a calling app.`);
              }
            }}
            className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm font-medium text-slate-200 hover:bg-slate-700"
            aria-label={`Copy emergency number ${primaryNumber}`}
          >
            <Copy className="inline h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
