const EXPECTED_FNV1A = '47aadc18'

export const BRAND_ATTRIBUTION = Object.freeze({
  product: 'AI-SIEM',
  author: 'Vansh S Bhandari',
  email: 'vanshsbhandari06@gmail.com',
  copyright: 'Copyright (c) 2026 Vansh S Bhandari',
  license: 'Apache-2.0',
  sha256: '68c3dc1c3dd6860d90ac616fc7dd11b5e35303ab4a7aa36577f1d51024663c48',
})

function computeFnv1aHex(input) {
  let hash = 0x811c9dc5
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash.toString(16).padStart(8, '0')
}

export function verifyUiAttribution() {
  const payload = `${BRAND_ATTRIBUTION.product}|${BRAND_ATTRIBUTION.author}|${BRAND_ATTRIBUTION.email}|${BRAND_ATTRIBUTION.copyright}`
  const actual = computeFnv1aHex(payload)
  if (actual !== EXPECTED_FNV1A) {
    throw new Error('AI-SIEM UI authorship attribution check failed')
  }
  return BRAND_ATTRIBUTION
}

