import { parseNakkaPlayerIdFromUrl } from '@/domain/integrations/nakka/mapper';
import {
  convertNakkaListToExtended,
  type ExtendedMatchRecord,
} from '@/domain/player/extended-stats';
import { NakkaHttpClient } from './client';

export interface LoadNakkaHistoryResult {
  success?: boolean;
  matches?: ExtendedMatchRecord[];
  resolvedName?: string;
  error?: string;
  status?: number;
}

const nakkaClient = new NakkaHttpClient();

/**
 * Resolves a Nakka player identifier and converts its raw n01 online history
 * into Dartify extended match records.
 */
export async function loadNakkaPlayerHistory(
  urlOrId: string
): Promise<LoadNakkaHistoryResult> {
  const resolvedId = parseNakkaPlayerIdFromUrl(urlOrId);
  if (!resolvedId) {
    return { error: 'Invalid Nakka profile URL or ID.', status: 400 };
  }

  const result = await nakkaClient.fetchPlayerHistory(resolvedId);
  if (!result.ok) {
    return {
      error: result.error.message,
      status: result.error.code === 'not_found' ? 404 : 502,
    };
  }

  const matches = convertNakkaListToExtended(
    result.value.rawMatches,
    result.value.queriedName
  );

  return {
    success: true,
    resolvedName: result.value.resolvedName,
    matches,
    status: 200,
  };
}
