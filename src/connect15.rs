//! Opt-in, short-lived, in-memory LAN handoff. Only the trusted shell can
//! start a listener, approve a device or consume an incoming item.
use base64::{engine::general_purpose::STANDARD, Engine};
use rustls::{pki_types::PrivatePkcs8KeyDer, ServerConfig, ServerConnection, StreamOwned};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::{
    io::{Read, Write},
    net::{Ipv4Addr, SocketAddr, TcpListener, TcpStream},
    sync::{
        atomic::{AtomicBool, AtomicUsize, Ordering},
        Arc, Mutex,
    },
    thread,
    time::{Duration, Instant},
};

const MAX: usize = 11_500_000;
const LIFETIME: u64 = 900;
// Keep the compact ring backend used by rcgen on the Windows GNU target.
#[allow(deprecated)]
fn provider() -> Arc<rustls::crypto::CryptoProvider> {
    Arc::new(rustls::crypto::ring::default_provider())
}
fn random_key() -> Option<String> {
    let mut random = [0u8; 32];
    provider().secure_random.fill(&mut random).ok()?;
    Some(random.iter().map(|b| format!("{b:02x}")).collect())
}
fn safe_link(s: &str) -> bool {
    s.len() <= 8192
        && url::Url::parse(s).is_ok_and(|u| {
            u.scheme() == "https"
                && u.host().is_some()
                && u.username().is_empty()
                && u.password().is_none()
        })
}
fn item(v: &Value, seq: u64) -> Option<Value> {
    let data = v["data"].as_str()?;
    let size = match v["kind"].as_str()? {
        "file" if data.len() <= 11_184_812 => {
            let len = STANDARD.decode(data).ok()?.len();
            if len > 8_388_608 {
                return None;
            }
            len
        }
        "resume" if data.len() <= 16_384 => {
            let state: Value = serde_json::from_str(data).ok()?;
            if !safe_link(state["url"].as_str()?)
                || !(0.0..=1.0).contains(&state["ratio"].as_f64()?)
                || !(0.0..=604800.0).contains(&state["seconds"].as_f64()?)
            {
                return None;
            }
            data.len()
        }
        "link" if safe_link(data) => data.len(),
        "text" if !data.is_empty() && data.len() <= 262144 => data.len(),
        kind @ ("marks" | "group") if data.len() <= 524288 => {
            let list = serde_json::from_str::<Vec<String>>(data).ok()?;
            if (kind == "group" && !(1..=50).contains(&list.len()))
                || list.len() > 500
                || list.iter().any(|u| !safe_link(u))
            {
                return None;
            }
            data.len()
        }
        _ => return None,
    };
    let title: String = v["title"]
        .as_str()
        .unwrap_or("")
        .chars()
        .filter(|c| {
            !c.is_control() && !matches!(*c,'\u{202a}'..='\u{202e}'|'\u{2066}'..='\u{2069}')
        })
        .take(96)
        .collect();
    Some(json!({"title":title,"kind":v["kind"],"size":size,"seq":seq,"data":data}))
}
// Split a batch before exposing any of it. Every item still requires its own approval.
fn queue(v: &Value, seq: &mut u64) -> Option<std::collections::VecDeque<Value>> {
    let mut list = std::collections::VecDeque::new();
    if v["kind"] == "files" {
        let data = v["data"].as_str()?;
        if data.len() > 11_250_000 {
            return None;
        }
        let files: Value = serde_json::from_str(data).ok()?;
        let rows = files.as_array()?;
        if !(1..=6).contains(&rows.len()) {
            return None;
        }
        let mut total = 0;
        for row in rows {
            *seq += 1;
            let single = json!({"kind":"file","title":row["title"],"data":row["data"].as_str()?});
            let file = item(&single, *seq)?;
            total += file["size"].as_u64()?;
            if total > 8_388_608 {
                return None;
            }
            list.push_back(file);
        }
    } else {
        *seq += 1;
        list.push_back(item(v, *seq)?);
    }
    Some(list)
}
fn brief(v: &Value) -> Value {
    if v.is_null() {
        return Value::Null;
    }
    json!({"title":v["title"],"kind":v["kind"],"seq":v["seq"],"size":v["size"]})
}
struct Device {
    client: String,
    recognition: String,
    name: String,
    approved: bool,
    key: String,
    inbox: Value,
    outbox: Value,
    receiving: std::collections::VecDeque<Value>,
    sending: std::collections::VecDeque<Value>,
    number: u64,
}
struct Hub {
    key: String,
    prefix: String,
    devices: Vec<Device>,
    seq: u64,
    start: Instant,
}
impl Hub {
    fn live(&self) -> bool {
        self.start.elapsed().as_secs() < LIFETIME
    }
    fn mobile(&mut self, v: &Value) -> Value {
        let denied = json!({"state":"denied"});
        let key = v["key"].as_str().unwrap_or("");
        let client = v["client"].as_str().unwrap_or("");
        if !self.live()
            || client.len() != 36
            || !client.bytes().all(|c| c.is_ascii_hexdigit() || c == b'-')
        {
            return denied;
        }
        let Some(dev) = self
            .devices
            .iter_mut()
            .find(|d| d.client == client && d.key == key)
        else {
            if key != self.key
                || v["op"] != "poll"
                || self.devices.len() >= 6
                || self.devices.iter().any(|d| d.client == client)
            {
                return denied;
            }
            let Some(next) = random_key() else {
                return denied;
            };
            self.seq += 1;
            self.devices.push(Device {
                client: client.into(),
                // A local recognition hint, never a credential or approval shortcut.
                recognition: v["recognition"]
                    .as_str()
                    .filter(|id| {
                        id.len() == 36 && id.bytes().all(|c| c.is_ascii_hexdigit() || c == b'-')
                    })
                    .map(|id| {
                        Sha256::digest(id.as_bytes())
                            .iter()
                            .map(|b| format!("{b:02x}"))
                            .collect::<String>()
                    })
                    .unwrap_or_default(),
                name: if v["name"] == "VANTA · Apple" {
                    "Apple".into()
                } else {
                    "Android".into()
                },
                approved: false,
                key: std::mem::replace(&mut self.key, next),
                inbox: Value::Null,
                outbox: Value::Null,
                receiving: Default::default(),
                sending: Default::default(),
                number: self.seq,
            });
            return json!({"state":"pending"});
        };
        if !dev.approved {
            return json!({"state":"pending"});
        }
        let mut res = json!({"state":"paired"});
        match v["op"].as_str().unwrap_or("") {
            "send" if dev.inbox.is_null() => {
                if let Some(mut rows) = queue(v, &mut self.seq) {
                    dev.inbox = rows.pop_front().unwrap_or_default();
                    dev.receiving = rows;
                    res["state"] = json!("sent")
                } else {
                    res["state"] = json!("limit")
                }
            }
            "send" => res["state"] = json!("busy"),
            "take" | "reject" if !dev.outbox.is_null() && dev.outbox["seq"] == v["seq"] => {
                let packet = dev.outbox.take();
                dev.outbox = dev.sending.pop_front().unwrap_or_default();
                if v["op"] == "take" {
                    res["payload"] = packet
                }
            }
            "poll" | "take" | "reject" => {}
            _ => return denied,
        }
        res["offer"] = brief(&dev.outbox);
        res
    }
    fn desktop(&mut self, v: &Value) -> Value {
        let num = v["device"].as_u64().unwrap_or(0);
        let mut result = json!({"op":"pulse15","state":"ready"});
        if v["action"] == "remove" {
            self.devices.retain(|d| d.number != num)
        }
        if let Some(d) = self.devices.iter_mut().find(|d| d.number == num) {
            if v["action"] == "approve" {
                d.approved = true
            }
            if d.approved {
                match v["action"].as_str().unwrap_or("") {
                    "send" if d.outbox.is_null() => {
                        if let Some(mut rows) = queue(v, &mut self.seq) {
                            d.outbox = rows.pop_front().unwrap_or_default();
                            d.sending = rows;
                        } else {
                            result["error"] = json!("limit")
                        }
                    }
                    "cancel" if d.outbox["seq"] == v["seq"] => {
                        d.outbox = Value::Null;
                        d.sending.clear();
                    }
                    "accept" | "reject" if !d.inbox.is_null() && d.inbox["seq"] == v["seq"] => {
                        let packet = d.inbox.take();
                        d.inbox = d.receiving.pop_front().unwrap_or_default();
                        if v["action"] == "accept" {
                            result["payload"] = packet
                        }
                    }
                    _ => {}
                }
            }
        }
        result["code"] = json!(format!("{}{}", self.prefix, self.key));
        result["ttl"] = json!(LIFETIME.saturating_sub(self.start.elapsed().as_secs()));
        result["devices"]=Value::Array(self.devices.iter().map(|d|json!({"id":d.number,"name":d.name,"recognition":d.recognition,"approved":d.approved,"finger":&d.client[..6],"incoming":brief(&d.inbox),"outgoing":brief(&d.outbox)})).collect());
        result
    }
}

fn receive(stream: &mut impl Read) -> Option<Value> {
    let mut header = Vec::new();
    while !header.ends_with(b"\r\n\r\n") {
        if header.len() >= 8192 {
            return None;
        }
        let mut b = [0];
        stream.read_exact(&mut b).ok()?;
        header.push(b[0]);
    }
    let text = std::str::from_utf8(&header).ok()?;
    let mut lines = text.lines();
    if lines.next()? != "POST /pulse HTTP/1.1" {
        return None;
    }
    let mut size = None;
    let mut json_body = false;
    for line in lines.filter(|s| !s.is_empty()) {
        let (k, v) = line.split_once(':')?;
        match k.trim().to_ascii_lowercase().as_str() {
            "content-length" if size.is_none() => size = Some(v.trim().parse::<usize>().ok()?),
            "content-type" => json_body = v.trim() == "application/json",
            "transfer-encoding" | "content-length" | "origin" => return None,
            _ => {}
        }
    }
    let n = size?;
    if n > MAX || !json_body {
        return None;
    }
    let mut data = vec![0; n];
    stream.read_exact(&mut data).ok()?;
    serde_json::from_slice(&data).ok()
}
fn serve(
    socket: TcpStream,
    config: Arc<ServerConfig>,
    state: Arc<Mutex<Hub>>,
    open: Arc<AtomicBool>,
) -> Option<()> {
    socket.set_nonblocking(false).ok()?;
    let timeout = Some(Duration::from_secs(10));
    socket.set_read_timeout(timeout).ok()?;
    socket.set_write_timeout(timeout).ok()?;
    let mut tls = StreamOwned::new(ServerConnection::new(config).ok()?, socket);
    let v = receive(&mut tls)?;
    if !open.load(Ordering::Acquire) {
        return None;
    }
    let response = state.lock().ok()?.mobile(&v).to_string();
    write!(tls,"HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nCache-Control: no-store\r\nConnection: close\r\nContent-Length: {}\r\n\r\n{}",response.len(),response).ok()?;
    tls.conn.send_close_notify();
    tls.flush().ok()
}
pub struct Bridge {
    #[cfg(test)]
    cert: rustls::pki_types::CertificateDer<'static>,
    open: Arc<AtomicBool>,
    state: Arc<Mutex<Hub>>,
}
impl Drop for Bridge {
    fn drop(&mut self) {
        self.open.store(false, Ordering::Release)
    }
}
impl Bridge {
    fn start() -> Option<Self> {
        // VPNs can own the default route. Prefer an active Wi-Fi interface and
        // fall back to Ethernet, never a wildcard or a public address.
        use windows::Win32::{
            NetworkManagement::{IpHelper::*, Ndis::IfOperStatusUp},
            Networking::WinSock::{IpDadStatePreferred, AF_INET, SOCKADDR_IN},
        };
        let mut bytes = 16384u32;
        for _ in 0..3 {
            // The OS links structures and address records inside one aligned
            // allocation. Keep it alive until every address has been copied.
            let mut storage = vec![0u128; (bytes as usize).div_ceil(16)];
            let mut adapter = storage.as_mut_ptr().cast::<IP_ADAPTER_ADDRESSES_LH>();
            let result = unsafe {
                GetAdaptersAddresses(
                    AF_INET.0 as u32,
                    GAA_FLAG_SKIP_DNS_SERVER,
                    None,
                    Some(adapter),
                    &mut bytes,
                )
            };
            if result == 111 && bytes <= 4 * 1024 * 1024 {
                continue;
            }
            if result != 0 {
                return None;
            }
            let mut interfaces = Vec::new();
            while let Some(a) = unsafe { adapter.as_ref() } {
                adapter = a.Next;
                if a.OperStatus != IfOperStatusUp
                    || !matches!(a.IfType, IF_TYPE_IEEE80211 | IF_TYPE_ETHERNET_CSMACD)
                {
                    continue;
                }
                let mut addr = a.FirstUnicastAddress;
                while let Some(record) = unsafe { addr.as_ref() } {
                    addr = record.Next;
                    if record.DadState != IpDadStatePreferred
                        || record.Address.iSockaddrLength
                            < std::mem::size_of::<SOCKADDR_IN>() as i32
                    {
                        continue;
                    }
                    let Some(v4) =
                        (unsafe { record.Address.lpSockaddr.cast::<SOCKADDR_IN>().as_ref() })
                    else {
                        continue;
                    };
                    if v4.sin_family != AF_INET {
                        continue;
                    }
                    let ip = Ipv4Addr::from(unsafe { v4.sin_addr.S_un.S_addr }.to_ne_bytes());
                    if ip.is_private() {
                        interfaces.push((a.IfType != IF_TYPE_IEEE80211, a.Ipv4Metric, ip))
                    }
                }
            }
            interfaces.sort();
            return interfaces.into_iter().find_map(|(_, _, ip)| Self::bind(ip));
        }
        None
    }
    fn bind(ip: Ipv4Addr) -> Option<Self> {
        let listener = TcpListener::bind((ip, 0)).ok()?;
        let port = listener.local_addr().ok()?.port();
        listener.set_nonblocking(true).ok()?;
        let cert = rcgen::generate_simple_self_signed(vec![ip.to_string()]).ok()?;
        let pin = Sha256::digest(cert.cert.der().as_ref())
            .iter()
            .map(|b| format!("{b:02x}"))
            .collect::<String>();
        let secret = PrivatePkcs8KeyDer::from(cert.signing_key.serialize_der());
        let config = Arc::new(
            ServerConfig::builder_with_provider(provider())
                .with_safe_default_protocol_versions()
                .ok()?
                .with_no_client_auth()
                .with_single_cert(vec![cert.cert.der().clone()], secret.into())
                .ok()?,
        );
        let state = Arc::new(Mutex::new(Hub {
            key: random_key()?,
            prefix: format!("vanta://pair?ip={ip}&port={port}&pin={pin}&key="),
            devices: vec![],
            seq: 0,
            start: Instant::now(),
        }));
        let open = Arc::new(AtomicBool::new(true));
        let result = Self {
            #[cfg(test)]
            cert: cert.cert.der().clone(),
            state: state.clone(),
            open: open.clone(),
        };
        thread::spawn(move || {
            let active = Arc::new(AtomicUsize::new(0));
            let start = Instant::now();
            while open.load(Ordering::Acquire) && start.elapsed().as_secs() < LIFETIME {
                if let Ok((socket, SocketAddr::V4(from))) = listener.accept() {
                    if (from.ip().is_private() || (ip.is_loopback() && from.ip().is_loopback()))
                        && active.load(Ordering::Relaxed) < 4
                    {
                        let (config, state, active, open) =
                            (config.clone(), state.clone(), active.clone(), open.clone());
                        active.fetch_add(1, Ordering::Relaxed);
                        thread::spawn(move || {
                            serve(socket, config, state, open);
                            active.fetch_sub(1, Ordering::Relaxed);
                        });
                    }
                } else {
                    thread::sleep(Duration::from_millis(75))
                }
            }
        });
        Some(result)
    }
}
pub fn handle(current: &mut Option<Bridge>, v: &Value) -> Value {
    if v["action"] == "stop" {
        *current = None;
        return Value::Null;
    }
    if v["action"] == "start" {
        *current = Bridge::start()
    }
    if let Some(bridge) = current.as_ref() {
        if let Ok(mut hub) = bridge.state.lock() {
            if hub.live() {
                return hub.desktop(v);
            }
        }
        *current = None;
    }
    json!({"op":"pulse15","state":"offline"})
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn spectra_batches_and_positions() {
        let mut seq = 1;
        let file = json!({"title":"notes","data":"eA=="});
        let batch = |n| json!({"kind":"files","data":json!(vec![file.clone();n]).to_string()});
        let q = queue(&batch(6), &mut seq).unwrap();
        assert_eq!(q.len(), 6);
        assert_eq!(q[5]["seq"], 7);
        assert!(queue(&batch(7), &mut seq).is_none());
        assert!(queue(&batch(0), &mut seq).is_none());
        for (url, percent, ok) in [
            ("https://example.org", 0.5, true),
            ("file:///private", 0.5, false),
            ("https://example.org", 1.01, false),
        ] {
            let v = json!({"url":url,"ratio":percent,"seconds":45});
            let offer = json!({"kind":"resume","data":v.to_string()});
            assert_eq!(queue(&offer, &mut seq).is_some(), ok);
        }
    }
    #[test]
    fn tab_groups_are_bounded_and_only_accept_web_links() {
        let group = |urls: Vec<&str>| {
            item(
                &json!({"kind":"group","data":serde_json::to_string(&urls).unwrap()}),
                1,
            )
        };
        assert!(group(vec![]).is_none());
        assert!(group(vec!["https://example.org"; 50]).is_some());
        assert!(group(vec!["https://example.org"; 51]).is_none());
        for invalid in [
            "file:///etc",
            "https://user@site.test",
            "http://example.org",
        ] {
            assert!(group(vec!["https://example.org", invalid]).is_none());
        }
    }

    #[test]
    fn pulse_approval_replay_and_limits() {
        let mut hub = Hub {
            key: "secret".into(),
            prefix: "".into(),
            devices: vec![],
            seq: 0,
            start: Instant::now(),
        };
        let mut phone =
            json!({"op":"poll","client":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","key":"wrong"});
        assert_eq!(hub.mobile(&phone)["state"], "denied");
        phone["recognition"] = json!("11111111-2222-3333-4444-555555555555");
        phone["key"] = json!("secret");
        assert_eq!(hub.mobile(&phone)["state"], "pending");
        let list = hub.desktop(&json!({"action":"poll"}));
        assert_eq!(
            list["devices"][0]["recognition"].as_str().unwrap().len(),
            64
        );
        assert_eq!(list["devices"][0]["approved"], false);
        let mut intruder = phone.clone();
        intruder["client"] = json!("bbbbbbbb-aaaa-aaaa-aaaa-aaaaaaaaaaaa");
        assert_eq!(hub.mobile(&intruder)["state"], "denied");
        phone["op"] = json!("send");
        phone["kind"] = json!("text");
        phone["data"] = json!("ok");
        assert_eq!(hub.mobile(&phone)["state"], "pending");
        hub.desktop(&json!({"action":"approve","device":1}));
        assert_eq!(hub.mobile(&phone)["state"], "sent");
        assert_eq!(hub.mobile(&phone)["state"], "busy");
        let mut accept = json!({"action":"accept","seq":1,"device":1});
        assert!(hub.desktop(&accept)["payload"].is_null());
        accept["seq"] = json!(2);
        assert_eq!(hub.desktop(&accept)["payload"]["data"], "ok");
        assert!(hub.desktop(&accept)["payload"].is_null());
        hub.desktop(&json!({"action":"send","device":1,"kind":"file","data":"eA=="}));
        phone["op"] = json!("poll");
        let answer = hub.mobile(&phone);
        assert!(answer["offer"]["data"].is_null());
        phone["op"] = json!("take");
        phone["seq"] = answer["offer"]["seq"].clone();
        assert_eq!(hub.mobile(&phone)["payload"]["data"], "eA==");
        assert!(hub.mobile(&phone)["payload"].is_null());
        // Full group transfer in each direction. Metadata is visible before
        // approval, but the URLs are returned only once, on explicit acceptance.
        let urls = json!(["https://one.example/", "https://two.example/"]).to_string();
        hub.desktop(&json!({"action":"send","device":1,"kind":"group","title":"Work","data":urls}));
        phone["op"] = json!("poll");
        let offer = hub.mobile(&phone)["offer"].clone();
        assert_eq!(offer["title"], "Work");
        assert!(offer["data"].is_null());
        phone["op"] = json!("take");
        phone["seq"] = offer["seq"].clone();
        assert_eq!(hub.mobile(&phone)["payload"]["data"], urls);
        assert!(hub.mobile(&phone)["payload"].is_null());
        phone["op"] = json!("send");
        phone["kind"] = json!("group");
        phone["data"] = json!(urls);
        assert_eq!(hub.mobile(&phone)["state"], "sent");
        let pending = hub.desktop(&json!({"action":"poll"}))["devices"][0]["incoming"].clone();
        assert!(pending["data"].is_null());
        accept["seq"] = pending["seq"].clone();
        assert_eq!(hub.desktop(&accept)["payload"]["data"], urls);
        assert!(hub.desktop(&accept)["payload"].is_null());
        assert!(item(&json!({"kind":"link","data":"file:///x"}), 1).is_none());
        assert!(item(&json!({"kind":"text","data":"x".repeat(262145)}), 1).is_none());
        hub.desktop(&json!({"action":"remove","device":1}));
        assert_eq!(hub.mobile(&phone)["state"], "denied");
    }
    #[test]
    fn pulse_tls_on_loopback() {
        let bridge = Bridge::bind(Ipv4Addr::LOCALHOST).unwrap();
        let mut roots = rustls::RootCertStore::empty();
        roots.add(bridge.cert.clone()).unwrap();
        let config = rustls::ClientConfig::builder_with_provider(provider())
            .with_safe_default_protocol_versions()
            .unwrap()
            .with_root_certificates(roots)
            .with_no_client_auth();
        let code = url::Url::parse(
            bridge.state.lock().unwrap().desktop(&json!({}))["code"]
                .as_str()
                .unwrap(),
        )
        .unwrap();
        let param = |k: &str| {
            code.query_pairs()
                .find(|(name, _)| name == k)
                .unwrap()
                .1
                .into_owned()
        };
        assert_eq!(
            param("pin"),
            Sha256::digest(bridge.cert.as_ref())
                .iter()
                .map(|b| format!("{b:02x}"))
                .collect::<String>()
        );
        let port = param("port").parse::<u16>().unwrap();
        let conn = rustls::ClientConnection::new(
            Arc::new(config),
            rustls::pki_types::ServerName::try_from("127.0.0.1").unwrap(),
        )
        .unwrap();
        let socket = TcpStream::connect((Ipv4Addr::LOCALHOST, port)).unwrap();
        socket
            .set_read_timeout(Some(Duration::from_secs(5)))
            .unwrap();
        let mut tls = StreamOwned::new(conn, socket);
        let data =
            json!({"client":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","key":param("key"),"op":"poll"})
                .to_string();
        write!(tls,"POST /pulse HTTP/1.1\r\nContent-Length: {}\r\nContent-Type: application/json\r\n\r\n{}",data.len(),data).unwrap();
        tls.flush().unwrap();
        let mut response = String::new();
        tls.read_to_string(&mut response).unwrap();
        assert!(response.contains("pending"));
        drop(bridge);
        thread::sleep(Duration::from_millis(200));
        assert!(TcpStream::connect((Ipv4Addr::LOCALHOST, port)).is_err());
    }
}
