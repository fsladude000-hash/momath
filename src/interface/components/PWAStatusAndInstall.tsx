import { useState } from 'react';
import { Download, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="w-full py-2 px-3 rounded-md border border-cyan-500/45 bg-cyan-500/10 text-cyan-200 hover:bg-cyan-500/20 text-xs font-semibold transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>Install Offline App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="w-full py-2 px-3 rounded-md border border-cyan-500/45 bg-cyan-500/10 text-cyan-200 hover:bg-cyan-500/20 text-xs font-semibold transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span>Install Offline App</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
            <div className="w-full max-w-sm rounded-lg border border-slate-700 bg-[#080d1a] p-5 text-slate-200">
              <h3 className="font-display text-sm font-bold text-white">
                Install COSIM MATH 16 on iOS
              </h3>
              <p className="mt-2 text-xs text-slate-300 leading-relaxed">
                1. Tap the <strong>Share</strong> button in Safari&apos;s toolbar.
                <br />
                2. Scroll down and choose <strong>Add to Home Screen</strong> to use offline.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full rounded-md border border-slate-700 bg-slate-800 py-2 text-xs font-semibold text-white hover:bg-slate-700 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="pointer-events-none absolute top-14 right-3 lg:top-3 lg:right-4 z-30 flex items-center gap-2 rounded-md border border-amber-400/50 bg-[#080d1a]/95 px-2.5 py-1.5 text-[11px] font-medium text-amber-200"
    >
      <WifiOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
      <span>Offline Mode — Cached</span>
    </div>
  );
}
