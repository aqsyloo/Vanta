use super::*;
use std::{
    io::Read,
    time::{SystemTime, UNIX_EPOCH},
};
fn root() -> PathBuf {
    PathBuf::from(std::env::var_os("LOCALAPPDATA").unwrap()).join("VantaNexusLink")
}
pub fn stop() {
    let _ = fs::remove_file(root().join("vanta.json"));
}
pub fn exchange(boost: bool) -> Option<Value> {
    let dir = root();
    let at = SystemTime::now().duration_since(UNIX_EPOCH).ok()?.as_secs();
    fs::create_dir_all(&dir).ok()?;
    let tmp = dir.join("vanta.tmp");
    let data = json!({"at":at,"boost":boost});
    fs::write(&tmp, data.to_string())
        .and_then(|_| fs::rename(tmp, dir.join("vanta.json")))
        .ok()?;
    let mut s = String::new();
    fs::File::open(dir.join("nexus.json"))
        .ok()?
        .take(512)
        .read_to_string(&mut s)
        .ok()?;
    let v: Value = serde_json::from_str(&s).ok()?;
    if v["at"].as_u64()?.abs_diff(at) >= 10 {
        return None;
    }
    let mode = match v["mode"].as_str()? {
        "boost" | "eco" | "live" => v["mode"].as_str()?,
        _ => "default",
    };
    Some(
        json!({"boost":v["boost"]==true,"mode":mode,"down":v["down"].as_f64()?,"up":v["up"].as_f64()?,"count":v["count"].as_u64()?}),
    )
}
