//! One ordered writer for the main profile and crash recovery. A burst of
//! changes has a fixed deadline so a continuously moving slider cannot starve it.
use super::{json, send, Proxy, Value};
use std::{
    fs, io,
    path::{Path, PathBuf},
    sync::mpsc::{self, Receiver, RecvTimeoutError, Sender},
    thread,
    time::{Duration, Instant},
};
const INTERVAL: Duration = Duration::from_millis(120);

enum Task {
    Settings(Value, bool),
    Session(Value),
    Select(u64),
    Flush(Sender<bool>),
}

pub struct Writer(Sender<Task>);

impl Writer {
    pub fn start(profile: PathBuf, recovery: PathBuf, proxy: Proxy) -> Self {
        let (tx, rx) = mpsc::channel();
        thread::spawn(move || {
            run(rx, profile, recovery, || {
                send(&proxy, json!({"op":"saveError"}))
            })
        });
        Self(tx)
    }
    pub fn save(&self, data: Value, replace: bool) -> bool {
        self.0.send(Task::Settings(data, replace)).is_ok()
    }
    pub fn recovery(&self, data: Value) -> bool {
        self.0.send(Task::Session(data)).is_ok()
    }
    pub fn select(&self, id: u64) -> bool {
        self.0.send(Task::Select(id)).is_ok()
    }
    pub fn flush(&self) -> bool {
        let (tx, rx) = mpsc::channel();
        self.0.send(Task::Flush(tx)).is_ok() && rx.recv().unwrap_or(false)
    }
}

pub fn replace_file(path: &Path, data: &Value) -> io::Result<()> {
    let temp = path.with_extension(format!("{}.tmp", std::process::id()));
    fs::write(&temp, serde_json::to_vec(data)?)?;
    fs::rename(&temp, path)
}

#[derive(Default)]
struct Pending {
    profile: Option<Value>,
    dirty: bool,
    recovery: Option<Value>,
    recovery_dirty: bool,
}

impl Pending {
    fn merge(&mut self, data: Value, replace: bool) -> bool {
        if !data.is_object() {
            return false;
        }
        if replace {
            self.profile = Some(data);
        } else if let (Some(Value::Object(current)), Value::Object(delta)) =
            (&mut self.profile, data)
        {
            current.extend(delta);
        } else {
            return false;
        }
        self.dirty = true;
        true
    }
    fn persist(&mut self, profile: &Path, session: &Path) -> bool {
        if self.dirty {
            if let Some(data) = &self.profile {
                self.dirty = super::recovery40::persist(profile, data).is_err();
            }
        }
        if self.recovery_dirty {
            if let Some(value) = &self.recovery {
                self.recovery_dirty = replace_file(session, value).is_err();
            }
        }
        !self.dirty && !self.recovery_dirty
    }
}
fn run(rx: Receiver<Task>, profile: PathBuf, recovery: PathBuf, on_error: impl Fn()) {
    let mut batch = Pending::default();
    let mut deadline: Option<Instant> = None;
    loop {
        let task = match deadline {
            Some(end) if Instant::now() >= end => Err(RecvTimeoutError::Timeout),
            Some(end) => rx.recv_timeout(end.saturating_duration_since(Instant::now())),
            None => rx.recv().map_err(|_| RecvTimeoutError::Disconnected),
        };
        match task {
            Ok(Task::Settings(value, replace)) => {
                if !batch.merge(value, replace) {
                    on_error();
                }
            }
            Ok(Task::Session(data)) => {
                batch.recovery = Some(data);
                batch.recovery_dirty = true;
            }
            Ok(Task::Select(id)) => {
                if let Some(Value::Object(session)) = &mut batch.recovery {
                    session.insert("active".into(), json!(id));
                    batch.recovery_dirty = true;
                }
            }
            other => {
                let ok = batch.persist(&profile, &recovery);
                if !ok {
                    on_error()
                }
                match other {
                    Ok(Task::Flush(ack)) => {
                        let _ = ack.send(ok);
                    }
                    Err(RecvTimeoutError::Disconnected) => break,
                    _ => {}
                }
                deadline = None;
                continue;
            }
        }
        deadline.get_or_insert_with(|| Instant::now() + INTERVAL);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn delta_requires_base_and_replaces_nested_values() {
        let mut b = Pending::default();
        assert!(!b.merge(json!({"tempo":100}), false));
        assert!(b.merge(json!({"lang":"ru","sites":{"removed":1}}), true));
        assert!(b.merge(json!({"sites":{},"tempo":120}), false));
        assert_eq!(b.profile, Some(json!({"lang":"ru","sites":{},"tempo":120})));
    }
    #[test]
    fn writer_flushes_latest_and_retries_failed_writes() {
        let dir = std::env::temp_dir().join(format!(
            "vanta-genesis-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        let settings = dir.join("library.json");
        let recovery = dir.join("recovery.json");
        let (tx, rx) = mpsc::channel();
        let writer = Writer(tx);
        let (a, b) = (settings.clone(), recovery.clone());
        let worker = thread::spawn(move || run(rx, a, b, || {}));
        assert!(writer.save(json!({"lang":"ru"}), true));
        assert!(!writer.flush());
        fs::create_dir(&dir).unwrap();
        for n in 0..50 {
            assert!(writer.save(json!({"tempo":n}), false));
            assert!(writer.recovery(json!([n])));
        }
        assert!(writer.flush());
        assert_eq!(
            serde_json::from_slice::<Value>(&fs::read(&settings).unwrap()).unwrap(),
            json!({"tempo":49,"lang":"ru"})
        );
        assert_eq!(fs::read_to_string(&recovery).unwrap(), "[49]");
        let snapshot = json!({"active":1, "tabs":[{"id":1},{"id":2}]});
        assert!(writer.recovery(snapshot.clone()));
        assert!(writer.flush());
        assert!(writer.select(2));
        assert!(writer.flush());
        let saved: Value = serde_json::from_slice(&fs::read(&recovery).unwrap()).unwrap();
        assert_eq!(saved["tabs"], snapshot["tabs"]);
        assert_eq!(saved["active"], 2);
        assert!(writer.recovery(json!([])));
        assert!(writer.select(1));
        assert!(writer.flush());
        assert_eq!(fs::read_to_string(&recovery).unwrap(), "[]");
        drop(writer);
        worker.join().unwrap();
        fs::remove_file(settings).unwrap();
        fs::remove_file(recovery).unwrap();
        fs::remove_dir(dir).unwrap();
    }
}
