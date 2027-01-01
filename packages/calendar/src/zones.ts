/**
 * Outlook names a time zone as Windows does, "Arab Standard Time", and everything else as IANA does, "Asia/Riyadh". These are
 * the pairs of the Unicode CLDR (supplemental/windowsZones) for the places Almodeer's people are likely to be. A zone that
 * isn't here loses nothing but its name: an event is then sent in UTC, and working hours in it aren't read.
 */
const PAIRS: Record<string, string[]> = {
  UTC: ['Etc/UTC', 'UTC'],
  'GMT Standard Time': ['Europe/London', 'Europe/Dublin', 'Europe/Lisbon'],
  'Greenwich Standard Time': ['Atlantic/Reykjavik', 'Africa/Dakar', 'Africa/Accra', 'Africa/Nouakchott'],
  'Morocco Standard Time': ['Africa/Casablanca'],
  'W. Europe Standard Time': ['Europe/Berlin', 'Europe/Amsterdam', 'Europe/Rome', 'Europe/Vienna', 'Europe/Zurich', 'Europe/Stockholm', 'Europe/Oslo', 'Europe/Luxembourg'],
  'Romance Standard Time': ['Europe/Paris', 'Europe/Madrid', 'Europe/Brussels', 'Europe/Copenhagen'],
  'Central Europe Standard Time': ['Europe/Budapest', 'Europe/Belgrade', 'Europe/Ljubljana', 'Europe/Prague', 'Europe/Bratislava'],
  'Central European Standard Time': ['Europe/Warsaw', 'Europe/Zagreb', 'Europe/Sarajevo', 'Europe/Skopje'],
  'W. Central Africa Standard Time': ['Africa/Lagos', 'Africa/Algiers', 'Africa/Tunis'],
  'GTB Standard Time': ['Europe/Bucharest', 'Europe/Athens', 'Asia/Nicosia'],
  'FLE Standard Time': ['Europe/Kiev', 'Europe/Kyiv', 'Europe/Helsinki', 'Europe/Sofia', 'Europe/Riga', 'Europe/Tallinn', 'Europe/Vilnius'],
  'Egypt Standard Time': ['Africa/Cairo'],
  'Libya Standard Time': ['Africa/Tripoli'],
  'Sudan Standard Time': ['Africa/Khartoum'],
  'South Africa Standard Time': ['Africa/Johannesburg', 'Africa/Harare', 'Africa/Maputo', 'Africa/Lusaka'],
  'Middle East Standard Time': ['Asia/Beirut'],
  'Syria Standard Time': ['Asia/Damascus'],
  'West Bank Standard Time': ['Asia/Hebron', 'Asia/Gaza'],
  'Israel Standard Time': ['Asia/Jerusalem'],
  'Jordan Standard Time': ['Asia/Amman'],
  'Turkey Standard Time': ['Europe/Istanbul', 'Asia/Istanbul'],
  'Arab Standard Time': ['Asia/Riyadh', 'Asia/Kuwait', 'Asia/Qatar', 'Asia/Bahrain', 'Asia/Aden'],
  'Arabic Standard Time': ['Asia/Baghdad'],
  'E. Africa Standard Time': ['Africa/Nairobi', 'Africa/Addis_Ababa', 'Africa/Djibouti', 'Africa/Mogadishu', 'Africa/Kampala', 'Africa/Dar_es_Salaam'],
  'Russian Standard Time': ['Europe/Moscow'],
  'Arabian Standard Time': ['Asia/Dubai', 'Asia/Muscat'],
  'Iran Standard Time': ['Asia/Tehran'],
  'Azerbaijan Standard Time': ['Asia/Baku'],
  'Afghanistan Standard Time': ['Asia/Kabul'],
  'Pakistan Standard Time': ['Asia/Karachi'],
  'West Asia Standard Time': ['Asia/Tashkent'],
  'India Standard Time': ['Asia/Calcutta', 'Asia/Kolkata'],
  'Sri Lanka Standard Time': ['Asia/Colombo'],
  'Nepal Standard Time': ['Asia/Katmandu', 'Asia/Kathmandu'],
  'Bangladesh Standard Time': ['Asia/Dhaka'],
  'SE Asia Standard Time': ['Asia/Bangkok', 'Asia/Jakarta', 'Asia/Saigon', 'Asia/Ho_Chi_Minh'],
  'Singapore Standard Time': ['Asia/Singapore', 'Asia/Kuala_Lumpur', 'Asia/Manila'],
  'China Standard Time': ['Asia/Shanghai', 'Asia/Hong_Kong'],
  'Tokyo Standard Time': ['Asia/Tokyo'],
  'Korea Standard Time': ['Asia/Seoul'],
  'AUS Eastern Standard Time': ['Australia/Sydney', 'Australia/Melbourne'],
  'New Zealand Standard Time': ['Pacific/Auckland'],
  'Atlantic Standard Time': ['America/Halifax'],
  'Eastern Standard Time': ['America/New_York', 'America/Toronto', 'America/Detroit'],
  'Central Standard Time': ['America/Chicago', 'America/Winnipeg'],
  'Mountain Standard Time': ['America/Denver', 'America/Edmonton'],
  'Pacific Standard Time': ['America/Los_Angeles', 'America/Vancouver'],
  'E. South America Standard Time': ['America/Sao_Paulo'],
};
const WINDOWS = new Map(Object.entries(PAIRS).flatMap(([windows, names]) => names.map((iana) => [iana, windows] as const)));

/** What Windows calls a zone. Null for one that isn't here. */
export const windowsZone = (iana: string): string | null => WINDOWS.get(iana) ?? null;

/** What IANA calls a zone that Windows named, or that was named in IANA's own way. Null for one that isn't here. */
export const ianaZone = (name: string): string | null => PAIRS[name]?.[0] ?? (WINDOWS.has(name) ? name : null);

/** What a clock in the zone shows at an instant, as a provider takes it: `2027-03-18T08:00:00`. */
export function clockIn(timeZone: string, at: Date): string {
  const part = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
      .formatToParts(at)
      .map((p) => [p.type, p.value]),
  );
  return `${part['year']}-${part['month']}-${part['day']}T${part['hour']}:${part['minute']}:${part['second']}`;
}
