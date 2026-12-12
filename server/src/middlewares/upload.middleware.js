const express = require('express');
const ApiError = require('../utils/ApiError');
const { normalizeMime } = require('../integrations/whatsapp/media');

/**
 * Accepts a single file sent as the raw request body (no multipart parser needed).
 * The dashboard sends:
 *   Content-Type: application/octet-stream
 *   ?mime=<real file type>&filename=<name>   (query string)
 * and the route reads it with readUpload(req).
 */
function rawUpload({ limit = '101mb' } = {}) {
  return express.raw({ type: () => true, limit });
}

function readUpload(req) {
  const buffer = req.body;
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) throw new ApiError(400, 'No file was uploaded.');

  const mime = typeof req.query.mime === 'string' ? req.query.mime : req.get('x-file-type');
  const name = typeof req.query.filename === 'string' ? req.query.filename : '';
  const filename =
    name
      .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_')
      .trim()
      .slice(0, 200) || 'file';

  return { buffer, mimeType: normalizeMime(mime), filename };
}

module.exports = { rawUpload, readUpload };
