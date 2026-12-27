"""ChatGPT Relay identity protocol. All endpoints are fixed to OpenAI origins."""

import base64
import hashlib
from http.server import BaseHTTPRequestHandler, HTTPServer
import json
from pathlib import Path
import secrets
import time
from typing import Any
from urllib import error, parse, request

from py_modules.codex_remote import __version__
from .tls import client_tls_context

API = "https://chatgpt.com/backend-api"
ISSUER = "https://auth.openai.com"
CLIENT_ID = "app_EMoamEEZ73f0CkXaXp7hrann"
SCOPES = ["remote_control_controller_websocket"]

# Steam can keep the web view visible during token exchange. Never echo the
# callback URL, authorization code or provider error into this document.
_RETURN_PAGE = """<!doctype html><html lang="ru"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Codex Remote</title><style>
body{background:#18191b;color:#f0f1f3;font:20px/1.5 sans-serif;display:grid;
place-content:center;text-align:center;min-height:100vh;margin:0}
p{color:#c4c7cf;margin:8px 24px}</style>
<strong>Codex Remote</strong>
<p>Запрос принят. Возвращаемся в Codex…</p>
<p>Если браузер остался открыт, нажмите B.</p>
<p lang="en">Returning to Codex. Press B if this page stays open.</p></html>""".encode("utf-8")


class RelayHttpError(RuntimeError):
    def __init__(self, path: str, status: int):
        self.status = status
        super().__init__(f"Relay {path}: HTTP {status}")


def http_opener():
    class NoRedirect(request.HTTPRedirectHandler):
        def redirect_request(self, *_args, **_kwargs):
            return None
    proxies = {}
    return request.build_opener(request.ProxyHandler(proxies), request.HTTPSHandler(context=client_tls_context()), NoRedirect())


def b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def jwt_claims(token: str) -> dict:
    try:
        part = token.split(".")[1]
        return json.loads(base64.urlsafe_b64decode(part + "=" * (-len(part) % 4)))
    except (ValueError, IndexError, UnicodeError) as exc:
        raise ValueError("Invalid OAuth token format") from exc


class RelayApi:
    def __init__(self, source: Path | dict) -> None:
        self._opener = http_opener()
        saved = json.loads((source / "auth.json").read_text(encoding="utf-8")) if isinstance(source, Path) else source
        tokens = saved.get("tokens") or {}
        self._access = tokens.get("access_token")
        self.account_id = tokens.get("account_id")
        if not self._access or not self.account_id:
            raise ValueError("The selected isolated profile needs a ChatGPT device login first")
        auth = jwt_claims(self._access).get("https://api.openai.com/auth", {})
        if auth.get("chatgpt_account_id") != self.account_id:
            raise ValueError("OAuth account and selected profile do not match")
        self.user_ids = {value for value in (auth.get("chatgpt_account_user_id"), auth.get("user_id")) if value}

    def headers(self) -> dict:
        return {"Authorization": "Bearer " + self._access, "ChatGPT-Account-Id": self.account_id,
                "originator": "codex_cli_rs", "User-Agent": f"codex-remote-decky/{__version__}"}

    def call(self, path: str, body: dict | None = None, method: str | None = None) -> dict:
        headers = self.headers()
        data = None
        if body is not None:
            data = json.dumps(body, separators=(",", ":")).encode("utf-8")
            headers["Content-Type"] = "application/json"
        req = request.Request(API + path, data=data, headers=headers, method=method)
        try:
            with self._opener.open(req, timeout=20) as response:
                raw = response.read(2 * 1024 * 1024)
                return json.loads(raw) if raw else {}
        except error.HTTPError as exc:
            # Response bodies can contain identity/challenge material.
            raise RelayHttpError(path, exc.code) from None


class StepUpLogin:
    def __init__(self, account_id: str | None = None, *, scope: str = "codex.remote_control.enroll") -> None:
        self._opener = http_opener()
        self.state = secrets.token_urlsafe(32)
        self.verifier = secrets.token_urlsafe(32)
        self.code: str | None = None
        self.failed = False
        owner = self

        class Callback(BaseHTTPRequestHandler):
            def log_message(self, *_args) -> None:
                pass

            def do_GET(self) -> None:
                valid = owner.accept_callback(self.path)
                message = _RETURN_PAGE if valid else b"Invalid authorization callback."
                self.send_response(200 if valid else 400)
                self.send_header("Content-Type", ("text/html" if valid else "text/plain") + "; charset=utf-8")
                self.send_header("Cache-Control", "no-store")
                self.send_header("Referrer-Policy", "no-referrer")
                self.send_header("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'")
                self.send_header("Content-Length", str(len(message)))
                self.end_headers()
                self.wfile.write(message)

        self.server = None
        for port in (1455, 1457):
            try:
                self.server = HTTPServer(("127.0.0.1", port), Callback)
                break
            except OSError:
                continue
        if self.server is None:
            raise RuntimeError("Both OAuth callback ports (1455, 1457) are in use")
        self.server.timeout = .5
        self.redirect_uri = f"http://localhost:{self.server.server_port}/auth/callback"
        params = {"response_type": "code", "client_id": CLIENT_ID, "redirect_uri": self.redirect_uri,
                  "scope": scope, "code_challenge": b64url(hashlib.sha256(self.verifier.encode("ascii")).digest()),
                  "code_challenge_method": "S256", "state": self.state, "originator": "codex_cli_rs",
                  "codex_cli_simplified_flow": "true", "id_token_add_organizations": "true"}
        if scope == "codex.remote_control.enroll":
            params.update(reauth="remote_control", max_age="0")
        if account_id:
            params.update(allowed_workspace_id=account_id, current_workspace_id=account_id)
        self.url = ISSUER + "/oauth/authorize?" + parse.urlencode(params)

    def accept_callback(self, url: str) -> bool:
        parsed = parse.urlparse(url)
        if parsed.scheme and (parsed.scheme != "http" or parsed.hostname not in {"localhost", "127.0.0.1"} or parsed.port != self.server.server_port):
            return False
        query = parse.parse_qs(parsed.query)
        if parsed.path != "/auth/callback" or query.get("state") != [self.state]:
            return False
        if "error" in query:
            self.failed = True
            return False
        codes = query.get("code", [])
        if len(codes) != 1 or not codes[0] or self.code:
            return False
        self.code = codes[0]
        return True

    def cancel(self) -> None:
        self.failed = True

    def wait_tokens(self, timeout: float = 600) -> dict:
        deadline = time.monotonic() + timeout
        try:
            while not self.code and not self.failed and time.monotonic() < deadline:
                self.server.handle_request()
            if self.failed:
                raise RuntimeError("Browser authorization was declined")
            if not self.code:
                raise TimeoutError("Browser step-up authorization timed out")
        finally:
            self.server.server_close()
        data = parse.urlencode({"grant_type": "authorization_code", "client_id": CLIENT_ID,
                                "code": self.code, "code_verifier": self.verifier, "redirect_uri": self.redirect_uri}).encode("ascii")
        req = request.Request(ISSUER + "/oauth/token", data=data,
                              headers={"Content-Type": "application/x-www-form-urlencoded"})
        try:
            with self._opener.open(req, timeout=20) as response:
                tokens = json.load(response)
        except error.HTTPError as exc:
            raise RuntimeError(f"Step-up token exchange: HTTP {exc.code}") from None
        if not tokens.get("access_token"):
            raise RuntimeError("Step-up authorization did not issue an access token")
        return tokens

    def wait(self, timeout: float = 600) -> str:
        return self.wait_tokens(timeout)["access_token"]


def enrollment_proof(challenge: dict, key: Any, account_user_id: str, client_id: str, *, refresh: bool = False) -> dict:
    expected = {"purpose": "remote_control_client_enrollment", "audience": "remote_control_client_enrollment",
                "target_origin": "https://chatgpt.com", "target_path": "/backend-api/codex/remote/control/client/" + ("refresh" if refresh else "enroll") + "/finish",
                "account_user_id": account_user_id, "client_id": client_id}
    if any(challenge.get(field) != value for field, value in expected.items()):
        raise ValueError("Relay enrollment challenge does not match the requested identity and target")
    identity_hash = b64url(hashlib.sha256(json.dumps(key.identity(), separators=(",", ":")).encode("utf-8")).digest())
    if challenge.get("device_identity_hash") not in ((identity_hash,) if refresh else (None, identity_hash)):
        raise ValueError("Relay enrollment challenge does not match this device key")
    nonce = challenge.get("nonce", "")
    if len(nonce) < 43 or not challenge.get("challenge_token"):
        raise ValueError("Invalid relay enrollment challenge")
    payload = {"accountUserId": account_user_id, "audience": expected["audience"],
               "challengeExpiresAt": challenge["challenge_expires_at"], "challengeId": challenge["challenge_id"],
               "clientId": client_id, "deviceIdentitySha256Base64url": identity_hash, "nonce": nonce,
               "targetOrigin": expected["target_origin"], "targetPath": expected["target_path"],
               "type": "remoteControlClientEnrollment"}
    signed = key.sign(payload)
    return {"challenge_token": challenge["challenge_token"], "key_id": key.key_id,
            "signature_der_base64": signed["signatureDerBase64"], "signed_payload_base64": signed["signedPayloadBase64"],
            "algorithm": signed["algorithm"]}


def validate_step_up(token: str, api: RelayApi) -> None:
    claims = jwt_claims(token)
    auth = claims.get("https://api.openai.com/auth", {})
    user_id = auth.get("chatgpt_account_user_id") or auth.get("account_user_id")
    if user_id not in api.user_ids:
        raise ValueError("Step-up authorization belongs to a different account")
    scopes = set(claims.get("scope", "").split()) | set(claims.get("scp", []))
    if scopes != {"codex.remote_control.enroll"}:
        raise ValueError("Step-up authorization has unexpected scopes")
    now = time.time()
    if not 0 <= now - claims.get("iat", 0) <= 300:
        raise ValueError("Step-up authorization is not fresh")
    # This endpoint's pwd_auth_time is milliseconds, unlike JWT iat.
    if not 0 <= now * 1000 - claims.get("pwd_auth_time", 0) <= 300000:
        raise ValueError("Step-up authorization needs a fresh password verification")
