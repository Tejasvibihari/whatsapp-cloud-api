const ApiError = require('../../utils/ApiError');
const { decrypt } = require('../../utils/crypto');
const { WhatsAppClient } = require('../../integrations/whatsapp');
const AdminSettings = require('../admin/adminSettings.model');

/**
 * Loads the admin's WhatsApp credentials (saved from the admin panel) and
 * returns a ready WhatsAppClient. This is the single entry point other
 * features (broadcast, chat, bot) should use to talk to WhatsApp.
 *
 *   const client = await getClientForAdmin(adminId);
 *   await client.sendText(to, 'Hello');
 */
async function getClientForAdmin(adminId) {
  const settings = await AdminSettings.findOne({ admin: adminId });

  const phoneNumberId = settings?.whatsappPhoneNumberId;
  const encryptedToken = settings?.metaAccessToken;

  if (!phoneNumberId || !encryptedToken) {
    throw new ApiError(
      400,
      'WhatsApp is not configured. Add the Phone Number ID and Access Token in Settings first.'
    );
  }

  let accessToken;
  try {
    accessToken = decrypt(encryptedToken);
  } catch {
    throw new ApiError(
      500,
      'Stored WhatsApp access token could not be decrypted. Please save the token again.'
    );
  }

  return new WhatsAppClient({
    phoneNumberId,
    accessToken,
    ...(settings?.whatsappGraphApiVersion && {
      apiVersion: settings.whatsappGraphApiVersion,
    }),
  });
}

module.exports = { getClientForAdmin };
