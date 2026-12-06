#!/usr/bin/env bash
# SADDAM PLAYER — publish to GitHub and trigger the real APK build.
# Usage:  bash publish-github.sh <GITHUB_USERNAME> <PERSONAL_ACCESS_TOKEN> [REPO_NAME]
# The token needs scopes: repo + workflow  (classic PAT)  OR  "Contents: Read & write" + "Actions: read" (fine-grained).
set -euo pipefail

USER_NAME="${1:?usage: publish-github.sh <username> <token> [repo]}"
TOKEN="${2:?missing token}"
REPO="${3:-SADDAM-PLAYER}"
API="https://api.github.com"

echo ">> 1/5 ensure git repo"
if [ ! -d .git ]; then
  git init -q
fi
git add -A
git -c user.name="${USER_NAME}" -c user.email="${USER_NAME}@users.noreply.github.com" commit -q -m "SADDAM PLAYER v1.0.0 — web + native Android player" || echo "(nothing new to commit)"
git branch -M main

echo ">> 2/5 create repository if missing"
EXISTS=$(curl -s -o /dev/null -w "%{http_code}" -H "Authorization: Bearer ${TOKEN}" "${API}/repos/${USER_NAME}/${REPO}")
if [ "${EXISTS}" != "200" ]; then
  curl -s -X POST -H "Authorization: Bearer ${TOKEN}" -H "Accept: application/vnd.github+json" \
    "${API}/user/repos" -d "{\"name\":\"${REPO}\",\"public\":true,\"auto_init\":false}" > /dev/null
  echo "   created ${USER_NAME}/${REPO}"
else
  echo "   ${USER_NAME}/${REPO} already exists"
fi

echo ">> 3/5 push"
git remote remove origin 2>/dev/null || true
git remote add origin "https://x-access-token:${TOKEN}@github.com/${USER_NAME}/${REPO}.git"
git push -q -u origin main

echo ">> 4/5 workflows triggered (ci.yml + android.yml)"
echo "   watch: https://github.com/${USER_NAME}/${REPO}/actions"

echo ">> 5/5 when 'Android APK' run finishes, download the artifact:"
echo "   https://github.com/${USER_NAME}/${REPO}/actions/workflows/android.yml"
echo "   Artifacts -> saddam-player-debug-apk -> app-debug.apk"
echo "DONE"
