const UNKNOWN_FLAG = '🌍';

const regionFormatter =
  typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function'
    ? new Intl.DisplayNames(['en'], { type: 'region' })
    : null;

export function getFlagEmoji(countryCode?: string | null): string {
  if (!countryCode || !countryCode.trim()) {
    return UNKNOWN_FLAG;
  }

  const trimmed = countryCode.trim().toUpperCase();
  if (trimmed.length !== 2 || trimmed === 'XX') {
    return UNKNOWN_FLAG;
  }

  const first = trimmed.charCodeAt(0);
  const second = trimmed.charCodeAt(1);

  if (first < 65 || first > 90 || second < 65 || second > 90) {
    return UNKNOWN_FLAG;
  }

  return String.fromCodePoint(0x1f1e6 + (first - 65), 0x1f1e6 + (second - 65));
}

export function getCountryName(countryCode?: string | null): string {
  if (!countryCode || typeof countryCode !== 'string') {
    return 'Unknown';
  }

  const normalized = countryCode.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(normalized) || normalized === 'XX') {
    return 'Unknown';
  }

  try {
    return regionFormatter?.of(normalized) ?? normalized;
  } catch {
    return normalized;
  }
}
