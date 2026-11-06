import { redirect, RedirectType } from 'next/navigation';

interface ShortStationProps {
  params: {
    slug: string;
    board: string;
  };
  searchParams?: {
    key?: string;
  };
}

export default function ShortStationRoute({ params, searchParams }: ShortStationProps) {
  const { slug, board } = params;
  const keyParam = searchParams?.key ? `&key=${encodeURIComponent(searchParams.key)}` : '';
  redirect(
    `/scorer?board=${encodeURIComponent(board)}&slug=${encodeURIComponent(slug)}${keyParam}`,
    RedirectType.replace
  );
}
