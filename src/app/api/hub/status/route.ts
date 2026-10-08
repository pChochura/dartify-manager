import { NextResponse } from 'next/server';
import { getLocalHubConfig, getHubEndpoints } from '@/lib/local-hub/network';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const slug = searchParams.get('slug') || undefined;
  const tournamentId = searchParams.get('tournamentId') || undefined;
  const port = Number(searchParams.get('port')) || 8080;

  const config = getLocalHubConfig(port);
  const endpoints = getHubEndpoints({
    tournamentSlug: slug,
    tournamentId: tournamentId,
    port: config.port,
    ip: config.primaryIp,
  });

  return NextResponse.json({
    status: 'online',
    mode: 'local_hub',
    version: '2.0.0',
    config,
    endpoints,
    timestamp: new Date().toISOString(),
  });
}
