#!/usr/bin/env bash

set -euo pipefail

if [[ -z "${APPLE_SIGNING_P12_BASE64:-}" || -z "${APPLE_SIGNING_P12_PASSWORD:-}" ]]; then
  echo "APPLE_SIGNING_P12_BASE64 and APPLE_SIGNING_P12_PASSWORD are required." >&2
  exit 1
fi

if [[ -z "${RUNNER_TEMP:-}" || -z "${GITHUB_ENV:-}" ]]; then
  echo "RUNNER_TEMP and GITHUB_ENV are required." >&2
  exit 1
fi

certificate_path="${RUNNER_TEMP}/punchpress-release-certificates.p12"
keychain_path="${RUNNER_TEMP}/punchpress-release-$(uuidgen).keychain-db"
keychain_password="$(openssl rand -hex 32)"
search_list_path="${RUNNER_TEMP}/punchpress-release-keychain-search-list"

{
  echo "PUNCHPRESS_RELEASE_CERTIFICATE_PATH=${certificate_path}"
  echo "PUNCHPRESS_RELEASE_KEYCHAIN_PATH=${keychain_path}"
  echo "PUNCHPRESS_RELEASE_KEYCHAIN_SEARCH_LIST_PATH=${search_list_path}"
} >>"${GITHUB_ENV}"

umask 077
printf "%s" "${APPLE_SIGNING_P12_BASE64}" | base64 -D >"${certificate_path}"

security create-keychain -p "${keychain_password}" "${keychain_path}"
security set-keychain-settings -lut 21600 "${keychain_path}"
security unlock-keychain -p "${keychain_password}" "${keychain_path}"
security import "${certificate_path}" \
  -P "${APPLE_SIGNING_P12_PASSWORD}" \
  -A -t cert -f pkcs12 -k "${keychain_path}"

# Import Apple's Developer ID G2 intermediate CA into the temporary keychain so
# codesign validates the full chain even on fresh Macs without it installed.
dev_id_ca_path="${RUNNER_TEMP}/DeveloperIDG2CA.cer"
echo "PUNCHPRESS_RELEASE_DEV_ID_CA_PATH=${dev_id_ca_path}" >>"${GITHUB_ENV}"
curl -fsSL -o "${dev_id_ca_path}" "https://www.apple.com/certificateauthority/DeveloperIDG2CA.cer"
dev_id_ca_sha256="$(shasum -a 256 "${dev_id_ca_path}" | awk '{print $1}')"
imported_certificates="$(security find-certificate -a -Z "${keychain_path}")"
if ! grep -Fiqx "SHA-256 hash: ${dev_id_ca_sha256}" <<<"${imported_certificates}"; then
  security import "${dev_id_ca_path}" -t cert -k "${keychain_path}"
fi

security set-key-partition-list \
  -S apple-tool:,apple: \
  -k "${keychain_password}" \
  "${keychain_path}"

# Prepend the temporary keychain while preserving existing search keychains so
# macOS resolves Apple Developer ID intermediate certificates cleanly.
security list-keychains -d user | sed -e 's/^[[:space:]]*"//' -e 's/"$//' >"${search_list_path}"
search_list=()
while IFS= read -r existing_keychain; do
  if [[ -n "${existing_keychain}" ]]; then
    search_list+=("${existing_keychain}")
  fi
done <"${search_list_path}"
security list-keychains -d user -s "${keychain_path}" ${search_list[@]+"${search_list[@]}"}

identities="$(security find-identity -v -p codesigning "${keychain_path}")"
echo "${identities}"
if ! grep -Fq "Developer ID Application:" <<<"${identities}"; then
  echo "Imported Apple signing p12 does not contain a valid Developer ID Application identity." >&2
  exit 1
fi
