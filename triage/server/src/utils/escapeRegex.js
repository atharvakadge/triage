/**
 * Escapes characters that have a special meaning in regular expressions,
 * so user search text is matched literally (e.g. "api.v2" or "(beta)").
 */
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

module.exports = escapeRegex;
