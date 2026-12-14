#!/usr/bin/env bash
# Install from the official archive or a pre-downloaded, checksum-matching copy.
set -euo pipefail
if [[ $(uname -sm) != 'Linux x86_64' ]] || (( $# > 2 )); then
    echo 'Usage on Linux x64: install-linux.sh [parent directory [local archive]]' >&2
    exit 2
fi
target=${1:-"$HOME/.local/opt"}
name=blender-5.3.1-linux-x64
digest=32949925325bb85ee4273ea4c05841aa7abad81c5549c1543409f6824bc182fe
mkdir -p -- "$target"
target=$(realpath "$target")
if [[ -e "$target/$name" || -L "$target/$name" ]]; then
    echo "Refusing to replace $target/$name. Use an empty destination." >&2
    exit 1
fi

stage=$(mktemp -d "$target/.blender.XXXXXXXX")
trap 'rm -rf -- "$stage"' EXIT
if (( $# == 2 )); then
    cp -- "$2" "$stage/archive"
else
    for host in download.blender.org mirrors.dotsrc.org/blender ftp.halifax.rwth-aachen.de/blender; do
        if curl --proto '=https' -fsSL --connect-timeout 15 --max-time 300 --retry 1 \
            "https://$host/release/Blender5.3/$name.tar.xz" -o "$stage/archive"; then
            break
        fi
    done
fi

(
    cd "$stage"
    printf '%s  archive\n' "$digest" | sha256sum --check - >&2
    tar --no-same-owner -xJf archive
    ./"$name"/blender --version >&2
)
mv -T -- "$stage/$name" "$target/$name"
printf '%s\n' "$target/$name/blender"
