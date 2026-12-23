use super::*;
use std::io::{self, Read, Write};
use std::time::{SystemTime, UNIX_EPOCH};

fn snapshot_name(s: &str) -> bool {
    s.strip_prefix("Vanta-")
        .and_then(|v| v.strip_suffix(".vanta"))
        .is_some_and(|s| s.len() == 32 && s.bytes().all(|c| c.is_ascii_hexdigit()))
}
const MAX: u64 = 12 * 1024 * 1024;
fn run(m: &Value) -> io::Result<Value> {
    let dir = PathBuf::from(m["folder"].as_str().unwrap_or("").trim());
    if !dir.is_absolute() || !dir.is_dir() {
        return Err(io::ErrorKind::NotFound.into());
    }
    let mut response = json!({});
    match m["action"].as_str() {
        Some("put") => {
            let data = m["data"]
                .as_str()
                .filter(|s| s.len() > 50 && s.len() <= MAX as usize)
                .ok_or(io::ErrorKind::InvalidInput)?;
            let id = SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap_or_default()
                .as_nanos();
            let name = format!("Vanta-{id:032x}.vanta");
            let mut f = fs::OpenOptions::new()
                .create_new(true)
                .write(true)
                .open(dir.join(&name))?;
            f.write_all(data.as_bytes())?;
            f.sync_all()?;
            response["written"] = json!(name);
        }
        Some("get") => {
            let name = m["name"]
                .as_str()
                .filter(|n| snapshot_name(n))
                .ok_or(io::ErrorKind::InvalidInput)?;
            let path = dir.join(name);
            let meta = fs::symlink_metadata(&path)?;
            if !meta.is_file() || meta.len() > MAX {
                return Err(io::ErrorKind::InvalidInput.into());
            }
            let mut data = String::new();
            fs::File::open(path)?.take(MAX).read_to_string(&mut data)?;
            response["data"] = json!(data);
        }
        Some("list") => {}
        _ => return Err(io::ErrorKind::InvalidInput.into()),
    }
    let mut names: Vec<_> = fs::read_dir(dir)?
        .flatten()
        .filter_map(|x| x.file_name().into_string().ok())
        .filter(|n| snapshot_name(n))
        .collect();
    names.sort_unstable_by(|a, b| b.cmp(a));
    names.truncate(100);
    response["names"] = json!(names);
    Ok(response)
}
pub fn sync(m: Value, p: Proxy) {
    std::thread::spawn(move || {
        let mut result = run(&m).unwrap_or_else(|_| json!({"failed":true}));
        result["op"] = json!("snapshotIO");
        result["request"] = m["request"].clone();
        send(&p, result);
    });
}

#[link(name = "kernel32")]
extern "system" {
    fn OpenProcess(access: u32, inherit: i32, id: u32) -> isize;
    fn QueryFullProcessImageNameW(h: isize, flags: u32, path: *mut u16, size: *mut u32) -> i32;
    fn CloseHandle(h: isize) -> i32;
}
pub fn foreground_name(pid: u32) -> String {
    unsafe {
        let h = OpenProcess(0x1000, 0, pid);
        if h == 0 {
            return String::new();
        }
        let mut buf = [0u16; 1024];
        let mut len = buf.len() as u32;
        let ok = QueryFullProcessImageNameW(h, 0, buf.as_mut_ptr(), &mut len);
        CloseHandle(h);
        if ok == 0 {
            return String::new();
        }
        String::from_utf16_lossy(&buf[..len as usize])
            .rsplit('\\')
            .next()
            .unwrap_or("")
            .to_lowercase()
    }
}
#[test]
fn file_scope() {
    assert!(snapshot_name(
        "Vanta-0123456789abcdef0123456789abcdef.vanta"
    ));
    assert!(!snapshot_name(
        "../Vanta-0123456789abcdef0123456789abcdef.vanta"
    ));
    assert!(!snapshot_name("library.json"))
}
#[test]
fn versions() {
    let dir = std::env::temp_dir().join(format!(
        "vanta-qa-{}",
        SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos()
    ));
    fs::create_dir(&dir).unwrap();
    let args = json!({"action":"put","folder":dir,"data":"a".repeat(120)});
    let a = run(&args).unwrap();
    let b = run(&args).unwrap();
    assert_eq!(b["names"].as_array().unwrap().len(), 2);
    let read = run(&json!({"folder":dir,"action":"get","name":a["written"]})).unwrap();
    assert_eq!(read["data"], args["data"]);
    for n in [a, b] {
        fs::remove_file(dir.join(n["written"].as_str().unwrap())).unwrap()
    }
    fs::remove_dir(dir).unwrap();
}
