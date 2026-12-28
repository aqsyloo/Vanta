//! Optional Prism 1.4.4 hand-off. Only the trusted browser shell can request it.
//! Download jobs are explicit, not intercepts. No cookies or page data are passed.
use super::{json, send, Proxy, Url, Value};
use sha2::{Digest,Sha256};
use std::{path::Path, fs::File, io::Read, os::windows::process::CommandExt, process::Command};

pub(super) fn public_link(raw:&str)->Option<Url>{
    if raw.len()>4096 || raw.contains('\\') || raw.chars().any(|c|c.is_control()||c.is_whitespace()) {return None}
    let u=Url::parse(raw).ok()?;
    let domain=u.domain()?.trim_end_matches('.');
    if u.scheme()!="https" || !u.username().is_empty() || u.password().is_some() ||
       u.query().is_some() || u.fragment().is_some() || u.port().is_some() ||
       !domain.contains('.') || ["localhost","local","internal","lan","home"].contains(&domain.rsplit('.').next()?) ||
       u.path()=="/" {return None}
    Some(u)
}

// Mobile requests use a narrow, portable URL subset so all three platforms
// display the same destination. Never resolve a name or follow a redirect here.
pub(super) fn portable42(s:&str)->bool{
    let Some(rest)=s.strip_prefix("https://") else{return false};
    let Some((host,path))=rest.split_once('/') else{return false};
    if host.len()>253 || path.is_empty() || host.split('.').any(|label|
        label.is_empty() || label.len()>63 || label.starts_with('-') || label.ends_with('-')
        || !label.bytes().all(|c|c.is_ascii_alphanumeric() || c==b'-')) {return false}
    let suffix=host.rsplit('.').next().unwrap_or("");
    if !suffix.bytes().any(|c|c.is_ascii_alphabetic()) {return false}
    if !path.bytes().all(|x|x.is_ascii_alphanumeric() || b"/-._~".contains(&x)) ||
        path.split('/').any(|part|matches!(part,"."|"..")) {return false}
    public_link(s).is_some()
}
fn known(path:&Path, expected:&str)->bool{
    let Ok(mut f)=File::open(path) else{return false};
    if f.metadata().map_or(true,|m|m.len()>256*1024*1024){return false}
    let mut sha=Sha256::new();
    let mut bytes=[0u8;65536];
    loop {
        match f.read(&mut bytes) {
            Ok(0)=>break,
            Ok(n)=>sha.update(&bytes[..n]),
            Err(_)=>return false,
        }
    }
    sha.finalize().iter().map(|n|format!("{n:02x}")).collect::<String>()==expected
}
fn verified()->Result<Command,&'static str>{
    let home=std::env::var_os("USERPROFILE").ok_or("missing")?;
    let dir=Path::new(&home).join("Documents/VANTA-Tools/apps/Prism");
    let helper=dir.join("prism-native-host.exe");
    if !helper.is_file(){return Err("missing")}
    if !known(&helper,"3112f68992fe89caf5be88bfdfc4f1e7db59a6ca5756f2787f8724bfa722cbf7") ||
       !known(&dir.join("prism.exe"),"3d7e2c5716cd2ec8b8d4a13927aea380fd1de5d01fbffeddd27944b3d36883c5"){
        return Err("version")
    }
    let mut command=Command::new(helper);
    command.creation_flags(0x08000000).current_dir(&dir)
        .env("PRISM_DATA_DIR",dir.join("data"))
        .env("PRISM_APP_PATH",dir.join("prism.exe"));
    Ok(command)
}
fn client()->Result<Command,&'static str>{
    let command=verified()?;
    // The portable app configures its integrations on first launch. Leave
    // that choice to the user even when they request an immediate hand-off.
    if !command.get_current_dir().is_some_and(|dir|dir.join("data").is_dir()){return Err("access")}
    Ok(command)
}
fn probe(mut command:Command)->Result<u64,&'static str>{
    // Only the aggregate count crosses into the browser. The helper is queried
    // solely in response to an explicit press of the connection button.
    let output=command.args(["list","--limit","1","--json"]).output().map_err(|_|"missing")?;
    if !output.status.success(){return Err("access")}
    let response:Value=serde_json::from_slice(&output.stdout).map_err(|_|"unknown")?;
    response["total"].as_u64().ok_or("unknown")
}
fn add(raw:&str,later:bool)->Result<(),&'static str>{
    let url=public_link(raw).ok_or("link")?;
    submit(client()?,&url,later)
}
fn submit(mut command:Command,url:&Url,later:bool)->Result<(),&'static str>{
    command.args(["add",url.as_str(),"--json"]);
    if later {command.arg("--later");}
    let out=command.output().map_err(|_|"missing")?;
    if !out.status.success(){return Err("access")}
    added(&out.stdout)
}
fn added(bytes:&[u8])->Result<(),&'static str>{
    let response:Value=serde_json::from_slice(bytes).map_err(|_|"unknown")?;
    let items=response["added"].as_array().ok_or("unknown")?;
    if !items.iter().any(|d| d["id"].as_str().is_some_and(|id|!id.trim().is_empty())) {
        return Err("unknown")
    }
    Ok(())
}
pub fn dispatch(p:Proxy,msg:Value){
    use std::sync::atomic::{AtomicBool,Ordering};
    static ACTIVE:AtomicBool=AtomicBool::new(false);
    let request=msg["request"].clone();
    if ACTIVE.swap(true,Ordering::AcqRel) {
        send(&p,json!({"op":"prismResult","request":request,"status":"busy"}));
        return
    }
    std::thread::spawn(move||{
        if msg["check"]==true{
            let result=client().and_then(probe);
            ACTIVE.store(false,Ordering::Release);
            send(&p,json!({"op":"prismResult","request":request,"status":result.err().unwrap_or("connected"),"count":result.ok()}));
            return
        }
        let result=add(msg["url"].as_str().unwrap_or(""),msg["later"]==true);
        ACTIVE.store(false,Ordering::Release);
        send(&p,json!({"op":"prismResult","request":request,"status":result.err().unwrap_or("ok")}));
    });
}
#[test]
fn prism_only_direct_https(){
    assert!(public_link("https://example.org/downloads/app.zip").is_some());
    for x in ["file:///C:/test","https://example.org/?token=test","https://a:b@example.org/file",
      "https://127.0.0.1/x","https://localhost/a","https://host.local/a","https://example.org/a#token",
      "https://example.org/a --later","http://example.org/download","https://example.org:7654/a"] {
        assert!(public_link(x).is_none(),"{x}");
    }
}
#[test]
fn prism_requires_a_receipt(){
    for s in ["", "{}", r#"{"added":[]}"#,r#"{"added":[null]}"#,r#"{"added":[{"id":" "}]}"#] {
        assert_eq!(added(s.as_bytes()),Err("unknown"));
    }
    assert_eq!(added(br#"{"added":[{"id":"file-1"}]}"#),Ok(()));
}
#[test]
#[ignore="Run with the isolated local Prism test queue"]
fn prism_queue_interop(){
    let root=std::path::PathBuf::from(std::env::var_os("VANTA_TEST_PRISM_DIR").unwrap());
    assert!(root.is_absolute() && root.join("vanta-qa").is_file());
    let command=||{
        let mut c=verified().unwrap();
        let absent=root.join("no-desktop.exe");
        assert!(!absent.exists());
        c.env("PRISM_DATA_DIR",&root).env("PRISM_APP_PATH",absent);
        c
    };
    let url=public_link("https://example.invalid/vanta.zip").unwrap();
    assert_eq!(probe(command()),Ok(0));
    assert_eq!(submit(command(),&url,true),Ok(()));
    assert_eq!(probe(command()),Ok(1));
    assert_eq!(submit(command(),&url,false),Ok(()));
    assert_eq!(submit(command(),&url,true),Err("access"));
    assert_eq!(submit(command(),&url,true),Err("unknown"));
    assert_eq!(probe(command()),Ok(2));
}
