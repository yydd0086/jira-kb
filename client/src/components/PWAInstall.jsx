import { useState, useEffect } from 'react';

export default function PWAInstall({ apiUrl }) {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [showBanner, setShowBanner] = useState(false);

  useEffect(() => {
    // 判断是否已安装 PWA
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches;
    if (isStandalone) return;

    const handler = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setShowBanner(true);
    };

    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') setShowBanner(false);
    setDeferredPrompt(null);
  };

  if (!showBanner) return null;

  return (
    <div className="fixed bottom-4 left-4 right-4 bg-white border border-gray-200 rounded-xl shadow-lg p-4 flex items-center justify-between z-50 max-w-md mx-auto">
      <div className="flex items-center gap-3">
        <span className="text-2xl">📲</span>
        <div>
          <p className="font-medium text-gray-900">安装到桌面</p>
          <p className="text-sm text-gray-500">添加到主屏幕，随时访问</p>
        </div>
      </div>
      <button
        onClick={handleInstall}
        className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700"
      >
        安装
      </button>
    </div>
  );
}
