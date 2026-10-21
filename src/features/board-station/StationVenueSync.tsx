'use client';

import { useEffect } from 'react';
import { rememberStationVenue } from '@/lib/browser/station-storage';

export function StationVenueSync({ venueId }: { venueId?: string | null }) {
  useEffect(() => {
    if (venueId && venueId.trim()) {
      rememberStationVenue(venueId.trim());
    }
  }, [venueId]);

  return null;
}
