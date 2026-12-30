#!/usr/bin/env bash
# Writes credentials.json for a local-credentials iOS build. Holds the certificate password: gitignored, never print it.
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077
SIGNING="$HOME/.credentials/ttdp-ios" python3 - <<'PY'
import json, os
d = os.environ["SIGNING"]
password = open(f"{d}/p12.pass").read().strip()
ios = {
    "provisioningProfilePath": f"{d}/appstore.mobileprovision",
    "distributionCertificate": {"path": f"{d}/dist.p12", "password": password},
}
with open("credentials.json", "w") as f:
    json.dump({"ios": ios}, f)
PY
echo "credentials.json written. Delete it after the build."
