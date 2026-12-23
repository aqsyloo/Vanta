//! Profile snapshot for ZIP users who do not run the installer.
use std::{fs, io, path::Path};

pub fn snapshot(profile: &Path, backups: &Path, version: &str) -> io::Result<()> {
    use std::os::windows::fs::MetadataExt;
    let ordinary = |md: &fs::Metadata| md.file_attributes() & 0x400 == 0;
    fs::create_dir_all(backups)?;
    if !ordinary(&fs::symlink_metadata(backups)?) {
        return Err(io::Error::other("Redirected backup folder"));
    }
    let dest = backups.join(format!("before-{version}"));
    if dest.is_dir() && ordinary(&fs::symlink_metadata(&dest)?) {
        return Ok(());
    }
    // A partial copy is never mistaken for a finished migration.
    let staging = backups.join(format!(
        ".{version}-{}-{}",
        std::process::id(),
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap_or_default()
            .as_nanos()
    ));
    fs::create_dir(&staging)?;
    for name in ["library.json", "recovery.json", "vault.bin", "language.txt"] {
        let from = profile.join(name);
        match fs::symlink_metadata(&from) {
            Ok(md) if md.is_file() && ordinary(&md) => {
                fs::copy(from, staging.join(name))?;
            }
            Err(e) if e.kind() == io::ErrorKind::NotFound && name != "library.json" => {}
            Err(e) => return Err(e),
            _ => return Err(io::Error::other("Unexpected profile entry")),
        }
    }
    fs::rename(staging, dest)
}

#[test]
fn keeps_first_snapshot_without_browser_cache() {
    let dir = std::env::temp_dir().join(format!(
        "vanta-snapshot-{}-{}",
        std::process::id(),
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_nanos()
    ));
    fs::create_dir(&dir).unwrap();
    let backups = dir.join("backups");
    fs::write(dir.join("library.json"), "first").unwrap();
    fs::write(dir.join("vault.bin"), "local").unwrap();
    fs::write(dir.join("Cookies"), "excluded").unwrap();
    snapshot(&dir, &backups, "test").unwrap();
    fs::write(dir.join("library.json"), "second").unwrap();
    snapshot(&dir, &backups, "test").unwrap();
    let old = backups.join("before-test");
    assert_eq!(
        fs::read_to_string(old.join("library.json")).unwrap(),
        "first"
    );
    assert_eq!(fs::read_to_string(old.join("vault.bin")).unwrap(), "local");
    assert!(!old.join("Cookies").exists());
    fs::remove_dir_all(dir).unwrap();
}
