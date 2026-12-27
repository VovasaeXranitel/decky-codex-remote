"""Use the OS trust store even when Decky's embedded OpenSSL has no CA defaults."""

import os
from pathlib import Path
import ssl


def client_tls_context() -> ssl.SSLContext:
    context = ssl.create_default_context()
    # Keep explicit administrator/user trust overrides authoritative.
    if os.name == "posix" and not (os.environ.get("SSL_CERT_FILE") or os.environ.get("SSL_CERT_DIR")):
        for bundle in ("/etc/ssl/certs/ca-certificates.crt", "/etc/ssl/cert.pem", "/etc/pki/tls/certs/ca-bundle.crt"):
            if Path(bundle).is_file():
                context.load_verify_locations(cafile=bundle)
                break
    return context
