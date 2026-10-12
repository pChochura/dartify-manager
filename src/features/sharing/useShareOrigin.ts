'use client';

import { useEffect, useState } from 'react';
import { resolveShareOrigin } from '@/domain/sharing/share-origin';

/** Origin to embed in shareable links and QR codes, plus the detected LAN IP when available. */
export function useShareOrigin() {
  const [origin, setOrigin] = useState('');
  const [lanIp, setLanIp] = useState<string | null>(null);

  useEffect(() => {
    setOrigin(window.location.origin);
    fetch('/api/hub/status')
      .then((r) => r.json())
      .then((data) => {
        const ip = data?.config?.primaryIp;
        if (ip && ip !== '127.0.0.1') setLanIp(ip);
      })
      .catch(() => {});
  }, []);

  return { effectiveOrigin: resolveShareOrigin(origin, lanIp), lanIp };
}
