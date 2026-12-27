"""Experimental controller enrollment with browser step-up; excluded from the plugin ZIP.

Uses only an explicitly selected isolated Codex profile. Never reads desktop cookies
or copies a previously enrolled device's identity. No credentials are printed.
"""

import argparse
import json
from pathlib import Path
import sys
from urllib import parse

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from experiments.relay_device_key import WindowsDeviceKey
from py_modules.codex_remote.infrastructure.relay_identity import SCOPES, RelayApi, StepUpLogin, enrollment_proof, validate_step_up


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--home", type=Path, required=True, help="Explicit isolated Codex profile with prior device login")
    parser.add_argument("--authorize", action="store_true", help="Request browser step-up and create a temporary controller enrollment")
    args = parser.parse_args()
    key = None
    client_id = None
    api = None
    try:
        api = RelayApi(args.home)
        requirement = api.call("/wham/remote/control/mfa_requirement")
        environments = api.call("/codex/remote/control/environments")
        print(json.dumps({"mode": "controller-probe", "mfaRequirement": requirement.get("requirement"),
                          "environmentCount": len(environments.get("items", [])), "controllerConnected": False}), flush=True)
        if not args.authorize:
            return 0
        key = WindowsDeviceKey()
        login = StepUpLogin(api.account_id)
        print(json.dumps({"waitingForUser": True, "authorizationUrl": login.url}), flush=True)
        step_up = login.wait()
        validate_step_up(step_up, api)
        print(json.dumps({"browserAuthorizationCompleted": True}), flush=True)
        started = api.call("/codex/remote/control/client/enroll/start", {})
        client_id = started["client_id"]
        user_id = started["account_user_id"]
        if user_id not in api.user_ids:
            raise ValueError("Controller enrollment belongs to a different account")
        identity = key.identity()
        enrolled = api.call("/codex/remote/control/client/enroll/finish", {
            "client_id": client_id, "step_up_token": step_up,
            "device_identity": {"key_id": identity["keyId"], "public_key_spki_der_base64": identity["publicKeySpkiDerBase64"],
                                "algorithm": identity["algorithm"], "protection_class": identity["protectionClass"]},
            "device_key_proof": enrollment_proof(started["device_key_challenge"], key, user_id, client_id),
        })
        if enrolled.get("client_id") != client_id or enrolled.get("account_user_id") != user_id or enrolled.get("scopes") != SCOPES:
            raise ValueError("Unexpected controller enrollment response")
        print(json.dumps({"controllerEnrolled": True, "controllerConnected": False,
                          "note": "Enrollment alone does not establish a relay stream."}), flush=True)
        return 0
    except (OSError, ValueError, RuntimeError, TimeoutError, KeyError) as exc:
        print(json.dumps({"ok": False, "error": str(exc), "controllerConnected": False}), flush=True)
        return 2
    finally:
        if client_id and api:
            try:
                api.call("/wham/remote/control/clients/" + parse.quote(client_id, safe=""), method="DELETE")
                print(json.dumps({"testControllerRevoked": True}), flush=True)
            except (OSError, ValueError, RuntimeError) as exc:
                print(json.dumps({"testControllerRevoked": False, "error": str(exc)}), flush=True)
        if key:
            key.close()


if __name__ == "__main__":
    raise SystemExit(main())
