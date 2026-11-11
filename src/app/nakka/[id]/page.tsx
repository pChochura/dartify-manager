import { EphemeralTournamentView } from '@/features/nakka-viewer/EphemeralTournamentView';

interface PageProps {
  params: { id: string };
}

export default function NakkaTournamentPage({ params }: PageProps) {
  return <EphemeralTournamentView id={params.id} />;
}
