/**
 * Normalises a phone number to the format the Cloud API expects: digits only,
 * country code included, no "+" (E.164 without the plus).
 * Returns null when the value cannot be a valid international number.
 *
 * A local number without a country code (e.g. a 10-digit Indian mobile) is NOT
 * guessed - callers must send "91XXXXXXXXXX".
 */
function normalizeRecipient(input) {
  if (input === undefined || input === null) return null;

  let digits = String(input).replace(/[\s\-().+]/g, '');
  if (!/^\d+$/.test(digits)) return null;

  if (digits.startsWith('00')) digits = digits.slice(2);

  return /^[1-9]\d{7,14}$/.test(digits) ? digits : null;
}

module.exports = { normalizeRecipient };
