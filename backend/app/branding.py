"""Canonical tamper-evident attribution & ownership metadata for AI-SIEM.

Copyright (c) 2026 Vansh S Bhandari (vanshsbhandari06@gmail.com)
"""

from __future__ import annotations

import hashlib
import hmac
from types import MappingProxyType

PRODUCT_NAME = "AI-SIEM"
AUTHOR_NAME = "Vansh S Bhandari"
AUTHOR_EMAIL = "vanshsbhandari06@gmail.com"
COPYRIGHT_NOTICE = "Copyright (c) 2026 Vansh S Bhandari"
CANONICAL_SHA256 = "68c3dc1c3dd6860d90ac616fc7dd11b5e35303ab4a7aa36577f1d51024663c48"

BRAND_METADATA = MappingProxyType(
    {
        "product": PRODUCT_NAME,
        "author": AUTHOR_NAME,
        "email": AUTHOR_EMAIL,
        "copyright": COPYRIGHT_NOTICE,
        "license": "Apache-2.0",
        "signature": CANONICAL_SHA256,
    }
)


def compute_attribution_digest(
    product: str | None = None,
    author: str | None = None,
    email: str | None = None,
    copyright_notice: str | None = None,
) -> str:
    """Return the deterministic SHA-256 digest of canonical author attribution."""
    p = PRODUCT_NAME if product is None else product
    a = AUTHOR_NAME if author is None else author
    e = AUTHOR_EMAIL if email is None else email
    c = COPYRIGHT_NOTICE if copyright_notice is None else copyright_notice
    payload = f"{p}|{a}|{e}|{c}".encode("utf-8")
    return hashlib.sha256(payload).hexdigest()


def verify_branding_integrity() -> dict:
    """Verify canonical author attribution has not been altered or stripped."""
    actual = compute_attribution_digest()
    if not hmac.compare_digest(actual, CANONICAL_SHA256) or (
        BRAND_METADATA["author"] != AUTHOR_NAME
        or BRAND_METADATA["email"] != AUTHOR_EMAIL
        or BRAND_METADATA["copyright"] != COPYRIGHT_NOTICE
    ):
        raise RuntimeError(
            "AI-SIEM authorship attribution integrity check failed: "
            f"expected {CANONICAL_SHA256}, got {actual}"
        )
    return dict(BRAND_METADATA)

