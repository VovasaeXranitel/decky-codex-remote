"""ChatGPT Relay account, controller registration and PC pairing."""

from datetime import datetime
import hashlib
import json
import os
from pathlib import Path
import tempfile
import threading
import time
from urllib import error, parse, request

from .relay_identity import CLIENT_ID, ISSUER, SCOPES, RelayApi, RelayHttpError, StepUpLogin, enrollment_proof, http_opener, jwt_claims, validate_step_up
from .relay_key import OpenSslDeviceKey
from py_modules.codex_remote.domain.models import AuthorizationRequired


class RelayAuth:
    def __init__(self, directory: Path, key_factory=OpenSslDeviceKey) -> None:
        self._directory = directory
        self._path = directory / "credentials.json"
        self._key_factory = key_factory
        self._key = None
        self._lock = threading.RLock()
        self._flow: StepUpLogin | None = None
        self._login_kind: str | None = None
        self._login_failed = False
        self._login_succeeded = False
        self._worker: threading.Thread | None = None
        self._message = "Sign in to ChatGPT, authorize this Deck, then pair your PC."
        self._url = ""
        self._cached: dict | None = None
        self._retry_after = 0.0
        self._refresh_attempted = False
        self._saved = json.loads(self._path.read_text(encoding="utf-8")) if self._path.exists() else {}
        if self._saved.get("controller"):
            self._message = "Deck authorized. Select a paired PC, or enter a new PC pairing code."
        elif self._saved.get("tokens"):
            self._message = "Signed in. Authorize this Deck to use Remote Control."

    def _save(self) -> None:
        self._directory.mkdir(mode=0o700, parents=True, exist_ok=True)
        descriptor, name = tempfile.mkstemp(prefix=".credentials-", dir=self._directory)
        try:
            with os.fdopen(descriptor, "w", encoding="utf-8") as file:
                json.dump(self._saved, file, separators=(",", ":"))
                file.flush()
                os.fsync(file.fileno())
            os.replace(name, self._path)
        finally:
            Path(name).unlink(missing_ok=True)

    def status(self) -> dict:
        with self._lock:
            controller = self._saved.get("controller") or {}
            tokens = self._saved.get("tokens") or {}
            identity = [tokens.get("account_id"), controller.get("account_user_id"), controller.get("client_id")]
            authorized = bool(controller) and not self._retry_after and not (self._flow and self._login_kind == "account")
            draft_scope = hashlib.sha256(json.dumps(identity).encode("utf-8")).hexdigest() if authorized and all(identity) else ""
            return {"ok": True, "hasAccount": bool(tokens), "authorized": authorized,
                    "draftScope": draft_scope,
                    "loginKind": self._login_kind, "loginFailed": self._login_failed,
                    "loginSucceeded": self._login_succeeded,
                    "retryingAccess": bool(self._retry_after),
                    "waitingForBrowser": self._flow is not None, "authorizationUrl": self._url,
                    "message": self._message, "keyStorage": "file_0600"}

    def _api(self, *, force_refresh: bool = False) -> RelayApi:
        if self._flow is not None and self._login_kind == "account":
            raise RuntimeError("Finish or cancel account login before using Relay")
        tokens = self._saved.get("tokens") or {}
        access = tokens.get("access_token") or ""
        if not access:
            raise AuthorizationRequired("Sign in to ChatGPT on this Deck first")
        if force_refresh or jwt_claims(access).get("exp", 0) <= time.time() + 60:
            refresh = tokens.get("refresh_token")
            if not refresh:
                raise AuthorizationRequired("ChatGPT login expired; sign in again")
            req = request.Request(ISSUER + "/oauth/token", data=parse.urlencode({"grant_type": "refresh_token", "client_id": CLIENT_ID,
                                  "refresh_token": refresh}).encode("ascii"), headers={"Content-Type": "application/x-www-form-urlencoded"})
            try:
                with http_opener().open(req, timeout=20) as response:
                    updated = json.load(response)
            except error.HTTPError as exc:
                if exc.code in {400, 401, 403}:
                    raise AuthorizationRequired(f"ChatGPT login refresh failed (HTTP {exc.code}); sign in again") from None
                raise RuntimeError(f"ChatGPT login refresh failed (HTTP {exc.code}); try again later") from None
            tokens = {**tokens, **updated, "account_id": tokens["account_id"]}
            # Validate the refreshed account before storing its rotating refresh token.
            refreshed = RelayApi({"tokens": tokens})
            controller = self._saved.get("controller")
            if controller and controller["account_user_id"] not in refreshed.user_ids:
                raise AuthorizationRequired("ChatGPT identity changed; sign in again")
            self._saved["tokens"] = tokens
            self._save()
        return RelayApi(self._saved)

    def _device_key(self):
        if self._key is None:
            self._key = self._key_factory(self._directory / "keys")
        return self._key

    def start_login(self, kind: str) -> dict:
        with self._lock:
            if self._flow or (self._worker and self._worker.is_alive()):
                raise RuntimeError("Finish or cancel the current browser login first")
            if kind not in {"account", "controller"}:
                raise ValueError("Unknown relay login type")
            api = self._api() if kind == "controller" else None
            if api:
                self._device_key()
            flow = StepUpLogin(api.account_id if api else None,
                               scope="codex.remote_control.enroll" if api else "openid profile email offline_access")
            self._flow = flow
            self._login_failed = False
            self._login_succeeded = False
            self._login_kind = kind
            self._url = flow.url
            self._message = "Complete the login in your browser. You can paste the localhost callback URL here if it cannot open."
            self._worker = threading.Thread(target=self._finish_login, args=(kind, flow), name="CodexRelayLogin", daemon=True)
            self._worker.start()
            return self.status()

    def complete_callback(self, url: str) -> dict:
        with self._lock:
            if self._flow is None or not self._flow.accept_callback(url):
                raise ValueError("Callback does not match the current login")
            self._message = "Finishing browser authorization..."
            return self.status()

    def cancel_login(self) -> dict:
        with self._lock:
            if self._flow:
                self._flow.cancel()
            self._url = ""
            self._message = "Browser login cancelled."
            return self.status()

    def _finish_login(self, kind: str, flow: StepUpLogin) -> None:
        try:
            result = flow.wait_tokens()
            with self._lock:
                if flow.failed or self._flow is not flow:
                    return
                if kind == "account":
                    claims = jwt_claims(result["access_token"])
                    account = claims.get("https://api.openai.com/auth", {}).get("chatgpt_account_id")
                    if not account:
                        raise ValueError("ChatGPT login did not return an account identity")
                    tokens = {**result, "account_id": account}
                    api = RelayApi({"tokens": tokens})
                    previous = (self._saved.get("tokens") or {}).get("account_id")
                    self._saved["tokens"] = tokens
                    controller = self._saved.get("controller") or {}
                    if previous != account or controller.get("account_user_id") not in api.user_ids:
                        self._saved.pop("controller", None)
                        self._cached = None
                    self._clear_denial()
                    self._save()
                    self._message = ("Deck authorized. Select a paired PC, or enter a new PC pairing code."
                                     if self._saved.get("controller") else "Signed in. Authorize this Deck to use Remote Control.")
                else:
                    self._enroll(result["access_token"])
                    self._message = "Deck authorized. Enter the pairing code shown on your PC."
                self._login_succeeded = True
        except Exception as exc:
            with self._lock:
                self._login_failed = not flow.failed
                self._message = f"Relay login failed: {exc}"
        finally:
            with self._lock:
                if self._flow is flow:
                    self._flow = None
                    self._login_kind = None
                    self._url = ""

    def _enroll(self, step_up: str) -> None:
        api = self._api()
        validate_step_up(step_up, api)
        started = api.call("/codex/remote/control/client/enroll/start", {})
        if started.get("account_user_id") not in api.user_ids:
            raise ValueError("Relay enrollment belongs to a different account")
        key = self._device_key()
        identity = key.identity()
        client = started["client_id"]
        user = started["account_user_id"]
        try:
            result = api.call("/codex/remote/control/client/enroll/finish", {
                "client_id": client, "step_up_token": step_up,
                "device_identity": {"key_id": identity["keyId"], "public_key_spki_der_base64": identity["publicKeySpkiDerBase64"],
                                    "algorithm": identity["algorithm"], "protection_class": identity["protectionClass"]},
                "device_key_proof": enrollment_proof(started["device_key_challenge"], key, user, client),
            })
            record = {"client_id": client, "account_user_id": user, "key_id": key.key_id, "public_key": key.public_key}
            self._validate_enrollment(result, record)
            self._saved["controller"] = record
            self._clear_denial()
            self._save()
            self._cached = result
        except Exception:
            try:
                api.call("/wham/remote/control/clients/" + parse.quote(client, safe=""), method="DELETE")
            except Exception:
                pass
            raise

    @staticmethod
    def _validate_enrollment(result: dict, record: dict) -> None:
        if any(result.get(field) != record[field] for field in ("client_id", "account_user_id")) or result.get("scopes") != SCOPES:
            raise ValueError("Unexpected relay controller enrollment response")
        expires = datetime.fromisoformat(result["expires_at"].replace("Z", "+00:00")).timestamp()
        if expires <= time.time() or not result.get("remote_control_token"):
            raise ValueError("Relay controller token is expired or missing")

    def _clear_denial(self) -> None:
        self._retry_after = 0.0
        self._refresh_attempted = False

    def connection(self) -> tuple[dict, dict, object]:
        with self._lock:
            if time.monotonic() < self._retry_after:
                raise AuthorizationRequired(self._message)
            record = self._saved.get("controller")
            if not record:
                raise AuthorizationRequired("Authorize this Deck for Remote Control first")
            try:
                api = self._api()
                try:
                    return self._refresh_controller(api, record)
                except RelayHttpError as exc:
                    if exc.status != 401 or self._refresh_attempted:
                        raise
                    # Restart the challenge, never replay a signed proof or a user action.
                    self._refresh_attempted = True
                    return self._refresh_controller(self._api(force_refresh=True), record)
            except (RelayHttpError, AuthorizationRequired) as exc:
                if isinstance(exc, RelayHttpError) and exc.status not in {401, 403, 404}:
                    raise
                self._cached = None
                self._retry_after = time.monotonic() + 60
                self._message = ("Check your ChatGPT sign-in. Retrying in a minute."
                                 if isinstance(exc, AuthorizationRequired) or exc.status == 401
                                 else "Relay denied access. Retrying in a minute. If this persists, authorize this Deck again.")
                raise AuthorizationRequired(self._message) from None

    def _refresh_controller(self, api: RelayApi, record: dict) -> tuple[dict, dict, object]:
        if record["account_user_id"] not in api.user_ids:
            raise AuthorizationRequired("ChatGPT identity changed; sign in again")
        key = self._device_key()
        if key.key_id != record["key_id"] or key.public_key != record["public_key"]:
            raise AuthorizationRequired("Relay device key changed; authorize this Deck again")
        if self._cached:
            expires = datetime.fromisoformat(self._cached["expires_at"].replace("Z", "+00:00")).timestamp()
            if expires > time.time() + 60:
                return api.headers(), dict(self._cached), key
        started = api.call("/codex/remote/control/client/refresh/start", {"client_id": record["client_id"]})
        if any(started.get(field) != record[field] for field in ("client_id", "account_user_id")):
            raise ValueError("Relay refresh belongs to a different controller")
        result = api.call("/codex/remote/control/client/refresh/finish", {
            "client_id": record["client_id"], "device_key_proof": enrollment_proof(started["device_key_challenge"], key,
                record["account_user_id"], record["client_id"], refresh=True),
        })
        self._validate_enrollment(result, record)
        self._cached = result
        if self._retry_after:
            self._message = "Deck authorized. Select a paired PC, or enter a new PC pairing code."
        self._clear_denial()
        return api.headers(), dict(result), key

    def environments(self) -> list[dict]:
        with self._lock:
            record = self._saved.get("controller")
            if not record:
                return []
            api = self._api()
            result = api.call("/codex/remote/control/clients/" + parse.quote(record["client_id"], safe="") + "/environments")
            return [{"id": item["env_id"], "name": item.get("display_name") or item.get("name") or item["env_id"],
                     "online": bool(item.get("online"))} for item in result.get("items", []) if item.get("env_id")]

    def pair(self, code: str) -> dict:
        with self._lock:
            record = self._saved.get("controller")
            if not record:
                raise RuntimeError("Authorize this Deck first")
            if not code.strip() or len(code) > 256:
                raise ValueError("Enter the current pairing code from your PC")
            self._api().call("/wham/remote/control/client/pair", {"client_id": record["client_id"], "manual_pairing_code": code.strip()})
            self._message = "PC paired. Choose it from the computer list and connect."
            return self.status()

    def revoke(self) -> dict:
        with self._lock:
            record = self._saved.get("controller")
            if record:
                try:
                    self._api().call("/wham/remote/control/clients/" + parse.quote(record["client_id"], safe=""), method="DELETE")
                except RelayHttpError as exc:
                    if exc.status != 404:
                        raise
            self._saved.pop("controller", None)
            self._cached = None
            self._clear_denial()
            self._save()
            self._message = "This Deck's relay authorization was revoked."
            return self.status()

    def close(self) -> None:
        self.cancel_login()
