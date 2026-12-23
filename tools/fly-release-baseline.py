"""Resolve the currently deployed Fly image without logging private platform data."""
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import tomllib


def current_digest(app):
    result = subprocess.run(['flyctl', 'machine', 'list', '-a', app, '--json'],
                            capture_output=True, check=True, timeout=45)
    refs = [machine['image_ref'] for machine in json.loads(result.stdout)
            if machine['state'] not in ('destroyed', 'destroying')]
    digests = {ref['digest'] for ref in refs}
    if (len(digests) != 1 or any(ref['registry'] != 'registry.fly.io' or ref['repository'] != app
                                 for ref in refs) or not re.fullmatch(r'sha256:[a-f0-9]{64}', next(iter(digests)))):
        raise ValueError('The app has no single deployed image digest')
    return next(iter(digests))


def run(mode):
    config = tomllib.loads(Path('fly.toml').read_text())
    app = config['app']
    if mode == 'bridge-ref':
        digest = os.environ.get('BRIDGE_DIGEST', '')
        if not re.fullmatch(r'sha256:[a-f0-9]{64}', digest):
            sys.exit('::error title=Bridge digest missing::Publish and validate the bridge image again.')
        print(f'registry.fly.io/{app}@{digest}')
        return
    env = config['env']
    target = [app, env['APP_ORIGIN'], env['DB_HOST'], str(env.get('DB_PORT', 3306)), env['DB_DATABASE']]
    target_hash = hashlib.sha256(json.dumps(target).encode()).hexdigest()
    try:
        digest = current_digest(app)
    except (KeyError, ValueError, TypeError, OSError, subprocess.SubprocessError):
        sys.exit('::error title=Fly baseline lookup failed::Expected one deployed image digest. Check app Machines, Fly token and active deployments.')
    if mode in ('check', 'publish-bridge'):
        if target_hash != os.environ.get('RELEASE_TARGET'):
            sys.exit('::error title=Fly release target changed::Compare the private Fly configuration used by validation, migration and deployment.')
        if digest != os.environ.get('BASELINE_DIGEST'):
            sys.exit('::error title=Fly baseline changed::The deployed image changed after validation. Start a new release run.')
        if mode == 'check':
            return
    with tempfile.TemporaryDirectory() as docker_config:
        env = dict(os.environ, DOCKER_CONFIG=docker_config)
        try:
            def execute(command):
                subprocess.run(command, env=env, stdout=subprocess.DEVNULL,
                               stderr=subprocess.DEVNULL, check=True, timeout=180)

            execute(['flyctl', 'auth', 'docker'])
            if mode == 'publish-bridge':
                tag = f"registry.fly.io/{app}:bridge-{os.environ['GITHUB_RUN_ID']}-{os.environ['GITHUB_RUN_ATTEMPT']}"
                execute(['docker', 'tag', 'guild-migration-bridge', tag])
                result = subprocess.run(['docker', 'push', tag], env=env, capture_output=True,
                                        check=True, timeout=300, text=True)
                match = re.search(r'digest: (sha256:[a-f0-9]{64})\b', result.stdout)
                if not match:
                    sys.exit('::error title=Bridge publish failed::Registry returned no immutable image digest.')
                with open(os.environ['GITHUB_OUTPUT'], 'a') as output:
                    print('bridge_digest=' + match[1], file=output)
                print('Validated bridge digest: ' + match[1])
                return
            images = [(f'registry.fly.io/{app}@{digest}', 'guild-migration-baseline')]
            if rollback := os.environ.get('DEPLOY_IMAGE'):
                images.append((rollback, 'guild-migration-rollback'))
            for image, tag in images:
                execute(['docker', 'pull', image])
                execute(['docker', 'tag', image, tag])
        except (OSError, subprocess.SubprocessError):
            if mode == 'publish-bridge':
                sys.exit('::error title=Bridge publish failed::Check Fly registry write access and the validated local image.')
            sys.exit('::error title=Fly image pull failed::Check registry access and availability of the deployed or requested rollback image.')
    with open(os.environ['GITHUB_OUTPUT'], 'a') as output:
        print(f'baseline_digest={digest}', file=output)
        print(f'release_target={target_hash}', file=output)


if __name__ == '__main__':
    if sys.argv[1:] not in (['prepare'], ['check'], ['publish-bridge'], ['bridge-ref']):
        sys.exit('Unknown release image command')
    try:
        run(sys.argv[1])
    except (KeyError, ValueError, OSError):
        sys.exit('::error title=Fly configuration unavailable::Prepare the private release configuration before checking the baseline.')
