Your work tabs can stay open while you play.

VANTA 1.0.0 is our first stable Windows release. Switch spaces, pause downloads during games and put idle pages to sleep. After an unexpected shutdown, choose which tabs to bring back.

Explore seven planets, each with a different browser feature, or watch the 31-second film at https://aqsyloo.github.io/Vanta/

Windows x64 · Microsoft Edge WebView2 required · English and Russian. This build is unsigned. Close VANTA before updating and verify your download against SHA256SUMS.txt.

[Telegram](https://t.me/nexusaq) · [Download guide](https://aqsyloo.github.io/Vanta/download.html#install) · [Privacy](https://github.com/aqsyloo/Vanta/blob/v1.0.0/PRIVACY.md)

### Choose your build

- **Vanta-Setup-x64.exe** installs for the current Windows user. It registers VANTA for HTTP and HTTPS. Choose your default browser manually in Windows Settings.
- **Vanta-Windows-x64.zip** runs after extraction. Keep the loader DLL next to vanta.exe. Both builds use the same local profile.

### Upgrading

Setup recognizes legacy 0.9.9 registrations and preserves the stable profile. Local backups under `%LOCALAPPDATA%\VantaBackups` can contain readable personal data. Remove unneeded backups after checking the upgrade. RC users can opt into library and vault import when the stable profile is unused. If you already have a stable library, use Diagnostics to merge bookmarks.

### Validation and limitations

See [validation notes](https://github.com/aqsyloo/Vanta/blob/v1.0.0/VALIDATION.md). Site login, protected streaming and game overlays can vary by machine. The 24-hour endurance run was still in progress at release.
