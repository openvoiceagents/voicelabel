"""Build hook: copies the cloud scripts and templates from ../deploy into the package when
building from the repository. A source package already holds them under
voicelabel/deploy, so building a wheel from it needs nothing more."""

from pathlib import Path

from hatchling.builders.hooks.plugin.interface import BuildHookInterface


class CustomBuildHook(BuildHookInterface):
    def initialize(self, version, build_data):
        repo = Path(self.root).parent
        if not (repo / "deploy").is_dir():
            return
        for cloud in ("aws", "azure", "gcp"):
            build_data["force_include"][str(repo / "deploy" / cloud)] = f"voicelabel/deploy/{cloud}"
        build_data["force_include"][str(repo / "LICENSE")] = "voicelabel/LICENSE"
