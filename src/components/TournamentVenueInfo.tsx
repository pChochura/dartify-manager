import Link from "next/link";
import { Building2, MapPin } from "@/components/icons";

interface TournamentVenueInfoProps {
  venueName?: string | null;
  venueAddress?: string | null;
  clubName?: string | null;
  clubSlug?: string | null;
}

/** Hosting club (linked to its page when known, otherwise the venue name) followed by the address. */
export function TournamentVenueInfo({
  venueName,
  venueAddress,
  clubName,
  clubSlug,
}: TournamentVenueInfoProps) {
  const name = clubName || venueName;
  if (!name && !venueAddress) return null;

  return (
    <div className="flex items-center gap-1.5 text-xs text-muted-foreground truncate">
      {name && (
        <span className="flex items-center gap-1.5 font-medium text-foreground/90 truncate shrink-0">
          <Building2 className="size-3.5 text-primary shrink-0" />
          {clubName && clubSlug ? (
            <Link
              href={`/clubs/${clubSlug}`}
              onClick={(e) => e.stopPropagation()}
              className="truncate hover:text-primary hover:underline underline-offset-2 transition-colors"
            >
              {clubName}
            </Link>
          ) : (
            <span className="truncate">{name}</span>
          )}
        </span>
      )}
      {name && venueAddress && (
        <span className="text-border/60 select-none">•</span>
      )}
      {venueAddress && (
        <span className="flex items-center gap-1 truncate text-muted-foreground min-w-0">
          <MapPin className="size-3 text-muted-foreground shrink-0" />
          <span className="truncate">{venueAddress}</span>
        </span>
      )}
    </div>
  );
}
