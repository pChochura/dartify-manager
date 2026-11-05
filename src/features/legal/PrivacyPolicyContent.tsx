import type { TocItem } from './LegalDocumentLayout';
import { LEGAL_CONFIG } from './legal-config';

export const privacyTocEn: TocItem[] = [
  { id: 'controller', label: 'Data Controller' },
  { id: 'data-collected', label: 'Categories of Data Collected' },
  { id: 'purposes-legal-bases', label: 'Purposes & Legal Bases' },
  { id: 'sports-archives', label: 'Sports Records & Public Brackets' },
  { id: 'cookies-storage', label: 'Cookies & Local Storage' },
  { id: 'subprocessors', label: 'Sub-processors & Hosting' },
  { id: 'retention', label: 'Data Retention Periods' },
  { id: 'user-rights', label: 'Your GDPR / RODO Rights' },
  { id: 'security', label: 'Data Security Measures' },
  { id: 'contact', label: 'Contact & Policy Updates' },
];

export const privacyTocPl: TocItem[] = [
  { id: 'controller', label: 'Administrator danych osobowych' },
  { id: 'data-collected', label: 'Kategorie gromadzonych danych' },
  { id: 'purposes-legal-bases', label: 'Cele i podstawy prawne przetwarzania' },
  { id: 'sports-archives', label: 'Wyniki sportowe i publiczne tabele' },
  { id: 'cookies-storage', label: 'Pliki cookies i pamięć podręczna' },
  { id: 'subprocessors', label: 'Podmioty przetwarzające i infrastruktura' },
  { id: 'retention', label: 'Okres przechowywania danych' },
  { id: 'user-rights', label: 'Prawa użytkownika (RODO)' },
  { id: 'security', label: 'Środki bezpieczeństwa danych' },
  { id: 'contact', label: 'Kontakt i zmiany polityki' },
];

export function PrivacyPolicyContent({ locale }: { locale: 'en' | 'pl' }) {
  if (locale === 'pl') {
    return (
      <div className="flex flex-col gap-10">
        <section id="controller" className="scroll-mt-24 flex flex-col gap-3">
          <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2 pb-2 border-b border-border/40">
            <span>1. Administrator danych osobowych</span>
          </h2>
          <p>
            Administratorem Twoich danych osobowych w rozumieniu Rozporządzenia Parlamentu Europejskiego i Rady (UE) 2016/679 z dnia 27 kwietnia 2016 r. (RODO) jest operator platformy <strong>{LEGAL_CONFIG.brandName}</strong>:
          </p>
          <div className="rounded-xl border border-border/60 bg-card/25 p-4 text-xs sm:text-sm flex flex-col gap-1.5">
            <span className="font-bold text-foreground">{LEGAL_CONFIG.legalEntityName}</span>
            <span>Adres siedziby: {LEGAL_CONFIG.address.formattedPl}</span>
            <span>NIP: <span className="font-mono">{LEGAL_CONFIG.nip}</span></span>
            <span>E-mail do spraw prywatności: <a href={`mailto:${LEGAL_CONFIG.contact.privacyEmail}`} className="text-primary hover:underline font-mono">{LEGAL_CONFIG.contact.privacyEmail}</a></span>
            <span>Telefon kontaktowy: <a href={`tel:${LEGAL_CONFIG.contact.phoneRaw}`} className="text-foreground hover:underline font-mono">{LEGAL_CONFIG.contact.phone}</a></span>
          </div>
          <p>
            W sprawach związanych z przetwarzaniem danych osobowych oraz realizacją praw wynikających z RODO możesz skontaktować się z nami pod dedykowanym adresem e-mail: <a href={`mailto:${LEGAL_CONFIG.contact.privacyEmail}`} className="text-primary hover:underline font-mono">{LEGAL_CONFIG.contact.privacyEmail}</a>.
          </p>
        </section>

        <section id="data-collected" className="scroll-mt-24 flex flex-col gap-3">
          <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2 pb-2 border-b border-border/40">
            <span>2. Kategorie gromadzonych danych</span>
          </h2>
          <p>W ramach świadczenia usług gromadzimy wyłącznie dane niezbędne do prawidłowego funkcjonowania platformy:</p>
          <ul className="list-disc list-inside space-y-2 ps-2">
            <li>
              <strong>Dane konta użytkownika (organizatorzy i gracze):</strong> adres e-mail, pseudonim lub imię i nazwisko (wyświetlana nazwa zawodnika), zaszyfrowany skrót hasła oraz identyfikatory ról systemowych.
            </li>
            <li>
              <strong>Dane sportowe i turniejowe:</strong> historia rzutów, średnie z 3 lotek, checkouty, maksymalne wyniki (np. 180s), wygrane i przegrane legi, obecność na turnieju, status wniesienia wpisowego oraz przypisanie do klubu lub ligi.
            </li>
            <li>
              <strong>Dane techniczne i sesyjne:</strong> tokeny aktywnych sesji urządzeń, adres IP, nagłówek przeglądarki (User-Agent), identyfikatory sparowanych tabletów liczących (station tokens) oraz kody PIN zabezpieczające stanowiska tarcz.
            </li>
          </ul>
        </section>

        <section id="purposes-legal-bases" className="scroll-mt-24 flex flex-col gap-3">
          <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2 pb-2 border-b border-border/40">
            <span>3. Cele i podstawy prawne przetwarzania</span>
          </h2>
          <p>Przetwarzamy dane osobowe zgodnie z następującymi podstawami prawnymi RODO:</p>
          <ul className="list-disc list-inside space-y-2 ps-2">
            <li>
              <strong>Art. 6 ust. 1 lit. b RODO (wykonanie umowy o świadczenie usług):</strong> rejestracja konta, tworzenie drabinek turniejowych, koordynacja meczów, obsługa elektronicznych tablic punktowych oraz synchronizacja wyników na żywo na ekranach TV.
            </li>
            <li>
              <strong>Art. 6 ust. 1 lit. f RODO (prawnie uzasadniony interes administratora):</strong> ochrona integralności rozgrywek dartowych, zapobieganie manipulacji wynikami, zabezpieczenie stacji liczących przed nieautoryzowanym dostępem, monitorowanie sesji pod kątem bezpieczeństwa oraz zachowanie historycznych statystyk sportowych.
            </li>
            <li>
              <strong>Art. 6 ust. 1 lit. c RODO (obowiązek prawny):</strong> realizacja obowiązków wynikających z przepisów prawa podatkowego lub wymogów dotyczących rozpatrywania reklamacji.
            </li>
          </ul>
        </section>

        <section id="sports-archives" className="scroll-mt-24 flex flex-col gap-3">
          <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2 pb-2 border-b border-border/40">
            <span>4. Wyniki sportowe i publiczne tabele turniejowe</span>
          </h2>
          <p>
            Dartify jest platformą zawodów sportowych. Z natury rywalizacji sportowej wyniki poszczególnych legów, średnie meczowe, przynależność ligowa i miejsca w drabinkach turniejowych są publicznie widoczne dla uczestników oraz kibiców (w tym na ekranach TV oraz stronach turnieju).
          </p>
          <div className="rounded-xl border border-border/60 bg-card/25 p-4 text-xs sm:text-sm">
            <strong className="text-foreground block mb-1">Archiwizacja i prawo do usunięcia danych (&quot;bycia zapomnianym&quot;):</strong>
            W przypadku zgłoszenia żądania usunięcia konta przez gracza, Twoje prywatne dane kontaktowe (adres e-mail, dane logowania) zostają trwale usunięte. Aby zapobiec wypaczeniu historii meczów rywali i zaburzeniu integralności zakończonych rozgrywek, historyczne zapisy rzutów zostają zanonimizowane (zastąpione ogólnym oznaczeniem &quot;Zawodnik zanonimizowany&quot;).
          </div>
        </section>

        <section id="cookies-storage" className="scroll-mt-24 flex flex-col gap-3">
          <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2 pb-2 border-b border-border/40">
            <span>5. Pliki cookies i technologie pamięci lokalnej</span>
          </h2>
          <p>
            Dartify korzysta wyłącznie z <strong>technicznych, niezbędnych plików cookies</strong> oraz lokalnego magazynu przeglądarki (localStorage), koniecznych do działania aplikacji:
          </p>
          <ul className="list-disc list-inside space-y-2 ps-2">
            <li><code className="font-mono text-xs bg-muted/40 px-1 py-0.5 rounded">dartify_session_token</code> – zabezpieczony, szyfrowany token autoryzacji sesji użytkownika.</li>
            <li><code className="font-mono text-xs bg-muted/40 px-1 py-0.5 rounded">NEXT_LOCALE</code> – zapamiętanie wybranego języka interfejsu (polski/angielski).</li>
            <li><code className="font-mono text-xs bg-muted/40 px-1 py-0.5 rounded">dartify_tourn_auth_*</code> – tokeny dostępu do prywatnych pokoi turniejowych.</li>
            <li><code className="font-mono text-xs bg-muted/40 px-1 py-0.5 rounded">STATION_*</code> – identyfikatory powiązania fizycznego tabletu z tarczą w lokalu.</li>
          </ul>
          <p>
            Nie stosujemy komercyjnych plików cookies śledzących ani zewnętrznych sieci reklamowych (brak pikseli Meta, Google Ads czy profilowania behawioralnego).
          </p>
        </section>

        <section id="subprocessors" className="scroll-mt-24 flex flex-col gap-3">
          <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2 pb-2 border-b border-border/40">
            <span>6. Podmioty przetwarzające i hosting</span>
          </h2>
          <p>
            W celu świadczenia usług w najwyższym standardzie bezpieczeństwa powierzamy przetwarzanie danych renomowanym dostawcom infrastruktury chmurowej:
          </p>
          <ul className="list-disc list-inside space-y-1.5 ps-2">
            <li><strong>Supabase Inc.</strong> – bezpieczna baza danych w chmurze, system uwierzytelniania oraz kanały synchronizacji WebSocket w czasie rzeczywistym.</li>
            <li><strong>Dostawcy hostingu aplikacji i CDN</strong> – bezawaryjne serwowanie aplikacji internetowej z zachowaniem szyfrowania połączeń TLS 1.3.</li>
            <li><strong>Dostawcy poczty transakcyjnej</strong> – wysyłka wiadomości systemowych (linki weryfikacyjne, reset hasła).</li>
          </ul>
        </section>

        <section id="retention" className="scroll-mt-24 flex flex-col gap-3">
          <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2 pb-2 border-b border-border/40">
            <span>7. Okres przechowywania danych</span>
          </h2>
          <p>
            Dane konta przechowujemy przez okres jego aktywnego posiadania w serwisie. Tokeny sesji wygasają automatycznie lub mogą zostać zdalnie unieważnione przez użytkownika w zakładce Ustawienia. Po usunięciu konta dane uwierzytelniające są natychmiast kasowane, a dane statystyczne podlegają procedurze nieodwracalnej anonimizacji.
          </p>
        </section>

        <section id="user-rights" className="scroll-mt-24 flex flex-col gap-3">
          <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2 pb-2 border-b border-border/40">
            <span>8. Twoje prawa na gruncie RODO</span>
          </h2>
          <p>Każdemu użytkownikowi przysługują następujące uprawnienia:</p>
          <ul className="list-disc list-inside space-y-1.5 ps-2">
            <li>Prawo dostępu do swoich danych oraz otrzymania ich kopii (art. 15 RODO).</li>
            <li>Prawo do sprostowania (poprawiania) swoich danych (art. 16 RODO).</li>
            <li>Prawo do usunięcia danych (&quot;prawo do bycia zapomnianym&quot;, art. 17 RODO).</li>
            <li>Prawo do ograniczenia przetwarzania (art. 18 RODO).</li>
            <li>Prawo do przenoszenia danych (art. 20 RODO).</li>
            <li>Prawo do sprzeciwu wobec przetwarzania opartego na prawnie uzasadnionym interesie (art. 21 RODO).</li>
            <li>
              Prawo do wniesienia skargi do organu nadzorczego – {LEGAL_CONFIG.supervisoryAuthority.namePl} ({LEGAL_CONFIG.supervisoryAuthority.address}).
            </li>
          </ul>
        </section>

        <section id="security" className="scroll-mt-24 flex flex-col gap-3">
          <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2 pb-2 border-b border-border/40">
            <span>9. Środki bezpieczeństwa danych</span>
          </h2>
          <p>
            Wszystkie połączenia z Dartify są szyfrowane przy użyciu nowoczesnych protokołów SSL/TLS. Hasła przechowywane są w postaci jednostronnych, solonych funkcji skrótu. Dostęp do tarcz na tabletach stanowiskowych chroniony jest indywidualnymi kodami PIN, a sesje logowania podlegają ciągłemu audytowi urządzeń.
          </p>
        </section>

        <section id="contact" className="scroll-mt-24 flex flex-col gap-3">
          <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2 pb-2 border-b border-border/40">
            <span>10. Kontakt i aktualizacje polityki</span>
          </h2>
          <p>
            Zastrzegamy sobie prawo do aktualizacji niniejszej Polityki prywatności w razie wprowadzenia nowych funkcjonalności w systemie lub zmian w przepisach prawa. Wszelkie istotne zmiany będą komunikowane w aplikacji.
          </p>
          <p>
            W sprawach prywatności zapraszamy do kontaktu: <a href={`mailto:${LEGAL_CONFIG.contact.privacyEmail}`} className="text-primary hover:underline font-mono">{LEGAL_CONFIG.contact.privacyEmail}</a> lub telefonicznie: <a href={`tel:${LEGAL_CONFIG.contact.phoneRaw}`} className="text-foreground hover:underline font-mono">{LEGAL_CONFIG.contact.phone}</a>.
          </p>
        </section>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-10">
      <section id="controller" className="scroll-mt-24 flex flex-col gap-3">
        <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2 pb-2 border-b border-border/40">
          <span>1. Data Controller</span>
        </h2>
        <p>
          The Data Controller for your personal information under Regulation (EU) 2016/679 of the European Parliament and of the Council (GDPR) is the operator of the <strong>{LEGAL_CONFIG.brandName}</strong> tournament platform:
        </p>
        <div className="rounded-xl border border-border/60 bg-card/25 p-4 text-xs sm:text-sm flex flex-col gap-1.5">
          <span className="font-bold text-foreground">{LEGAL_CONFIG.legalEntityName}</span>
          <span>Registered address: {LEGAL_CONFIG.address.formattedEn}</span>
          <span>Tax ID (NIP): <span className="font-mono">{LEGAL_CONFIG.nip}</span></span>
          <span>Privacy email: <a href={`mailto:${LEGAL_CONFIG.contact.privacyEmail}`} className="text-primary hover:underline font-mono">{LEGAL_CONFIG.contact.privacyEmail}</a></span>
          <span>Phone: <a href={`tel:${LEGAL_CONFIG.contact.phoneRaw}`} className="text-foreground hover:underline font-mono">{LEGAL_CONFIG.contact.phone}</a></span>
        </div>
        <p>
          For any data protection inquiries, access requests, or to exercise your GDPR rights, please contact our team at: <a href={`mailto:${LEGAL_CONFIG.contact.privacyEmail}`} className="text-primary hover:underline font-mono">{LEGAL_CONFIG.contact.privacyEmail}</a>.
        </p>
      </section>

      <section id="data-collected" className="scroll-mt-24 flex flex-col gap-3">
        <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2 pb-2 border-b border-border/40">
          <span>2. Categories of Data Collected</span>
        </h2>
        <p>We strictly collect data necessary for running sports competitions and providing scoring services:</p>
        <ul className="list-disc list-inside space-y-2 ps-2">
          <li>
            <strong>Account Data (Organizers & Players):</strong> Email address, player display name / nickname, cryptographic password hashes, and system role identifiers.
          </li>
          <li>
            <strong>Sports & Tournament Data:</strong> Throw history, 3-dart averages, checkout percentages, maximum scoring achievements (e.g. 180s), legs won and lost, tournament attendance/check-in, fee payment status, and club or league memberships.
          </li>
          <li>
            <strong>Technical & Device Data:</strong> Active session tokens, IP address, user-agent headers, paired tablet station tokens, and board security PIN codes.
          </li>
        </ul>
      </section>

      <section id="purposes-legal-bases" className="scroll-mt-24 flex flex-col gap-3">
        <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2 pb-2 border-b border-border/40">
          <span>3. Purposes & Legal Bases</span>
        </h2>
        <p>We process personal data under the following GDPR legal bases:</p>
        <ul className="list-disc list-inside space-y-2 ps-2">
          <li>
            <strong>Art. 6(1)(b) GDPR (Contractual Performance):</strong> Creating user accounts, organizing tournament brackets, managing matches, operating electronic chalkboard scorers, and broadcasting real-time TV displays.
          </li>
          <li>
            <strong>Art. 6(1)(f) GDPR (Legitimate Interests):</strong> Safeguarding sporting competition integrity, preventing score tampering, securing scoring station tablets against unauthorized access, monitoring sessions for security threats, and preserving tournament sports records.
          </li>
          <li>
            <strong>Art. 6(1)(c) GDPR (Legal Compliance):</strong> Complying with statutory accounting, tax, or legal dispute resolution requirements.
          </li>
        </ul>
      </section>

      <section id="sports-archives" className="scroll-mt-24 flex flex-col gap-3">
        <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2 pb-2 border-b border-border/40">
          <span>4. Sports Records & Public Brackets</span>
        </h2>
        <p>
          Dartify is a competitive sports management platform. By nature of organized darts competitions, match results, 3-dart averages, tournament placements, and league standings are publicly viewable by participants, organizers, and audience spectators.
        </p>
        <div className="rounded-xl border border-border/60 bg-card/25 p-4 text-xs sm:text-sm">
          <strong className="text-foreground block mb-1">Sports Archiving vs. Right to Erasure:</strong>
          If an account deletion request is received, private credentials and direct contact information are permanently expunged. To preserve the validity of completed tournaments and opponent match histories, historical scores are retained under an anonymized pseudonym (&quot;Anonymous Player&quot;).
        </div>
      </section>

      <section id="cookies-storage" className="scroll-mt-24 flex flex-col gap-3">
        <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2 pb-2 border-b border-border/40">
          <span>5. Cookies & Local Storage</span>
        </h2>
        <p>
          Dartify relies exclusively on <strong>strictly necessary, functional cookies</strong> and browser local storage required for operating the service:
        </p>
        <ul className="list-disc list-inside space-y-2 ps-2">
          <li><code className="font-mono text-xs bg-muted/40 px-1 py-0.5 rounded">dartify_session_token</code> – Secure encrypted authentication cookie.</li>
          <li><code className="font-mono text-xs bg-muted/40 px-1 py-0.5 rounded">NEXT_LOCALE</code> – Interface language selection (EN/PL).</li>
          <li><code className="font-mono text-xs bg-muted/40 px-1 py-0.5 rounded">dartify_tourn_auth_*</code> – Access tokens for protected tournament rooms.</li>
          <li><code className="font-mono text-xs bg-muted/40 px-1 py-0.5 rounded">STATION_*</code> – Local station pairing binding tablets to dartboard stations.</li>
        </ul>
        <p>
          We do not use tracking or profiling cookies, nor do we load third-party commercial ad networks (no Meta pixels or Google Ads).
        </p>
      </section>

      <section id="subprocessors" className="scroll-mt-24 flex flex-col gap-3">
        <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2 pb-2 border-b border-border/40">
          <span>6. Sub-processors & Hosting</span>
        </h2>
        <p>We work with trusted infrastructure partners to deliver high reliability and enterprise-grade security:</p>
        <ul className="list-disc list-inside space-y-1.5 ps-2">
          <li><strong>Supabase Inc.</strong> – Database storage, authentication backend, and Realtime WebSocket engine.</li>
          <li><strong>Application Cloud Hosting & CDN</strong> – Scalable, resilient application hosting with strict TLS 1.3 encryption.</li>
          <li><strong>Transactional Email Services</strong> – System emails such as signup verification and password recovery.</li>
        </ul>
      </section>

      <section id="retention" className="scroll-mt-24 flex flex-col gap-3">
        <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2 pb-2 border-b border-border/40">
          <span>7. Data Retention Periods</span>
        </h2>
        <p>
          Account information is retained as long as your account remains active. Device sessions expire automatically or can be manually revoked at any time inside Account Settings. When an account is terminated, authentication records are removed immediately, and tournament records are anonymized.
        </p>
      </section>

      <section id="user-rights" className="scroll-mt-24 flex flex-col gap-3">
        <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2 pb-2 border-b border-border/40">
          <span>8. Your GDPR / RODO Rights</span>
        </h2>
        <p>Under European privacy laws, you possess the following rights:</p>
        <ul className="list-disc list-inside space-y-1.5 ps-2">
          <li>Right of access and data portability (Articles 15 & 20 GDPR).</li>
          <li>Right to rectification of inaccurate data (Article 16 GDPR).</li>
          <li>Right to erasure (&quot;Right to be forgotten&quot;, Article 17 GDPR).</li>
          <li>Right to restriction of processing (Article 18 GDPR).</li>
          <li>Right to object to legitimate interest processing (Article 21 GDPR).</li>
          <li>
            Right to lodge a complaint with your local Data Protection Authority – in Poland: {LEGAL_CONFIG.supervisoryAuthority.nameEn} ({LEGAL_CONFIG.supervisoryAuthority.address}).
          </li>
        </ul>
      </section>

      <section id="security" className="scroll-mt-24 flex flex-col gap-3">
        <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2 pb-2 border-b border-border/40">
          <span>9. Data Security Measures</span>
        </h2>
        <p>
          All communications are secured via end-to-end TLS/SSL encryption. Passwords are saved using one-way salted hashing. Individual tablet stations require PIN authorization, and user sessions can be managed and remotely terminated through the active devices dashboard.
        </p>
      </section>

      <section id="contact" className="scroll-mt-24 flex flex-col gap-3">
        <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2 pb-2 border-b border-border/40">
          <span>10. Contact & Policy Updates</span>
        </h2>
        <p>
          We may revise this Privacy Policy to accommodate new platform capabilities or regulatory requirements. Material updates will be communicated within the application.
        </p>
        <p>
          For privacy inquiries: <a href={`mailto:${LEGAL_CONFIG.contact.privacyEmail}`} className="text-primary hover:underline font-mono">{LEGAL_CONFIG.contact.privacyEmail}</a> or by phone: <a href={`tel:${LEGAL_CONFIG.contact.phoneRaw}`} className="text-foreground hover:underline font-mono">{LEGAL_CONFIG.contact.phone}</a>.
        </p>
      </section>
    </div>
  );
}
