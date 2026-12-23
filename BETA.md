# VANTA 1.3.0 Velocity Beta 1

This is a Windows x64 test build. It requires the Microsoft Edge WebView2 Runtime. The installer and ZIP are unsigned. Compare the SHA-256 of your download with the matching line in the beta folder's SHA256SUMS.txt.

Run the beta installer or extract the entire ZIP to a new folder and launch vanta.exe. Setup defaults to `%LOCALAPPDATA%\Programs\VANTA Beta`. Both packages use `%LOCALAPPDATA%\VantaVelocityBeta`. The beta does not import your stable profile or install stable updates. Keep only one instance of the beta open at a time. The optional Nexus Link bridge is shared with other versions, so enable it in only one running browser.

## Try the changes

1. Open VANTA Command → Performance Lab. Select VANTA memory or system CPU, GPU or RAM and switch between 1, 5, 15 and 60 minutes. Startup measures the interface. Next frame p95 uses up to 120 recent switches for your current space. Samples are kept in memory.
2. Enable gradual restore in Performance Lab. This also enables session restore. Reopen VANTA with several saved tabs in one space. The selected tab opens first. Up to three nearby pages can then load one at a time. High load, battery power, Boost and private browsing pause warm-up.
3. Adaptive memory is enabled by default. At 82% system RAM usage the idle timeout is capped at three minutes. At 92% it drops to one minute. Recovery thresholds of 76% and 86% avoid frequent toggling. Sleep and unloading are separate controls. Leave deep sleep off if you need to keep page state.
4. Type into a form and open another tab. Look for Editing in the tab manager. Main-document edits and active media capture can prevent automatic sleep. Embedded documents, custom editors and some media APIs may evade detection. Save your work and explicitly protect important tabs.
5. Turn on VANTA Boost, wait for a few samples, turn it off and open Gaming 6.0. Allow several seconds for the post-session reading. The report retains up to eight sessions. CPU and GPU describe the whole PC. Nexus Link is optional and offers Boost + Eco, Boost only and Monitor only. Monitor only leaves manual Boost available.

See [test results and limitations](VALIDATION.md) and [privacy](PRIVACY.md).
