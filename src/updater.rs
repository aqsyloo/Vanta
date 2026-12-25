// Only a package returned by our own downloader can reach this queue.
// The renderer cannot supply an executable path or an asset digest.
use super::{send, Proxy};
use serde_json::json;
use sha2::{Digest, Sha256};
use std::{
    os::windows::{fs::OpenOptionsExt, process::CommandExt},
    path::PathBuf,
    process::Command,
    sync::{Arc, Mutex},
};

pub fn supported() -> bool {
    if env!("CARGO_PKG_VERSION").contains('-') {
        return false;
    }
    let (Ok(current), Some(base)) = (std::env::current_exe(), std::env::var_os("LOCALAPPDATA"))
    else {
        return false;
    };
    let root = PathBuf::from(base).join("Programs").join("VANTA");
    current
        .to_string_lossy()
        .eq_ignore_ascii_case(&root.join("vanta.exe").to_string_lossy())
        && root.join("Setup.exe").is_file()
}

struct Package {
    path: PathBuf,
    digest: String,
}
impl Package {
    fn parse(reply: &str) -> Option<Self> {
        let (id, hash) = reply.split_once('|')?;
        if id.len() != 32
            || hash.len() != 64
            || !id
                .bytes()
                .chain(hash.bytes())
                .all(|v| v.is_ascii_hexdigit())
        {
            return None;
        }
        Some(Self {
            path: std::env::temp_dir().join(format!("Vanta-{id}.exe")),
            digest: hash.to_owned(),
        })
    }
    fn verified(&self) -> std::io::Result<std::fs::File> {
        let mut f = std::fs::OpenOptions::new()
            .read(true)
            .share_mode(1)
            .open(&self.path)?;
        let mut hasher = Sha256::new();
        use std::io::Read;
        let mut buf = [0u8; 32768];
        loop {
            let len = f.read(&mut buf)?;
            if len == 0 {
                break;
            }
            hasher.update(&buf[..len]);
        }
        if hasher
            .finalize()
            .iter()
            .map(|b| format!("{b:02x}"))
            .collect::<String>()
            != self.digest
        {
            return Err(std::io::Error::other("Asset changed"));
        }
        Ok(f)
    }
    fn discard(&self) {
        let _ = std::fs::remove_file(&self.path);
    }
}
#[derive(Default)]
struct State {
    generation: u64,
    busy: bool,
    package: Option<Package>,
}
#[derive(Default)]
pub struct Updater(Arc<Mutex<State>>);
impl Updater {
    pub fn cancel(&self) {
        let mut s = self.0.lock().unwrap();
        s.generation = s.generation.wrapping_add(1);
        s.busy = false;
        if let Some(pkg) = s.package.take() {
            pkg.discard()
        }
    }
    pub fn prepare(&self, p: Proxy, tag: String, beta: bool) {
        if !supported() {
            send(&p, json!({"op":"installer","status":"manual"}));
            return;
        }
        let state = self.0.clone();
        let generation = {
            let mut s = state.lock().unwrap();
            if s.busy || s.package.is_some() {
                return;
            }
            s.busy = true;
            s.generation
        };
        std::thread::spawn(move || {
            use std::io::{BufRead, BufReader};
            let reply = Command::new(
                PathBuf::from(std::env::var_os("SystemRoot").unwrap())
                    .join("System32/WindowsPowerShell/v1.0/powershell.exe"),
            )
            .args([
                "-NoProfile",
                "-NonInteractive",
                "-Command",
                include_str!("update.ps1"),
            ])
            .env("VANTA_CHECK_ONLY", "no")
            .env("VANTA_TAG", tag)
            .env("VANTA_CHANNEL", if beta {"beta"}else{"stable"})
            .creation_flags(0x08000000)
            .stdout(std::process::Stdio::piped())
            .stderr(std::process::Stdio::null())
            .spawn().ok().and_then(|mut child|{
                let mut line=String::new();
                for record in BufReader::new(child.stdout.take()?).lines().map_while(Result::ok){
                    if let Some(fields)=record.strip_prefix("progress|"){
                        if generation != state.lock().unwrap().generation {continue}
                        let fields:Vec<_>=fields.split('|').map(str::parse::<u64>).collect::<Result<_,_>>().unwrap_or_default();
                        if let [got,total,ms]=fields.as_slice(){
                            if got<=total && *total>0 && *total<=268435456{
                                send(&p,json!({"op":"installer","status":"progress","got":got,"total":total,"elapsed":ms}));
                            }
                        }
                    }else{line=record;}
                }
                child.wait().ok()?.success().then_some(line)
            })
            .unwrap_or_default();
            let package = Package::parse(&reply);
            let mut s = state.lock().unwrap();
            if generation != s.generation {
                if let Some(pkg) = package {
                    pkg.discard()
                }
                return;
            }
            s.busy = false;
            s.package = package;
            let status = if s.package.is_some() {
                "staged"
            } else if reply == "current" {
                "current"
            } else {
                "error"
            };
            send(&p, json!({"op":"installer","status":status}));
        });
    }
    pub fn on_exit(&self, restart: bool) {
        let mut s = self.0.lock().unwrap();
        s.generation = s.generation.wrapping_add(1);
        let Some(pkg) = s.package.take() else { return };
        if supported() {
            // Hold a read-only, non-delete-sharing handle until Windows opens the image.
            if let Ok(_lock) = pkg.verified() {
                if Command::new(&pkg.path)
                    .args(["/afterexit", &std::process::id().to_string()])
                    .args(restart.then_some("/restart"))
                    .spawn()
                    .is_ok()
                {
                    return;
                }
            }
        }
        pkg.discard();
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn refuses_paths_and_non_digests() {
        for value in [
            "",
            "current",
            "C:\\temp\\setup.exe|123",
            &format!("{}|{}", "../a".repeat(8), "0".repeat(64)),
            &format!("{}|{}", "0".repeat(32), "g".repeat(64)),
        ] {
            assert!(Package::parse(value).is_none());
        }
    }
    #[test]
    fn rechecks_contents_and_cancel_removes_file() {
        let path = std::env::temp_dir().join(format!(
            "mirage-check-{}-{}.tmp",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        let mut f = std::fs::File::create_new(&path).unwrap();
        std::io::Write::write_all(&mut f, b"test").unwrap();
        drop(f);
        let pkg = Package {
            path: path.clone(),
            digest: Sha256::digest(b"test")
                .iter()
                .map(|b| format!("{b:02x}"))
                .collect(),
        };
        assert!(pkg.verified().is_ok());
        std::fs::write(&path, b"edit").unwrap();
        assert!(pkg.verified().is_err());
        let manager = Updater::default();
        manager.0.lock().unwrap().package = Some(pkg);
        manager.cancel();
        assert!(!path.exists());
    }
}
