import importlib.util
from pathlib import Path
import stat
import os
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch
from contextlib import chdir, redirect_stdout
from io import StringIO

spec = importlib.util.spec_from_file_location('deploy', Path(__file__).resolve().parents[1] / 'tools/prepare-fly-deploy.py')
deploy = importlib.util.module_from_spec(spec)
spec.loader.exec_module(deploy)
CONFIG = '''app="example-guild"
[env]
NODE_ENV="production"
DB_SSL_MODE="verify_identity"
[http_service]
internal_port=3001
force_https=true
'''


class DeployTest(unittest.TestCase):
    def test_private_file_and_no_overwrite(self):
        with tempfile.TemporaryDirectory() as folder:
            target = deploy.prepare(CONFIG, '', folder)
            self.assertEqual(stat.S_IMODE(target.stat().st_mode), 0o600)
            self.assertEqual(target.read_text(), CONFIG)
            with self.assertRaises(FileExistsError):
                deploy.prepare(CONFIG, '', folder)

    def test_rejects_unsafe_config_before_writing(self):
        variants = [CONFIG.replace('verify_identity', 'disabled'), CONFIG.replace('force_https=true', 'force_https=false'), CONFIG.replace('[http_service]', 'DB_PASSWORD="secret"\n[http_service]'), CONFIG + '\n[deploy]\nrelease_command="reset"\n']
        for config in variants:
            with self.subTest(config=config), tempfile.TemporaryDirectory() as folder:
                with self.assertRaises(ValueError):
                    deploy.prepare(config, '', folder)
                self.assertFalse((Path(folder) / 'fly.toml').exists())

    def test_invalid_secret_is_not_logged(self):
        marker = 'private-value-never-log'
        with tempfile.TemporaryDirectory() as folder:
            result = subprocess.run([sys.executable, str(spec.origin)], env={**os.environ, 'FLY_DEPLOY_CONFIG': marker, 'GITHUB_WORKSPACE': folder}, capture_output=True, text=True)
            self.assertNotEqual(result.returncode, 0)
            self.assertNotIn(marker, result.stdout + result.stderr)
            self.assertNotIn('Traceback', result.stderr)

    def test_rollback_only_same_app_digest(self):
        with tempfile.TemporaryDirectory() as folder:
            deploy.prepare(CONFIG, 'registry.fly.io/example-guild@sha256:' + 'a' * 64, folder)
        for image in ['registry.fly.io/other@sha256:' + 'a' * 64, 'registry.fly.io/example-guild:latest', '$(echo unsafe)']:
            with tempfile.TemporaryDirectory() as folder:
                with self.assertRaises(ValueError):
                    deploy.prepare(CONFIG, image, folder)

    def test_migration_configuration_matches_deployment_and_uses_a_dedicated_backup_bucket(self):
        database = {'DB_HOST': 'database.example.test', 'DB_DATABASE': 'guild'}
        config = {'env': {**database, 'DB_PORT': 3306, 'R2_BUCKET': 'example-attachments'}}
        deploy.check_migration_target(config, database, {'R2_BUCKET': 'example-backups'})
        with self.assertRaisesRegex(ValueError, 'DB_HOST, DB_PORT and DB_DATABASE'):
            deploy.check_migration_target(config, {**database, 'DB_PORT': 3307}, {})
        with self.assertRaisesRegex(ValueError, 'dedicated private bucket'):
            deploy.check_migration_target(config, database, {'R2_BUCKET': 'example-attachments'})


baseline_spec = importlib.util.spec_from_file_location('baseline', Path(spec.origin).with_name('fly-release-baseline.py'))
baseline = importlib.util.module_from_spec(baseline_spec)
baseline_spec.loader.exec_module(baseline)


class BridgeTest(unittest.TestCase):
    def test_publish_and_deploy_use_the_validated_digest(self):
        current = 'sha256:' + 'a' * 64
        pushed = 'sha256:' + 'b' * 64
        config = CONFIG.replace('[env]', '[env]\nAPP_ORIGIN="https://example.test"\nDB_HOST="mysql"\nDB_DATABASE="test"')
        with tempfile.TemporaryDirectory() as folder, chdir(folder), patch.dict(os.environ, {
            'GITHUB_OUTPUT': 'outputs', 'GITHUB_RUN_ID': '123', 'GITHUB_RUN_ATTEMPT': '2'
        }, clear=True), patch.object(baseline, 'current_digest', return_value=current), patch.object(subprocess, 'run') as run:
            Path('fly.toml').write_text(config)
            baseline.run('prepare')
            outputs = Path('outputs')
            # Restore the case-sensitive digest and target as passed between jobs.
            for line in outputs.read_text().splitlines():
                key, value = line.split('=', 1)
                os.environ[key.upper()] = value
            run.reset_mock()
            run.return_value.stdout = f'bridge-123-2: digest: {pushed} size: 123'
            with redirect_stdout(StringIO()):
                baseline.run('publish-bridge')
            tag = 'registry.fly.io/example-guild:bridge-123-2'
            self.assertEqual(run.call_args_list[-2].args[0], ['docker', 'tag', 'guild-migration-bridge', tag])
            self.assertEqual(run.call_args.args[0], ['docker', 'push', tag])
            self.assertEqual(outputs.read_text().splitlines()[-1], 'bridge_digest=' + pushed)
            for invalid in ['', 'latest', 'sha256:abc', pushed + ' extra']:
                os.environ['BRIDGE_DIGEST'] = invalid
                with self.assertRaisesRegex(SystemExit, 'Bridge digest missing'):
                    baseline.run('bridge-ref')
            os.environ['BRIDGE_DIGEST'] = pushed
            with redirect_stdout(StringIO()) as ref:
                baseline.run('bridge-ref')
            self.assertEqual(ref.getvalue().strip(), 'registry.fly.io/example-guild@' + pushed)
            run.return_value.stdout = 'no registry digest'
            with self.assertRaisesRegex(SystemExit, 'Bridge publish failed'):
                baseline.run('publish-bridge')
            run.reset_mock()
            os.environ['BASELINE_DIGEST'] = pushed
            with self.assertRaisesRegex(SystemExit, 'Fly baseline changed'):
                baseline.run('publish-bridge')
            run.assert_not_called()


if __name__ == '__main__':
    unittest.main()
