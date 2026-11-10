import Link from "next/link";
import { Building2, MapPin } from "@/components/icons";
import { cn } from "@/lib/utils";

interface TournamentVenueInfoProps {
  venueName?: string | null;
  venueAddress?: string | null;
  clubName?: string | null;
  clubSlug?: string | null;
  className?: string;
}

/** Hosting club (linked to its page when known, otherwise the venue name) followed by the address. */
export function TournamentVenueInfo({
  venueName,
  venueAddress,
  clubName,
  clubSlug,
  className,
}: TournamentVenueInfoProps) {
  const name = clubName || venueName;
  if (!name && !venueAddress) return null;

  return (
    <div className={cn("flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground min-w-0 max-w-full", className)}>
      {name && (
        <span className="inline-flex items-center gap-1.5 font-medium text-foreground/90 min-w-0 max-w-full">
          <Building2 className="size-3.5 text-primary shrink-0" />
          {clubName && clubSlug ? (
            <Link
              href={`/clubs/${clubSlug}`}
              onClick={(e) => e.stopPropagation()}
              className="truncate hover:text-primary hover:underline underline-offset-2 transition-colors min-w-0"
            >
              {clubName}
            </Link>
          ) : (
            <span className="truncate min-w-0">{name}</span>
          )}
        </span>
      )}
      {name && venueAddress && (
        <span className="text-border/60 select-none hidden sm:inline">•</span>
      )}
      {venueAddress && (
        <span className="inline-flex items-center gap-1 text-muted-foreground min-w-0 max-w-full">
          <MapPin className="size-3 text-muted-foreground shrink-0" />
          <span className="truncate min-w-0">{venueAddress}</span>
        </span>
      )}
    </div>
  );
}
