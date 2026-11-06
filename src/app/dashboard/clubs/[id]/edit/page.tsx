import { redirect, RedirectType } from 'next/navigation';

interface EditClubPageProps {
  params: {
    id: string;
  };
}

export default function EditClubPage({ params }: EditClubPageProps) {
  redirect(`/dashboard/clubs/${params.id}?tab=settings`, RedirectType.replace);
}
