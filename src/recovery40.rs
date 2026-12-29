//! Opt-in per-profile mirror. Only the native writer can choose the destination.
use super::{genesis, vault};
use serde_json::{json, Value};
use std::fs;
use std::io::{self, Write};
use std::os::windows::fs::{MetadataExt, OpenOptionsExt};
use std::path::{Path, PathBuf};

const LIMIT: u64 = 32 * 1024 * 1024;

pub fn folder(base: &Path, profile: &str, n: u8) -> PathBuf {
    if n == 0 { base.join(profile) } else { base.join(format!("{profile}-Profile-{n}")) }
}
pub fn reserve(dir: &Path) -> io::Result<fs::File> {
    fs::create_dir_all(dir)?;
    fs::OpenOptions::new().create(true).truncate(false).read(true).write(true)
        .share_mode(0).open(dir.join(".session.lock"))
}
fn invalid() -> io::Error { io::Error::other("Invalid recovery point") }
fn plain(path: &Path) -> io::Result<bool> {
    match fs::symlink_metadata(path) {
        Ok(m) if m.is_file() && m.file_attributes() & 0x400 == 0 => Ok(true),
        Ok(_) => Err(invalid()),
        Err(e) if e.kind()==io::ErrorKind::NotFound => Ok(false),
        Err(e) => Err(e),
    }
}
fn enabled(data: &Value) -> bool {
    data["mirror40"] == true && data["clear"] == false && data["lockStart"].is_boolean()
}
fn mirror(path: &Path) -> PathBuf { path.with_file_name("library.dpapi") }
fn seal(path: &Path, data: &Value) -> io::Result<()> {
    let mut buffer = serde_json::to_vec(&json!({"v":1,"path":path,"library":data}))?;
    let blob = vault::crypt(&buffer,true);
    buffer.fill(0);
    let blob = blob.map_err(|_|invalid())?;
    if blob.len() as u64 > LIMIT {return Err(invalid())}
    let tmp = path.with_file_name(format!("library.{}.{}.new",std::process::id(),
        std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap_or_default().as_nanos()));
    let mut file = fs::OpenOptions::new().create_new(true).write(true).open(&tmp)?;
    let result=file.write_all(&blob).and_then(|_|file.sync_all());
    drop(file);
    let result=result.and_then(|_|fs::rename(&tmp,mirror(path)));
    if result.is_err(){let _=fs::remove_file(tmp);}
    result
}
pub fn persist(path: &Path, data: &Value) -> io::Result<()> {
    let copy=mirror(path);
    let update=(|| {
        let exists=plain(&copy)?;
        if enabled(data) {
            if let Err(e)=seal(path,data){
                // An older unlocked copy must not outlive a protection change.
                if exists {fs::remove_file(&copy)?;}
                return Err(e);
            }
        } else if exists {fs::remove_file(&copy)?;}
        Ok(())
    })();
    genesis::replace_file(path,data)?;
    update
}
fn decode(path: &Path) -> io::Result<Value> {
    let copy=mirror(path);
    if !plain(&copy)? || fs::metadata(&copy)?.len()>LIMIT {return Err(invalid())}
    let mut bytes=vault::crypt(&fs::read(copy)?,false).map_err(|_|invalid())?;
    let parsed=serde_json::from_slice::<Value>(&bytes);
    bytes.fill(0);
    let mut doc=parsed?;
    if doc["v"]!=1 || doc["path"]!=json!(path) || !enabled(&doc["library"]) {return Err(invalid())}
    Ok(doc["library"].take())
}
pub fn available(path: &Path) -> bool { decode(path).is_ok() }
pub fn broken(path: &Path) -> bool {
    match plain(path) {
        Ok(false) => false,
        Ok(true) => !fs::read(path).ok().and_then(|b|serde_json::from_slice::<Value>(&b).ok()).is_some_and(|v|v.is_object()),
        Err(_) => true,
    }
}
pub fn restore(path: &Path) -> io::Result<()> {
    // Re-check at confirmation. Never roll back valid or intentionally removed settings.
    if !plain(path)? || !broken(path) {return Err(invalid())}
    let data=decode(path)?;
    genesis::replace_file(path,&data)
}

#[cfg(test)]
mod tests {
    use super::*;
    struct Sandbox(PathBuf);
    impl Sandbox {
        fn new()->Self{
            let root=std::env::temp_dir().join(format!("vanta-mirror-{}-{}",std::process::id(),
                std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos()));
            fs::create_dir(&root).unwrap();
            Self(root)
        }
    }
    impl Drop for Sandbox {fn drop(&mut self){fs::remove_dir_all(&self.0).unwrap();}}
    fn sample(n:u8)->Value{
        json!({"mirror40":true,"lockStart":true,"guard28":7,"clear":false,"stars":[format!("test-{n}")],"lang":"ru"})
    }
    #[test]
    fn four_profiles_and_their_browsing_spaces_do_not_overlap(){
        let t=Sandbox::new();
        let mut locks=vec![];
        for n in 0..4 {
            let dir=folder(&t.0,"Origin",n);
            locks.push(reserve(&dir).unwrap());
            assert!(reserve(&dir).is_err());
            persist(&dir.join("library.json"),&sample(n)).unwrap();
            genesis::replace_file(&dir.join("recovery.json"),&json!([n])).unwrap();
            for area in ["Interface","Web","Work","Games","Private","Direct34"]{
                fs::create_dir(dir.join(area)).unwrap();
                fs::write(dir.join(area).join("test"),[n]).unwrap();
            }
        }
        for n in 0..4 {
            let dir=folder(&t.0,"Origin",n);
            let name=dir.join("library.json");
            assert_eq!(super::super::load_profile(&name,&dir.join("recovery.json")),(Some(sample(n)),Some(json!([n]))));
            assert_eq!(decode(&name).unwrap(),sample(n));
            for area in ["Interface","Web","Work","Games","Private","Direct34"]{
                assert_eq!(fs::read(dir.join(area).join("test")).unwrap(),[n]);
            }
        }
        drop(locks);
        assert!(reserve(&folder(&t.0,"Origin",2)).is_ok());
    }
    #[test]
    fn damaged_library_restores_latest_settings_preserving_lock_and_bookmarks(){
        let t=Sandbox::new();
        let file=t.0.join("library.json");
        persist(&file,&sample(1)).unwrap();
        persist(&file,&sample(2)).unwrap();
        assert!(restore(&file).is_err());
        let sealed=fs::read(mirror(&file)).unwrap();
        assert!(!sealed.windows(6).any(|s|s==b"test-2"));
        for bad in ["{","null","[]",""]{
            fs::write(&file,bad).unwrap();
            assert!(broken(&file) && available(&file));
            assert_eq!(fs::read_to_string(&file).unwrap(),bad);
            restore(&file).unwrap();
            assert_eq!(super::super::load_profile(&file,&t.0.join("recovery.json")).0.unwrap(),sample(2));
        }
    }
    #[test]
    fn no_cross_profile_restore_tamper_missing_data_or_privacy_resurrection(){
        let t=Sandbox::new();
        let file=t.0.join("library.json");
        let other=t.0.join("Other");fs::create_dir(&other).unwrap();
        let target=other.join("library.json");
        persist(&file,&sample(1)).unwrap();
        fs::copy(mirror(&file),mirror(&target)).unwrap();
        fs::write(&target,"{").unwrap();assert!(restore(&target).is_err());
        fs::remove_file(&file).unwrap();assert!(restore(&file).is_err());
        fs::write(&file,"{").unwrap();fs::write(mirror(&file),b"broken").unwrap();
        assert!(restore(&file).is_err());assert_eq!(fs::read_to_string(&file).unwrap(),"{");
        for (key,value) in [("clear",true),("mirror40",false)]{
            let mut item=sample(1);persist(&file,&item).unwrap();
            item[key]=json!(value);persist(&file,&item).unwrap();
            assert!(!mirror(&file).exists());
        }
    }
}
