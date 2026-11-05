/**
 * Unified legal configuration and operating entity details for Dartify.
 * Single source of truth for Privacy Policy, Terms of Use, Settings, and footers.
 */
export const LEGAL_CONFIG = {
  brandName: 'Dartify',
  legalEntityName: 'Paweł Chochura prowadzący działalność gospodarczą pod firmą Androidable',
  legalEntityShort: 'Androidable Paweł Chochura',
  nip: '5170429526',
  address: {
    line1: 'Hadle Szklarskie 374',
    postalCode: '37-232',
    city: 'Jawornik Polski',
    countryPl: 'Polska',
    countryEn: 'Poland',
    formattedPl: 'Hadle Szklarskie 374, 37-232 Jawornik Polski, Polska',
    formattedEn: 'Hadle Szklarskie 374, 37-232 Jawornik Polski, Poland',
  },
  contact: {
    generalEmail: 'dartify.contact@gmail.com',
    privacyEmail: 'dartify.contact+privacy@gmail.com',
    termsEmail: 'dartify.contact+terms@gmail.com',
    supportEmail: 'dartify.contact@gmail.com',
    phone: '+48 732 824 592',
    phoneRaw: '732824592',
  },
  supervisoryAuthority: {
    namePl: 'Prezes Urzędu Ochrony Danych Osobowych (PUODO)',
    nameEn: 'President of the Personal Data Protection Office (PUODO)',
    address: 'ul. Stawki 2, 00-193 Warszawa, Polska',
    website: 'https://uodo.gov.pl',
  },
  jurisdiction: {
    governingLawPl: 'prawo Rzeczypospolitej Polskiej oraz Unii Europejskiej',
    governingLawEn: 'laws of the Republic of Poland and European Union',
    courtVenuePl: 'sąd powszechny właściwy miejscowo dla siedziby Administratora',
    courtVenueEn: 'court having geographical jurisdiction over the seat of the Administrator',
    complaintResponseDays: 14,
  },
} as const;

export type LegalConfig = typeof LEGAL_CONFIG;
