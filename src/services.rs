use super::*;
use std::os::windows::process::CommandExt;
#[link(name = "user32")]
extern "system" {
    fn GetForegroundWindow() -> isize;
    fn GetWindowRect(hwnd: isize, r: *mut i32) -> i32;
    fn GetSystemMetrics(n: i32) -> i32;
    fn GetDesktopWindow() -> isize;
    fn GetShellWindow() -> isize;
    fn GetWindowThreadProcessId(hwnd: isize, pid: *mut u32) -> u32;
}
pub fn monitor(p: Proxy, reduced:std::sync::Arc<std::sync::atomic::AtomicBool>) {
    std::thread::spawn(move || {
        let mut prev = (0, 0);
        let _ = evolution::stats(&mut prev);
        let gpu = monitor::Gpu::start();
        let network=monitor::Gpu::network();
        let mut startup = true;
        let mut skipped=0;
        let mut last = String::new();
        loop {
            std::thread::sleep(std::time::Duration::from_millis(if startup {
                850
            } else {
                3000
            }));
            startup = false;
            let mut data = evolution::stats(&mut prev);
            // Preserve the RAM and fullscreen cadence. Reduce expensive PDH sampling
            // only while minimized, without a HUD, a mini window or an active report.
            if !reduced.load(std::sync::atomic::Ordering::Relaxed) || skipped>=3 {
                data["gpu"] = json!(gpu.as_ref().and_then(|g| g.sample()));
                data["network"]=json!(network.as_ref().and_then(|n|n.sample()));
                skipped=0;
            } else { skipped+=1; }
            data["idle"] = json!(monitor::idle());
            send(&p, data);
            let mut pid = 0;
            let active = unsafe {
                let hwnd = GetForegroundWindow();
                let mut rect = [0; 4];

                GetWindowThreadProcessId(hwnd, &mut pid);
                hwnd != 0
                    && pid != std::process::id()
                    && hwnd != GetShellWindow()
                    && hwnd != GetDesktopWindow()
                    && GetWindowRect(hwnd, rect.as_mut_ptr()) != 0
                    && rect == [0, 0, GetSystemMetrics(0), GetSystemMetrics(1)]
            };
            let name = if active {
                super::horizon::foreground_name(pid)
            } else {
                String::new()
            };
            let key = format!("{active}-{name}");
            if key != last {
                last = key;
                send(&p, json!({"op":"auto","value":active,"game":name}));
            }
        }
    });
}
pub fn fetch(p: Proxy, weather: bool, city: String) {
    std::thread::spawn(move || {
        let script = if weather {
            r#"[Console]::OutputEncoding=[Text.Encoding]::UTF8; $w=(Invoke-RestMethod -TimeoutSec 7 -Uri ('https://wttr.in/'+[uri]::EscapeDataString($env:VANTA_CITY)+'?format=j1')).current_condition[0]; if($w){$w.temp_C+'°C|'+$w.weatherCode}"#
        } else {
            r#"$r=@(Invoke-RestMethod -TimeoutSec 7 -Uri 'https://api.github.com/repos/aqsyloo/Vanta/releases'|ForEach-Object {$_}|Where-Object {!$_.draft -and ($_.assets.name -contains 'Vanta-Setup-x64.exe') -and $_.tag_name -match '^v\d+\.\d+\.\d+$'});if($r.Count){$stable=$r|Where-Object {!$_.prerelease}|Select-Object -First 1;$r[0].tag_name+'|'+$stable.tag_name}"#
        };
        let mut value = String::new();
        if let Ok(o) = std::process::Command::new(
            PathBuf::from(std::env::var_os("SystemRoot").unwrap())
                .join("System32/WindowsPowerShell/v1.0/powershell.exe"),
        )
        .args(["-NoProfile", "-NonInteractive", "-Command", script])
        .env("VANTA_CITY", city)
        .creation_flags(0x08000000)
        .output()
        {
            if o.status.success() {
                value = String::from_utf8_lossy(&o.stdout)
                    .trim()
                    .chars()
                    .take(48)
                    .collect();
            }
        }
        send(
            &p,
            json!({"op":if weather{"weather-result"}else{"updates-result"},"value":value}),
        );
    });
}
pub fn installer(p: Proxy, auto: bool) {
    std::thread::spawn(move || {
        let installed = PathBuf::from(std::env::var_os("LOCALAPPDATA").unwrap())
            .join("Programs/VANTA/vanta.exe");
        if auto
            && std::env::current_exe().ok().is_none_or(|x| {
                !x.to_string_lossy()
                    .eq_ignore_ascii_case(&installed.to_string_lossy())
            })
        {
            return;
        }
        let result = std::process::Command::new(
            PathBuf::from(std::env::var_os("SystemRoot").unwrap())
                .join("System32/WindowsPowerShell/v1.0/powershell.exe"),
        )
        .args([
            "-NoProfile",
            "-NonInteractive",
            "-Command",
            include_str!("update.ps1"),
        ])
        .env(
            "VANTA_UPDATE_PID",
            if auto {
                std::process::id().to_string()
            } else {
                String::new()
            },
        )
        .creation_flags(0x08000000)
        .output();
        let status = match result {
            Ok(o) if o.status.success() => String::from_utf8_lossy(&o.stdout).trim().to_string(),
            _ => "error".into(),
        };
        send(&p, json!({"op":"installer","status":status}));
    });
}
