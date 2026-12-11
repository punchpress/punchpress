#!/usr/bin/env bash

set -euo pipefail

cleanup_failed=0

search_list_path="${PUNCHPRESS_RELEASE_KEYCHAIN_SEARCH_LIST_PATH:-}"
if [[ -n "${search_list_path}" && -e "${search_list_path}" ]]; then
  search_list=()
  while IFS= read -r existing_keychain; do
    if [[ -n "${existing_keychain}" ]]; then
      search_list+=("${existing_keychain}")
    fi
  done <"${search_list_path}"
  security list-keychains -d user -s ${search_list[@]+"${search_list[@]}"} || cleanup_failed=1
  rm -f "${search_list_path}" || cleanup_failed=1
fi

if [[ -n "${PUNCHPRESS_RELEASE_KEYCHAIN_PATH:-}" && -e "${PUNCHPRESS_RELEASE_KEYCHAIN_PATH}" ]]; then
  security delete-keychain "${PUNCHPRESS_RELEASE_KEYCHAIN_PATH}" || cleanup_failed=1
fi

for material_path in \
  "${PUNCHPRESS_RELEASE_CERTIFICATE_PATH:-}" \
  "${PUNCHPRESS_RELEASE_DEV_ID_CA_PATH:-}"; do
  if [[ -n "${material_path}" ]]; then
    rm -f "${material_path}" || cleanup_failed=1
  fi
done

if [[ "${cleanup_failed}" -ne 0 ]]; then
  echo "Apple signing material cleanup failed." >&2
  exit 1
fi
