"""Validate private deployment configuration without logging its contents."""
import json
import os
from pathlib import Path
import re
import sys
import tomllib


class DeploymentConfigurationError(ValueError):
    pass


def prepare(config, image, folder):
    data = tomllib.loads(config)
    app = data.get('app', '')
    env = data.get('env', {})
    service = data.get('http_service', {})
    if not re.fullmatch(r'[a-z0-9][a-z0-9-]{1,61}[a-z0-9]', app):
        raise DeploymentConfigurationError('Set the Fly app name in FLY_DEPLOY_CONFIG.')
    if env.get('NODE_ENV') != 'production' or env.get('DB_SSL_MODE') != 'verify_identity':
        raise DeploymentConfigurationError('Set NODE_ENV=production and DB_SSL_MODE=verify_identity.')
    if service.get('internal_port') != 3001 or service.get('force_https') is not True:
        raise DeploymentConfigurationError('Configure the HTTPS service on internal port 3001.')
    if data.get('deploy', {}).get('release_command') or data.get('files'):
        raise DeploymentConfigurationError('Remove release_command and files. The workflow runs migrations in its dedicated job.')
    if any(re.search(r'PASSWORD|SECRET|TOKEN|ACCESS_KEY|USERNAME|SSL_CA', key, re.I) for key in env):
        raise DeploymentConfigurationError('Move application credentials out of fly.toml and into Fly Secrets.')
    if image and not re.fullmatch(r'registry\.fly\.io/' + re.escape(app) + r'@sha256:[a-f0-9]{64}', image):
        raise DeploymentConfigurationError('Rollback requires an immutable digest from the configured app registry.')
    folder = Path(folder)
    folder.mkdir(parents=True, exist_ok=True)
    target = folder / 'fly.toml'
    with open(target, 'x', opener=lambda path, flags: os.open(path, flags, 0o600)) as handle:
        handle.write(config)
    return target


def check_migration_target(config, migration, backup):
    target = config['env']
    if (migration.get('DB_HOST') != target['DB_HOST'] or migration.get('DB_DATABASE') != target['DB_DATABASE']
            or str(migration.get('DB_PORT', 3306)) != str(target.get('DB_PORT', 3306))):
        raise DeploymentConfigurationError('Check DB_HOST, DB_PORT and DB_DATABASE in MYSQL_MIGRATION_CONFIG against the Fly deployment target.')
    if backup.get('R2_BUCKET') and backup['R2_BUCKET'] == target.get('R2_BUCKET'):
        raise DeploymentConfigurationError('Use a dedicated private bucket for MySQL backups.')


if __name__ == '__main__':
    try:
        if sys.argv[1:] == ['--check-migration-target']:
            check_migration_target(tomllib.loads(Path('fly.toml').read_text()),
                                   json.loads(os.environ.get('MYSQL_MIGRATION_CONFIG') or '{}'),
                                   json.loads(os.environ.get('MIGRATION_BACKUP_CONFIG') or '{}'))
        elif not sys.argv[1:]:
            prepare(os.environ['FLY_DEPLOY_CONFIG'], os.environ.get('DEPLOY_IMAGE', ''), os.environ['GITHUB_WORKSPACE'])
        else:
            raise DeploymentConfigurationError('Unrecognized deployment configuration command.')
    except DeploymentConfigurationError as error:
        sys.exit(f'::error title=Deployment configuration rejected::{error}')
    except (KeyError, ValueError, TypeError, AttributeError, OSError):
        sys.exit('::error title=Deployment configuration rejected::Check required private settings and TOML or JSON syntax. Values withheld.')
