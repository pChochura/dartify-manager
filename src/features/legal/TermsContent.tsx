import type { TocItem } from './LegalDocumentLayout';
import { LEGAL_CONFIG } from './legal-config';

export const termsTocEn: TocItem[] = [
  { id: 'general', label: 'General Provisions' },
  { id: 'accounts', label: 'User Accounts & Access Roles' },
  { id: 'tournaments', label: 'Tournament & Scoring Management' },
  { id: 'fair-play', label: 'Fair Play & Acceptable Use' },
  { id: 'fees', label: 'Tournament Fees & Monetary Policies' },
  { id: 'availability', label: 'Service Availability & Disclaimer' },
  { id: 'intellectual-property', label: 'Intellectual Property' },
  { id: 'termination', label: 'Suspension & Termination' },
  { id: 'complaints', label: 'Complaints & Support' },
  { id: 'governing-law', label: 'Governing Law & Final Provisions' },
];

export const termsTocPl: TocItem[] = [
  { id: 'general', label: 'Postanowienia ogólne' },
  { id: 'accounts', label: 'Rejestracja i rodzaje kont' },
  { id: 'tournaments', label: 'Prowadzenie turniejów i tablica wyników' },
  { id: 'fair-play', label: 'Zasady fair play i zakaz nadużyć' },
  { id: 'fees', label: 'Wpisowe i opłaty turniejowe' },
  { id: 'availability', label: 'Dostępność usługi i ograniczenie odpowiedzialności' },
  { id: 'intellectual-property', label: 'Własność intelektualna' },
  { id: 'termination', label: 'Zawieszenie i usunięcie konta' },
  { id: 'complaints', label: 'Reklamacje i wsparcie techniczne' },
  { id: 'governing-law', label: 'Prawo właściwe i postanowienia końcowe' },
];

export function TermsContent({ locale }: { locale: 'en' | 'pl' }) {
  if (locale === 'pl') {
    return (
      <div className="flex flex-col gap-10">
        <section id="general" className="scroll-mt-24 flex flex-col gap-3">
          <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2 pb-2 border-b border-border/40">
            <span>1. Postanowienia ogólne</span>
          </h2>
          <p>
            Niniejszy Regulamin określa zasady korzystania z platformy internetowej <strong>{LEGAL_CONFIG.brandName}</strong> (&quot;Serwis&quot;), w tym systemu zarządzania turniejami, elektronicznych tablic punktowych dla stanowisk tarczowych (chalkboard / scorer) oraz ekranów TV prezentujących wyniki na żywo.
          </p>
          <div className="rounded-xl border border-border/60 bg-card/25 p-4 text-xs sm:text-sm flex flex-col gap-1.5">
            <span className="font-bold text-foreground">Podmiot prowadzący Serwis:</span>
            <span>{LEGAL_CONFIG.legalEntityName}</span>
            <span>Adres siedziby: {LEGAL_CONFIG.address.formattedPl}</span>
            <span>NIP: <span className="font-mono">{LEGAL_CONFIG.nip}</span></span>
            <span>E-mail: <a href={`mailto:${LEGAL_CONFIG.contact.generalEmail}`} className="text-primary hover:underline font-mono">{LEGAL_CONFIG.contact.generalEmail}</a></span>
            <span>Telefon: <a href={`tel:${LEGAL_CONFIG.contact.phoneRaw}`} className="text-foreground hover:underline font-mono">{LEGAL_CONFIG.contact.phone}</a></span>
          </div>
          <p>
            Rozpoczęcie korzystania z Serwisu lub rejestracja konta jest równoznaczna z akceptacją niniejszego Regulaminu oraz Polityki prywatności.
          </p>
        </section>

        <section id="accounts" className="scroll-mt-24 flex flex-col gap-3">
          <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2 pb-2 border-b border-border/40">
            <span>2. Rejestracja i rodzaje kont</span>
          </h2>
          <p>W Serwisie wyróżnia się dwa główne profile użytkowników:</p>
          <ul className="list-disc list-inside space-y-2 ps-2">
            <li>
              <strong>Gracz (Player):</strong> profil umożliwiający śledzenie własnych statystyk, udział w rozgrywkach, podgląd przypisanych tarcz oraz weryfikację pozycji w drabinkach turniejowych.
            </li>
            <li>
              <strong>Organizator (Organizer):</strong> konto dedykowane zarządcom klubów i lig dartowych, umożliwiające tworzenie turniejów, konfigurację faz grupowych i pucharowych, generowanie kodów PIN stanowisk oraz zarządzanie harmonogramem meczów.
            </li>
          </ul>
          <p>
            Użytkownik zobowiązany jest do podawania prawdziwych informacji, ochrony poufności danych logowania i nieudostępniania hasła osobom trzecim.
          </p>
        </section>

        <section id="tournaments" className="scroll-mt-24 flex flex-col gap-3">
          <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2 pb-2 border-b border-border/40">
            <span>3. Prowadzenie turniejów i tablica wyników</span>
          </h2>
          <p>
            Organizator ponosi wyłączną odpowiedzialność za prawidłowy przebieg turnieju w lokalu, w tym potwierdzanie obecności zawodników (*check-in*), zatwierdzanie protokołów meczowych oraz przestrzeganie lokalnych zasad bezpieczeństwa w klubie.
          </p>
          <p>
            System Dartify automatyzuje generowanie drabinek, przydział wolnych tarcz i synchronizację na ekranach TV zgodnie ze zdefiniowanymi parametrami rozgrywek.
          </p>
        </section>

        <section id="fair-play" className="scroll-mt-24 flex flex-col gap-3">
          <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2 pb-2 border-b border-border/40">
            <span>4. Zasady fair play i zakaz nadużyć</span>
          </h2>
          <p>Użytkownicy zobowiązani są do zachowania zasad sportowego fair play. Bezwzględnie zabrania się:</p>
          <ul className="list-disc list-inside space-y-1.5 ps-2">
            <li>Świadomego wprowadzania fałszywych wyników rzutów na stanowiskach liczących.</li>
            <li>Nieautoryzowanego przełamywania zabezpieczeń stanowisk (np. prób odgadywania kodów PIN tarcz).</li>
            <li>Używania obraźliwych, wulgarnych lub naruszających dobra osobiste pseudonimów zawodników.</li>
            <li>Stosowania botów, skryptów automatyzujących lub działań zakłócających funkcjonowanie infrastruktury Realtime WebSocket.</li>
          </ul>
        </section>

        <section id="fees" className="scroll-mt-24 flex flex-col gap-3">
          <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2 pb-2 border-b border-border/40">
            <span>5. Wpisowe i opłaty turniejowe</span>
          </h2>
          <p>
            Dartify dostarcza oprogramowanie usprawniające organizację i liczenie turniejów. Wszelkie opłaty wpisowe pobierane od graczy na miejscu przez organizatorów turniejów są rozliczane bezpośrednio pomiędzy organizatorem a zawodnikami.
          </p>
          <p>
            Dartify nie jest pośrednikiem płatności ani depozytariuszem nagród finansowych turniejów lokalnych, chyba że odrębny moduł komercyjny stanowi inaczej.
          </p>
        </section>

        <section id="availability" className="scroll-mt-24 flex flex-col gap-3">
          <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2 pb-2 border-b border-border/40">
            <span>6. Dostępność usługi i ograniczenie odpowiedzialności</span>
          </h2>
          <p>
            Serwis świadczony jest w formule &quot;as-is&quot; (w stanie, w jakim się znajduje). Dokładamy najwyższych starań, aby system działał nieprzerwanie, stabilnie i z minimalnym opóźnieniem.
          </p>
          <p>
            Dartify nie ponosi odpowiedzialności za przerwy w turnieju wynikające z awarii lokalnych sieci Wi-Fi w klubach, przerw w dostawie prądu, uszkodzeń fizycznych tabletów ani za decyzje sędziowskie podejmowane przez organizatorów turnieju.
          </p>
        </section>

        <section id="intellectual-property" className="scroll-mt-24 flex flex-col gap-3">
          <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2 pb-2 border-b border-border/40">
            <span>7. Własność intelektualna</span>
          </h2>
          <p>
            Wszelkie prawa do Serwisu Dartify, w tym do kodu źródłowego, architektury, rozwiązań interfejsowych, logotypów i elementów wizualnych, przysługują podmiotowi prowadzącemu Serwis i podlegają ochronie prawnej. Zabronione jest kopiowanie, dekompilacja lub wykorzystywanie elementów serwisu bez uprzedniej zgody.
          </p>
        </section>

        <section id="termination" className="scroll-mt-24 flex flex-col gap-3">
          <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2 pb-2 border-b border-border/40">
            <span>8. Zawieszenie i usunięcie konta</span>
          </h2>
          <p>
            Użytkownik może w każdej chwili zrezygnować z korzystania z konta, wnioskując o jego usunięcie. W przypadku rażącego naruszenia Regulaminu, w szczególności fałszowania wyników lub prób naruszenia bezpieczeństwa serwerów, operator zastrzega sobie prawo do czasowego zablokowania lub trwałego usunięcia profilu użytkownika.
          </p>
        </section>

        <section id="complaints" className="scroll-mt-24 flex flex-col gap-3">
          <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2 pb-2 border-b border-border/40">
            <span>9. Reklamacje i wsparcie techniczne</span>
          </h2>
          <p>
            Wszelkie uwagi dotyczące funkcjonowania Serwisu, błędy techniczne oraz reklamacje można zgłaszać drogą elektroniczną na dedykowany adres: <a href={`mailto:${LEGAL_CONFIG.contact.termsEmail}`} className="text-primary hover:underline font-mono">{LEGAL_CONFIG.contact.termsEmail}</a> lub telefonicznie pod numerem: <a href={`tel:${LEGAL_CONFIG.contact.phoneRaw}`} className="text-foreground hover:underline font-mono">{LEGAL_CONFIG.contact.phone}</a>.
          </p>
          <p>
            Zgłoszenia rozpatrywane są w możliwie najkrótszym terminie, nie dłuższym niż {LEGAL_CONFIG.jurisdiction.complaintResponseDays} dni roboczych od daty wpłynięcia zgłoszenia.
          </p>
        </section>

        <section id="governing-law" className="scroll-mt-24 flex flex-col gap-3">
          <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2 pb-2 border-b border-border/40">
            <span>10. Prawo właściwe i postanowienia końcowe</span>
          </h2>
          <p>
            Prawem właściwym dla zobowiązań wynikających z niniejszego Regulaminu jest {LEGAL_CONFIG.jurisdiction.governingLawPl}. Ewentualne spory będą rozstrzygane w pierwszej kolejności na drodze polubownej, a w razie braku porozumienia – przez {LEGAL_CONFIG.jurisdiction.courtVenuePl}.
          </p>
        </section>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-10">
      <section id="general" className="scroll-mt-24 flex flex-col gap-3">
        <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2 pb-2 border-b border-border/40">
          <span>1. General Provisions</span>
        </h2>
        <p>
          These Terms of Use govern access to and utilization of the <strong>{LEGAL_CONFIG.brandName}</strong> platform (&quot;Service&quot;), including tournament bracket engines, digital scoring stations (chalkboard/scorer), and live TV broadcast displays.
        </p>
        <div className="rounded-xl border border-border/60 bg-card/25 p-4 text-xs sm:text-sm flex flex-col gap-1.5">
          <span className="font-bold text-foreground">Service Operator:</span>
          <span>{LEGAL_CONFIG.legalEntityName}</span>
          <span>Registered seat: {LEGAL_CONFIG.address.formattedEn}</span>
          <span>Tax ID (NIP): <span className="font-mono">{LEGAL_CONFIG.nip}</span></span>
          <span>Email: <a href={`mailto:${LEGAL_CONFIG.contact.generalEmail}`} className="text-primary hover:underline font-mono">{LEGAL_CONFIG.contact.generalEmail}</a></span>
          <span>Phone: <a href={`tel:${LEGAL_CONFIG.contact.phoneRaw}`} className="text-foreground hover:underline font-mono">{LEGAL_CONFIG.contact.phone}</a></span>
        </div>
        <p>
          By creating an account or accessing the Service, you confirm your acceptance of these Terms of Use and the associated Privacy Policy.
        </p>
      </section>

      <section id="accounts" className="scroll-mt-24 flex flex-col gap-3">
        <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2 pb-2 border-b border-border/40">
          <span>2. User Accounts & Access Roles</span>
        </h2>
        <p>The Service provides two primary tiers of account functionality:</p>
        <ul className="list-disc list-inside space-y-2 ps-2">
          <li>
            <strong>Player:</strong> Enables darts players to monitor their historical statistics, join tournament brackets, receive board call notifications, and review active legs.
          </li>
          <li>
            <strong>Organizer:</strong> Tailored for club and tournament directors to create competitions, configure group and knockout phases, assign boards, and oversee match flow.
          </li>
        </ul>
        <p>
          Users must provide accurate information, preserve account confidentiality, and immediately report any unauthorized access to their profile.
        </p>
      </section>

      <section id="tournaments" className="scroll-mt-24 flex flex-col gap-3">
        <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2 pb-2 border-b border-border/40">
          <span>3. Tournament & Scoring Management</span>
        </h2>
        <p>
          Tournament organizers remain solely responsible for local venue operations, attendee verification (*check-in*), physical safety standards, and refereeing decisions during matches.
        </p>
        <p>
          Dartify automates match pairings, board allocations, and real-time live displays according to organizer parameters.
        </p>
      </section>

      <section id="fair-play" className="scroll-mt-24 flex flex-col gap-3">
        <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2 pb-2 border-b border-border/40">
          <span>4. Fair Play & Acceptable Use</span>
        </h2>
        <p>All participants and markers are expected to uphold sportsmanlike conduct. The following are strictly prohibited:</p>
        <ul className="list-disc list-inside space-y-1.5 ps-2">
          <li>Deliberately entering falsified scores or manipulating averages on chalkboard tablets.</li>
          <li>Attempting to bypass station security PINs or access unauthorized dartboard stations.</li>
          <li>Using offensive, defamatory, or unlawful player nicknames or club names.</li>
          <li>Running automated scripts, bots, or stress attacks against the Realtime WebSocket infrastructure.</li>
        </ul>
      </section>

      <section id="fees" className="scroll-mt-24 flex flex-col gap-3">
        <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2 pb-2 border-b border-border/40">
          <span>5. Tournament Fees & Monetary Policies</span>
        </h2>
        <p>
          Dartify is a software management platform. Any entry fees collected by independent organizers at local venues are handled directly between organizers and players.
        </p>
        <p>
          Dartify does not hold entry fees or prize pools in escrow unless explicit integrated checkout features are contracted under a separate billing agreement.
        </p>
      </section>

      <section id="availability" className="scroll-mt-24 flex flex-col gap-3">
        <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2 pb-2 border-b border-border/40">
          <span>6. Service Availability & Disclaimer</span>
        </h2>
        <p>
          The Service is provided on an &quot;as is&quot; and &quot;as available&quot; basis. While we strive for maximum reliability, Dartify is not liable for tournament delays caused by local venue Wi-Fi instability, tablet hardware failures, or power disruptions.
        </p>
      </section>

      <section id="intellectual-property" className="scroll-mt-24 flex flex-col gap-3">
        <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2 pb-2 border-b border-border/40">
          <span>7. Intellectual Property</span>
        </h2>
        <p>
          All copyrights, trademarks, software code, graphic designs, and algorithms embedded in Dartify are the proprietary property of the Service operator. Unauthorized reproduction or reverse engineering is prohibited.
        </p>
      </section>

      <section id="termination" className="scroll-mt-24 flex flex-col gap-3">
        <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2 pb-2 border-b border-border/40">
          <span>8. Suspension & Termination</span>
        </h2>
        <p>
          Users may close their account at any time. We reserve the right to suspend or terminate accounts that breach fair play rules, engage in fraudulent scoring, or compromise platform integrity.
        </p>
      </section>

      <section id="complaints" className="scroll-mt-24 flex flex-col gap-3">
        <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2 pb-2 border-b border-border/40">
          <span>9. Complaints & Support</span>
        </h2>
        <p>
          For technical support, inquiries, or complaints, contact us at: <a href={`mailto:${LEGAL_CONFIG.contact.termsEmail}`} className="text-primary hover:underline font-mono">{LEGAL_CONFIG.contact.termsEmail}</a> or by phone: <a href={`tel:${LEGAL_CONFIG.contact.phoneRaw}`} className="text-foreground hover:underline font-mono">{LEGAL_CONFIG.contact.phone}</a>.
        </p>
        <p>
          Complaints are reviewed within {LEGAL_CONFIG.jurisdiction.complaintResponseDays} business days from the date of submission.
        </p>
      </section>

      <section id="governing-law" className="scroll-mt-24 flex flex-col gap-3">
        <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2 pb-2 border-b border-border/40">
          <span>10. Governing Law & Final Provisions</span>
        </h2>
        <p>
          These Terms are governed by {LEGAL_CONFIG.jurisdiction.governingLawEn}. Any disputes that cannot be settled amicably shall be submitted to the {LEGAL_CONFIG.jurisdiction.courtVenueEn}.
        </p>
      </section>
    </div>
  );
}
