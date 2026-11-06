import { redirect, RedirectType } from 'next/navigation';

export default function TournamentsRootPage() {
  redirect('/join', RedirectType.replace);
}
