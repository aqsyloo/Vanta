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
        "prisma" if super::workbench::portable42(data) => data.len(),
        "text" if !data.is_empty() && data.len() <= 262144 => data.len(),
        "trail" if data.len() <= 524288 => {
            let list = serde_json::from_str::<Vec<Value>>(data).ok()?;
            if !(1..=50).contains(&list.len()) {
                return None;
            }
            for (i, node) in list.iter().enumerate() {
                let parent = node["parent"].as_i64()?;
                if node.as_object()?.len() != 2
                    || !(-1..i as i64).contains(&parent)
                    || !safe_link(node["url"].as_str()?)
                {
                    return None;
                }
            }
            data.len()
        }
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
// Listings are volatile, per peer and opt-in. Never cache or advertise a URL outside the approved session.
#[derive(Default)]
struct Listing(Option<(Instant, Value)>);
impl Listing {
    fn set(&mut self, data: &Value) {
        self.0 = data
            .as_array()
            .filter(|list| {
                (1..=50).contains(&list.len())
                    && list.iter().all(|u| u.as_str().is_some_and(safe_link))
            })
            .map(|_| (Instant::now(), data.clone()));
    }
    fn read(&mut self) -> Value {
        if let Some((at, data)) = &self.0 {
            if at.elapsed().as_secs() < 12 {
                return data.clone();
            }
        }
        self.0 = None;
        json!([])
    }
}
// Incoming categories are granted per approved peer, for this hub only.
fn category(kind: &Value) -> u8 {
    match kind.as_str() {
        Some("file" | "files" | "part" | "large") => 1,
        Some("text") => 2,
        Some("marks") => 4,
        _ => 8,
    }
}
// Receipts contain no URLs. Only the local UI can reveal a pending address.
// A queue ticket is private to the Rust side and expires with this session.
#[derive(Default)]
struct Delivery42 {
    received:Value,
    sent:Value,
    ticket:Option<(String,bool)>,
}
fn receipt42(item:&Value,status:&str)->Value{
    json!({"seq":item["seq"],"kind":item["kind"],"status":status})
}
struct Device {
    delivery:Delivery42,
    blocked: u8,
    local: Listing,
    remote: Listing,
    last: Instant,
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
// A hub keeps at most one large transfer. Never queue a partially uploaded file.
// Clients use the existing pinned connection and per-device approval in both directions.
const PIECE: usize = 1024 * 1024;
const MAX_FILE: usize = 100 * PIECE;
struct Parts {
    device: u64,
    to_pc: bool,
    name: String,
    size: usize,
    bytes: Vec<u8>,
    last: Instant,
    sent: usize,
    seq: u64,
}
impl Parts {
    fn append(
        slot: &mut Option<Self>,
        v: &Value,
        device: u64,
        to_pc: bool,
        seq: &mut u64,
    ) -> Option<Value> {
        let data = v["data"].as_str()?;
        if data.len() > 1_398_160 {
            return None;
        }
        let mut fields = data.splitn(3, ':');
        let total = fields.next()?.parse::<usize>().ok()?;
        let pos = fields.next()?.parse::<usize>().ok()?;
        let bytes = STANDARD.decode(fields.next()?).ok()?;
        if !(1..=MAX_FILE).contains(&total) || pos >= total || bytes.len() != PIECE.min(total - pos)
        {
            return None;
        }
        let title: String = v["title"]
            .as_str()?
            .chars()
            .filter(|c| !c.is_control())
            .take(96)
            .collect();
        if pos == 0 {
            if slot.as_ref().is_some_and(|s| {
                s.bytes.len() == s.size
                    || ((device != s.device || to_pc != s.to_pc) && s.last.elapsed().as_secs() < 45)
            }) {
                return None;
            }
            let mut buffer = Vec::new();
            buffer.try_reserve_exact(total).ok()?;
            *seq += 1;
            *slot = Some(Self {
                device,
                to_pc,
                name: title.clone(),
                size: total,
                bytes: buffer,
                last: Instant::now(),
                sent: 0,
                seq: *seq,
            });
        }
        let s = slot.as_mut()?;
        // A lost local acknowledgement may repeat the latest non-final block.
        if pos > 0 && s.device == device && s.to_pc == to_pc && s.size == total
            && s.name == title && s.bytes.len() == pos + bytes.len()
            && s.bytes.len() < total && s.bytes[pos..] == bytes[..]
        {
            s.last = Instant::now();
            return Some(Value::Null);
        }
        if s.device != device
            || s.to_pc != to_pc
            || s.size != total
            || s.name != title
            || pos != s.bytes.len()
        {
            return None;
        }
        s.bytes.extend(bytes);
        s.last = Instant::now();
        Some(if s.bytes.len() == total {
            json!({"title":s.name,"size":total,"kind":"large","seq":s.seq})
        } else {
            Value::Null
        })
    }
    fn read(
        slot: &mut Option<Self>,
        offer: &mut Value,
        v: &Value,
        device: u64,
        to_pc: bool,
        reject: bool,
    ) -> Option<Value> {
        let s = slot.as_mut()?;
        if s.device != device
            || s.to_pc != to_pc
            || s.bytes.len() != s.size
            || v["seq"] != s.seq
            || offer["seq"] != s.seq
        {
            return None;
        }
        if reject {
            *slot = None;
            *offer = Value::Null;
            return None;
        }
        let pos = v["data"].as_str().unwrap_or("0").parse::<usize>().ok()?;
        // A newly accepted offer can restart from byte zero after an interrupted read.
        if pos != 0 && pos != s.sent && pos.checked_add(PIECE) != Some(s.sent) {
            return None;
        }
        let end = (pos + PIECE).min(s.size);
        let result = json!({"kind":"part","seq":s.seq,"title":s.name,"size":s.size,"offset":pos,"data":STANDARD.encode(&s.bytes[pos..end])});
        s.sent = end;
        if end == s.size {
            *slot = None;
            *offer = Value::Null
        }
        Some(result)
    }
}
// A recognition hint is scoped to the local profile and remote installation.
// Never expose it before approval, and never authenticate using this value.
fn installation_hint(root: &std::path::Path) -> Option<String> {
    use std::io::Write;
    let path = root.join("link-device");
    if let Ok(value)=std::fs::read_to_string(&path) {
        return (value.len()==64 && value.bytes().all(|c|c.is_ascii_hexdigit())).then_some(value);
    }
    let id=random_key()?;
    std::fs::File::create_new(path).ok()?.write_all(id.as_bytes()).ok()?;
    Some(id)
}
struct Hub {
    installation: Option<String>,
    parts: Option<Parts>,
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
                delivery:Default::default(),
                client: client.into(),
                last: Instant::now(),
                local: Listing::default(),
                remote: Listing::default(),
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
                blocked: 0,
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
        dev.last = Instant::now();
        if v["op"] == "send" && dev.blocked & category(&v["kind"]) != 0 {
            return json!({"state":"denied"});
        }
        let mut res = json!({"state":"paired"});
        if v["op"] == "poll" {
            if let Some(seed)=&self.installation {
                if !dev.recognition.is_empty() {
                    res["peer"]=json!(Sha256::digest(format!("glide-link/{seed}/{}",dev.recognition)).iter().map(|b|format!("{b:02x}")).collect::<String>());
                }
            }
            if dev.blocked & 8 == 0 { dev.remote.set(&v["tabs"]); }
            res["tabs"] = dev.local.read();
        }
        if v["op"]=="send" && dev.delivery.ticket.is_some(){
            return json!({"state":"busy","receipt42":dev.delivery.received});
        }
        match v["op"].as_str().unwrap_or("") {
            "send" if v["kind"] == "part" && dev.inbox.is_null() => {
                if let Some(offer) =
                    Parts::append(&mut self.parts, v, dev.number, true, &mut self.seq)
                {
                    dev.inbox = offer;
                    dev.delivery.received=Value::Null;
                    res["state"] = json!(if dev.inbox.is_null() {
                        "continue"
                    } else {
                        "sent"
                    });
                } else {
                    res["state"] = json!("limit")
                }
            }
            "take" | "reject" if dev.outbox["kind"] == "large" => {
                if let Some(chunk) = Parts::read(
                    &mut self.parts,
                    &mut dev.outbox,
                    v,
                    dev.number,
                    false,
                    v["op"] == "reject",
                ) {
                    res["payload"] = chunk;
                }
            }
            "send" if dev.inbox.is_null() => {
                if let Some(mut rows) = queue(v, &mut self.seq) {
                    dev.inbox = rows.pop_front().unwrap_or_default();
                    dev.receiving = rows;
                    dev.delivery.received=if dev.receiving.is_empty(){receipt42(&dev.inbox,"pending")}else{Value::Null};
                    res["state"] = json!("sent")
                } else {
                    res["state"] = json!("limit")
                }
            }
            "send" => res["state"] = json!("busy"),
            "withdraw42" => {
                // Both queue42 and withdraw42 mutate the same device under the hub lock.
                // A late or repeated withdrawal returns the latest receipt unchanged.
                if dev.inbox["kind"]=="prisma" && v["seq"].as_u64().is_some() &&
                    dev.inbox["seq"]==v["seq"] && dev.delivery.received["seq"]==v["seq"] &&
                    matches!(dev.delivery.received["status"].as_str(),Some("pending"|"review")) {
                    dev.delivery.received=receipt42(&dev.inbox,"cancelled");
                    dev.inbox=Value::Null;
                }
            }
            "take" | "reject" if !dev.outbox.is_null() && dev.outbox["seq"] == v["seq"] => {
                let packet = dev.outbox.take();
                dev.outbox = dev.sending.pop_front().unwrap_or_default();
                dev.delivery.sent=receipt42(&packet,if v["op"]=="take"{"received"}else{"declined"});
                if v["op"] == "take" {
                    res["payload"] = packet
                }
            }
            "poll" | "take" | "reject" => {}
            _ => return denied,
        }
        res["prisma42"]=json!(dev.blocked & 8 == 0);
        res["withdraw42"]=json!(true);
        res["receipt42"]=dev.delivery.received.clone();
        res["offer"] = brief(&dev.outbox);
        res
    }
    fn finish42(&mut self,v:&Value){
        let Some(id)=v["request"].as_str() else{return};
        for d in &mut self.devices{
            let Some((ticket,external))=&d.delivery.ticket else{continue};
            if id!=ticket || (*external && v["op"]!="prismResult") ||
                (!*external && (v["op"]!="directState" || v["action"]!="add")){continue}
            let status=if *external {
                match v["status"].as_str(){Some("ok")=>"prism",Some("unknown")=>"unknown",_=>"failed"}
            }else{
                match v["error"].as_str(){Some("")=>"vanta",Some("duplicate")=>"duplicate",_=>"failed"}
            };
            d.delivery.received["status"]=json!(status);
            d.delivery.ticket=None;
            break
        }
    }
    fn desktop(&mut self, v: &Value) -> Value {
        let num = v["device"].as_u64().unwrap_or(0);
        let mut result = json!({"op":"pulse15","state":"ready"});
        if v["action"] == "remove" {
            if self.parts.as_ref().is_some_and(|p| p.device == num) {
                self.parts = None
            }
            self.devices.retain(|d| d.number != num)
        }
        if let Some(d) = self.devices.iter_mut().find(|d| d.number == num) {
            if v["action"] == "approve" {
                d.approved = true
            }
            if d.approved {
                match v["action"].as_str().unwrap_or("") {
                    "discard" if d.outbox.is_null() => {
                        if self.parts.as_ref().is_some_and(|p| p.device == num && !p.to_pc) {
                            self.parts = None;
                        }
                    }
                    "policy" => {
                        if let Some(mask) = v["blocked"].as_u64().filter(|n| *n <= 15) {
                            d.blocked = mask as u8;
                            if d.blocked & 8 != 0 { d.remote = Listing(None); }
                            // Batches are homogeneous. Discard pending offers on revocation.
                            if !d.inbox.is_null() && d.blocked & category(&d.inbox["kind"]) != 0 {
                                d.delivery.received=receipt42(&d.inbox,"declined");
                                d.inbox = Value::Null;
                                d.receiving.clear();
                            }
                            if d.blocked & 1 != 0 && self.parts.as_ref()
                                .is_some_and(|p| p.device == num && p.to_pc)
                            {
                                self.parts = None;
                            }
                        }
                    }
                    "list" => d.local.set(&v["tabs"]),
                    "send" if v["kind"] == "part" => {
                        if let Some(offer) = d
                            .outbox
                            .is_null()
                            .then(|| Parts::append(&mut self.parts, v, num, false, &mut self.seq))
                            .flatten()
                        {
                            d.outbox = offer;
                            d.delivery.sent=Value::Null;
                            result["uploaded"] = v["token"].clone();
                        } else {
                            result["error"] = json!("limit")
                        }
                    }
                    "accept" | "reject" if d.inbox["kind"] == "large" => {
                        if let Some(chunk) = Parts::read(
                            &mut self.parts,
                            &mut d.inbox,
                            v,
                            num,
                            true,
                            v["action"] == "reject",
                        ) {
                            result["payload"] = chunk;
                            result["device"] = json!(num);
                        }
                    }
                    "review42" if d.inbox["kind"]=="prisma" && d.inbox["seq"]==v["seq"] && d.blocked&8==0 => {
                        d.delivery.received=receipt42(&d.inbox,"review");
                    }
                    "queue42" if d.inbox["kind"]=="prisma" && d.inbox["seq"]==v["seq"] &&
                        d.delivery.received["status"]=="review" && d.blocked&8==0 &&
                        matches!(v["target"].as_str(),Some("prism"|"vanta")) => {
                        if let Some(ticket)=random_key(){
                            let packet=d.inbox.take();
                            d.delivery.received=receipt42(&packet,"sending");
                            let external=v["target"]=="prism";
                            d.delivery.ticket=Some((ticket.clone(),external));
                            result["handoff42"]=json!({"target":v["target"],"request":ticket,
                                "url":packet["data"],"action":"add","later":true,"lanes":4});
                        }else{result["error"]=json!("limit");}
                    }
                    "send" if d.outbox.is_null() && v["kind"]!="prisma" => {
                        if let Some(mut rows) = queue(v, &mut self.seq) {
                            d.outbox = rows.pop_front().unwrap_or_default();
                            d.sending = rows;
                            d.delivery.sent=if d.sending.is_empty(){receipt42(&d.outbox,"pending")}else{Value::Null};
                        } else {
                            result["error"] = json!("limit")
                        }
                    }
                    "cancel" if d.outbox["seq"] == v["seq"] => {
                        if d.outbox["kind"] == "large" {
                            self.parts = None;
                        }
                        d.delivery.sent=receipt42(&d.outbox,"cancelled");
                        d.outbox = Value::Null;
                        d.sending.clear();
                    }
                    "accept" | "reject" if !d.inbox.is_null() && d.inbox["seq"] == v["seq"] &&
                        (d.inbox["kind"]!="prisma" || v["action"]=="reject") => {
                        d.delivery.received=receipt42(&d.inbox,if v["action"]=="accept"{"received"}else{"declined"});
                        let packet = d.inbox.take();
                        d.inbox = d.receiving.pop_front().unwrap_or_default();
                        if v["action"] == "accept" {
                            result["queued26"]=json!(v["queued26"]==true && packet["kind"]=="link");
                            result["payload"] = packet
                        }
                    }
                    _ => {}
                }
            }
        }
        result["code"] = json!(format!("{}{}", self.prefix, self.key));
        result["ttl"] = json!(LIFETIME.saturating_sub(self.start.elapsed().as_secs()));
        result["devices"]=Value::Array(self.devices.iter_mut().map(|d|json!({"tabs":d.remote.read(),"blocked":d.blocked,"online":d.last.elapsed().as_secs()<12,"id":d.number,"name":d.name,"recognition":d.recognition,"approved":d.approved,"finger":&d.client[..6],"incoming":brief(&d.inbox),"outgoing":brief(&d.outbox),
            "receipt42":d.delivery.received,"sent42":d.delivery.sent,
            "review42":if d.inbox["kind"]=="prisma" && d.delivery.received["status"]=="review"{d.inbox["data"].clone()}else{Value::Null}})).collect());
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
            installation: None,
            key: random_key()?,
            prefix: format!("vanta://pair?ip={ip}&port={port}&pin={pin}&key="),
            parts: None,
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
pub fn finish42(current:&Option<Bridge>,v:&Value){
    if !v["request"].is_string(){return}
    if let Some(bridge)=current {
        if let Ok(mut hub)=bridge.state.lock(){if hub.live(){hub.finish42(v)}}
    }
}
pub fn handle(current: &mut Option<Bridge>, v: &Value, root:&std::path::Path) -> Value {
    if v["action"] == "stop" {
        *current = None;
        return Value::Null;
    }
    if v["action"] == "start" {
        *current = Bridge::start();
        if let Some(bridge)=current.as_ref() {
            if let Ok(mut hub)=bridge.state.lock(){ hub.installation=installation_hint(root); }
        }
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
    fn withdrawal_is_bound_to_sender_sequence_and_review_window(){
        let mut h=Hub{installation:None,parts:None,key:"test".into(),prefix:String::new(),
            devices:vec![],seq:0,start:Instant::now()};
        let mut a=json!({"op":"poll","client":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","key":"test"});
        let mut b=json!({"op":"poll","client":"bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb","key":"test"});
        assert_eq!(h.mobile(&a)["state"],"pending");
        b["key"]=json!(h.key);
        assert_eq!(h.mobile(&b)["state"],"pending");
        for id in [1,2]{h.desktop(&json!({"action":"approve","device":id}));}
        assert_eq!(h.mobile(&a)["withdraw42"],true);
        let mut old=0;
        for phase in ["pending","review","sending"]{
            a["op"]=json!("send");a["kind"]=json!("prisma");a["data"]=json!("https://example.org/a.zip");
            let seq=h.mobile(&a)["receipt42"]["seq"].as_u64().unwrap();
            let desktop=|action:&str|json!({"action":action,"device":1,"seq":seq,"target":"vanta"});
            b["seq"]=json!(seq);b["op"]=json!("withdraw42");assert!(h.mobile(&b)["receipt42"].is_null());
            a["op"]=json!("withdraw42");a["seq"]=json!(old);
            assert_eq!(h.mobile(&a)["receipt42"]["status"],"pending");
            a["seq"]=json!(seq);old=seq;
            if phase!="pending"{h.desktop(&desktop("review42"));}
            if phase=="sending"{assert!(h.desktop(&desktop("queue42"))["handoff42"].is_object());}
            for _ in 0..2 {
                assert_eq!(h.mobile(&a)["receipt42"]["status"],if phase=="sending"{"sending"}else{"cancelled"});
            }
            assert!(h.desktop(&desktop("review42"))["devices"][0]["review42"].is_null());
            assert!(h.desktop(&desktop("queue42"))["handoff42"].is_null());
        }
    }
    #[test]
    fn prisma42_requires_review_and_one_matching_result(){
        let mut h=Hub{installation:None,parts:None,key:"test".into(),prefix:String::new(),
            devices:vec![],seq:0,start:Instant::now()};
        let mut p=json!({"op":"poll","client":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","key":"test"});
        assert_eq!(h.mobile(&p)["state"],"pending");
        let desktop=|action:&str,seq:u64|json!({"action":action,"device":1,"seq":seq,"target":"vanta","url":"https://other.invalid/b"});
        h.desktop(&desktop("approve",0));
        assert_eq!(h.mobile(&p)["prisma42"],true);
        p["op"]=json!("send");p["kind"]=json!("prisma");
        let url="https://example.invalid/app.zip";
        p["data"]=json!(url);
        assert_eq!(h.mobile(&p)["receipt42"]["status"],"pending");
        let d=h.desktop(&desktop("poll",2));
        assert!(d["devices"][0]["review42"].is_null() && !d.to_string().contains(url));
        assert!(h.desktop(&desktop("queue42",2))["handoff42"].is_null());
        assert!(h.desktop(&desktop("accept",2))["payload"].is_null());
        assert!(h.desktop(&desktop("review42",3))["devices"][0]["review42"].is_null());
        assert_eq!(h.desktop(&desktop("review42",2))["devices"][0]["review42"],url);
        let task=h.desktop(&desktop("queue42",2))["handoff42"].clone();
        assert_eq!(task["url"],url);assert_eq!(task["later"],true);
        assert!(h.desktop(&desktop("queue42",2))["handoff42"].is_null());
        assert_eq!(h.mobile(&p)["state"],"busy");
        p["op"]=json!("poll");
        h.finish42(&json!({"op":"directState","action":"add","request":"old","error":""}));
        assert_eq!(h.mobile(&p)["receipt42"]["status"],"sending");
        let result=|err:&str|json!({"op":"directState","action":"add","request":task["request"],"error":err});
        h.finish42(&result(""));h.finish42(&result("disk"));
        let answer=h.mobile(&p);
        assert_eq!(answer["receipt42"]["status"],"vanta");
        assert!(!answer.to_string().contains(url));
        p["op"]=json!("send");assert_eq!(h.mobile(&p)["state"],"sent");
        h.desktop(&desktop("review42",3));
        h.desktop(&json!({"action":"policy","device":1,"blocked":8}));
        assert_eq!(h.mobile(&p)["state"],"denied");
        p["op"]=json!("poll");
        assert_eq!(h.mobile(&p)["receipt42"]["status"],"declined");
        assert!(h.desktop(&desktop("queue42",3))["handoff42"].is_null());
    }
    #[test]
    fn link42_keeps_receipts_per_device_and_checks_the_destination(){
        let mut h=Hub{installation:None,parts:None,key:"test".into(),prefix:String::new(),
            devices:vec![],seq:0,start:Instant::now()};
        let mut apple=json!({"name":"VANTA · Apple","op":"poll","client":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","key":"test"});
        assert_eq!(h.mobile(&apple)["state"],"pending");
        let android=json!({"op":"poll","client":"bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb","key":h.key});
        assert_eq!(h.mobile(&android)["state"],"pending");
        for i in [1,2]{h.desktop(&json!({"action":"approve","device":i}));}
        let mut offer=apple.clone();
        offer["op"]=json!("send");offer["kind"]=json!("prisma");offer["data"]=json!("https://example.org/font.woff2");
        assert_eq!(h.mobile(&offer)["state"],"sent");
        let review=h.desktop(&json!({"action":"review42","device":1,"seq":3}));
        assert_eq!(review["devices"][0]["name"],"Apple");
        assert_eq!(h.mobile(&apple)["receipt42"]["status"],"review");
        assert!(h.mobile(&android)["receipt42"].is_null());
        let job=h.desktop(&json!({"action":"queue42","device":1,"seq":3,"target":"prism"}))["handoff42"].clone();
        assert_eq!(job["later"],true);
        h.finish42(&json!({"op":"directState","action":"add","request":job["request"],"error":""}));
        assert_eq!(h.mobile(&apple)["receipt42"]["status"],"sending");
        h.finish42(&json!({"op":"prismResult","request":job["request"],"status":"ok"}));
        assert_eq!(h.mobile(&apple)["receipt42"]["status"],"prism");
        assert!(h.mobile(&android)["receipt42"].is_null());
        h.desktop(&json!({"action":"send","device":1,"kind":"text","data":"test"}));
        let current=h.mobile(&apple)["offer"]["seq"].clone();
        apple["op"]=json!("reject");apple["seq"]=current;
        assert!(h.mobile(&apple)["payload"].is_null());
        let info=h.desktop(&json!({"action":"poll"}));
        assert_eq!(info["devices"][0]["sent42"]["status"],"declined");
        assert!(info["devices"][1]["sent42"].is_null());
    }
    #[test]
    fn portable42_matches_the_mobile_link_subset(){
        for raw in ["https://example.com/a","https://cdn.example.org/path/App-1.0.zip"]{
            assert!(super::super::workbench::portable42(raw))
        }
        for raw in ["https://site.local/f","http://example.org/a","https://127.0.0.1/p","https://example.org/../a",
            "https://foo.org/a?auth","https://foo.org/a#token","https://a@b.org/a","https://foo.org/a%20b","https://a.org:443/b","https://foo.org/"]{
            assert!(!super::super::workbench::portable42(raw),"{raw}")
        }
    }
    #[test]
    fn aurora_large_file_boundaries() {
        let mut slot = None;
        let mut seq = 9;
        let size = PIECE + 3;
        let head =
            json!({"title":"sample","data":format!("{size}:0:{}",STANDARD.encode(vec![8;PIECE]))});
        let tail = json!({"title":"sample","data":format!("{size}:{PIECE}:AQID")});
        assert!(Parts::append(&mut slot, &tail, 1, true, &mut seq).is_none());
        assert!(Parts::append(&mut slot, &head, 1, true, &mut seq)
            .unwrap()
            .is_null());
        assert!(Parts::append(&mut slot, &tail, 2, true, &mut seq).is_none());
        assert!(Parts::append(&mut slot, &tail, 1, false, &mut seq).is_none());
        let mut offer = Parts::append(&mut slot, &tail, 1, true, &mut seq).unwrap();
        assert_eq!(offer["size"], size);
        let a = json!({"seq":10});
        let b = json!({"seq":10,"data":PIECE.to_string()});
        assert!(Parts::read(&mut slot, &mut offer, &b, 1, true, false).is_none());
        assert!(Parts::read(&mut slot, &mut offer, &a, 2, true, false).is_none());
        assert!(Parts::read(&mut slot, &mut offer, &a, 1, true, false).is_some());
        assert_eq!(
            Parts::read(&mut slot, &mut offer, &b, 1, true, false).unwrap()["data"],
            "AQID"
        );
        assert!(slot.is_none() && offer.is_null());
        assert!(Parts::append(
            &mut slot,
            &json!({"title":"a","data":"104857601:104857600:AA=="}),
            1,
            true,
            &mut seq
        )
        .is_none());
    }
    #[test]
    fn aurora_maximum_file_round_trip() {
        let mut slot = None;
        let mut seq = 0;
        let mut offer = Value::Null;
        for pos in (0..MAX_FILE).step_by(PIECE) {
            let bytes = vec![(pos / PIECE) as u8; PIECE];
            let message = json!({"title":"limit.bin","data":format!("{MAX_FILE}:{pos}:{}", STANDARD.encode(bytes))});
            offer = Parts::append(&mut slot, &message, 1, false, &mut seq).unwrap();
            assert_eq!(offer.is_null(), pos + PIECE < MAX_FILE);
            if pos == PIECE {
                assert!(Parts::append(&mut slot, &message, 2, false, &mut seq).is_none());
                assert_eq!(Parts::append(&mut slot, &message, 1, false, &mut seq), Some(Value::Null));
            }
        }
        assert_eq!(offer["size"], 104857600);
        for pos in (0..MAX_FILE).step_by(PIECE) {
            let take = json!({"seq":seq,"data":pos.to_string()});
            let result = Parts::read(&mut slot, &mut offer, &take, 1, false, false).unwrap();
            assert_eq!(result["offset"], pos);
            if pos == PIECE {
                assert_eq!(Parts::read(&mut slot, &mut offer, &take, 1, false, false), Some(result.clone()));
            }
            let block = STANDARD.decode(result["data"].as_str().unwrap()).unwrap();
            assert_eq!(block.len(), PIECE);
            assert!(block.iter().all(|n| *n == (pos / PIECE) as u8));
        }
        assert!(offer.is_null() && slot.is_none());
    }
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
    fn relay_trails_and_expiring_lists() {
        let url = "https://example.org/a";
        let trail = |list: Value| item(&json!({"kind":"trail","data":list.to_string()}), 5);
        let root = json!({"url":url,"parent":-1});
        assert!(trail(json!([root,{"url":url,"parent":0}])).is_some());
        for rows in [
            json!([]),
            json!([{"url":url,"parent":0}]),
            json!([root,{"url":url,"parent":1}]),
            json!([{"url":"file:///x","parent":-1}]),
            json!(vec![root.clone(); 51]),
        ] {
            assert!(trail(rows).is_none());
        }
        let mut list = Listing::default();
        list.set(&json!([url]));
        assert_eq!(list.read(), json!([url]));
        list.0.as_mut().unwrap().0 -= std::time::Duration::from_secs(14);
        assert_eq!(list.read(), json!([]));
        list.set(&json!([url, "https://secret@x.test/"]));
        assert_eq!(list.read(), json!([]));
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
            installation: None,
            key: "secret".into(),
            prefix: "".into(),
            parts: None,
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
        hub.desktop(&json!({"action":"policy","device":1,"blocked":2}));
        assert_eq!(hub.mobile(&phone)["state"], "denied");
        hub.desktop(&json!({"action":"policy","device":1,"blocked":0}));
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
        let clip="VANTA:C1:  VANTA · Палитра 🌌\n#A8F4DE\n";
        hub.desktop(&json!({"action":"send","device":1,"kind":"text","title":"VANTA Clipboard","data":clip}));
        phone["op"]=json!("poll");
        let preview=hub.mobile(&phone)["offer"].clone();
        assert_eq!(preview["title"],"VANTA Clipboard");
        assert!(preview["data"].is_null());
        phone["op"]=json!("take");
        phone["seq"]=preview["seq"].clone();
        assert_eq!(hub.mobile(&phone)["payload"]["data"],clip);
        assert!(hub.mobile(&phone)["payload"].is_null());
        phone["op"]=json!("send");
        phone["kind"]=json!("text");
        phone["title"]=json!("VANTA Clipboard");
        phone["data"]=json!(clip);
        assert_eq!(hub.mobile(&phone)["state"],"sent");
        let notice=hub.desktop(&json!({"action":"poll"}))["devices"][0]["incoming"].clone();
        assert!(notice["data"].is_null());
        accept["seq"]=notice["seq"].clone();
        assert_eq!(hub.desktop(&accept)["payload"]["data"],clip);
        assert!(hub.desktop(&accept)["payload"].is_null());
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
    fn aurora_parts_both_ways() {
        let mut hub = Hub {
            installation: None,
            key: "session".into(),
            prefix: "".into(),
            parts: None,
            devices: vec![],
            seq: 0,
            start: Instant::now(),
        };
        let mobile =
            json!({"op":"poll","client":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","key":"session"});
        assert_eq!(hub.mobile(&mobile)["state"], "pending");
        hub.desktop(&json!({"action":"approve","device":1}));
        for to_pc in [true, false] {
            let mut up = if to_pc {
                mobile.clone()
            } else {
                json!({"device":1})
            };
            up["action"] = json!("send");
            up["op"] = json!("send");
            up["kind"] = json!("part");
            up["title"] = json!("test.dat");
            let mut seq = Value::Null;
            for (pos, bytes) in [(0, vec![4u8; PIECE]), (PIECE, vec![5])] {
                up["data"] = json!(format!("{}:{}:{}", PIECE + 1, pos, STANDARD.encode(bytes)));
                let offer = if to_pc {
                    hub.mobile(&up);
                    hub.desktop(&json!({"action":"poll"}))["devices"][0]["incoming"].clone()
                } else {
                    hub.desktop(&up);
                    hub.mobile(&mobile)["offer"].clone()
                };
                assert!(offer["data"].is_null());
                if pos == 0 {
                    assert!(offer.is_null())
                } else {
                    assert_eq!(offer["kind"], "large");
                    seq = offer["seq"].clone()
                }
            }
            let mut down = if to_pc {
                json!({"device":1,"action":"accept"})
            } else {
                mobile.clone()
            };
            down["op"] = json!("take");
            down["seq"] = seq;
            for pos in [0, PIECE] {
                down["data"] = json!(pos.to_string());
                let answer = if to_pc {
                    hub.desktop(&down)
                } else {
                    hub.mobile(&down)
                };
                let part = &answer["payload"];
                assert_eq!(part["offset"], pos);
                assert_eq!(
                    STANDARD.decode(part["data"].as_str().unwrap()).unwrap(),
                    if pos == 0 { vec![4; PIECE] } else { vec![5] }
                );
            }
            assert!(hub.parts.is_none())
        }
    }

    #[test]
    #[ignore="Run with the Android loopback client"]
    fn link_android_interop() {
        // Only the local integration runner supplies a private pipe. The test binary
        // binds to loopback and accepts the synthetic Android client for this run.
        assert_eq!(std::env::var("VANTA_TEST_ANDROID_PIPE").as_deref(),Ok("1"));
        let bridge=Bridge::bind(Ipv4Addr::LOCALHOST).unwrap();
        let desktop=|v:Value|bridge.state.lock().unwrap().desktop(&v);
        let write=|s:&str|{println!("VANTA_TEST {s}");std::io::stdout().flush().unwrap();};
        let expect=|s:&str|{
            let mut line=String::new();
            std::io::stdin().read_line(&mut line).unwrap();
            assert_eq!(line.trim(),s);
        };
        write(desktop(json!({}))["code"].as_str().unwrap());
        expect("pending");
        let d=desktop(json!({"action":"poll"}))["devices"][0].clone();
        assert_eq!(d["approved"],false);
        desktop(json!({"action":"approve","device":1}));
        let project=json!({"format":"vanta.workspace","version":1,"panes":[1],"x":0.5,"y":0.5,"wall":93,
            "pages":[{"url":"https://example.org/design","id":1,"folder":"Дизайн","pin":true}]});
        let raw=format!("VANTA:W1:{project}");
        for (i,text) in [raw.as_str(),"VANTA:C1:Палитра 🌌\n#A8F4DE"].into_iter().enumerate(){
            desktop(json!({"action":"send","device":1,"kind":"text","title":"VANTA","data":text}));
            write("offer");
            expect("returned");
            let info=desktop(json!({"action":"poll"}))["devices"][0]["incoming"].clone();
            assert!(info["data"].is_null());
            let accept=json!({"action":"accept","seq":info["seq"],"device":1});
            let received=desktop(accept.clone())["payload"]["data"].clone();
            if i==0{
                let json=received.as_str().unwrap().strip_prefix("VANTA:W1:").unwrap();
                assert_eq!(serde_json::from_str::<Value>(json).unwrap(),project);
            }else{assert_eq!(received,text);}
            assert!(desktop(accept)["payload"].is_null());
        }
        let root=std::path::PathBuf::from(std::env::var_os("VANTA_TEST_QUEUE_ROOT").unwrap()).join(random_key().unwrap());
        std::fs::create_dir(&root).unwrap();
        let (tx,rx)=std::sync::mpsc::channel();
        let manager=super::super::transfer34::Manager::start_with(root.clone(),move|v|tx.send(v).unwrap());
        for attempt in 0..2{
            write("prisma");
            expect("pending42");
            let info=desktop(json!({"action":"poll"}))["devices"][0]["incoming"].clone();
            assert!(info["data"].is_null());
            assert_eq!(info["kind"],"prisma");
            let review=desktop(json!({"action":"review42","device":1,"seq":info["seq"]}));
            assert_eq!(review["devices"][0]["review42"],"https://example.org/design/Origin.zip");
            write("review");
            expect("route");
            let route=json!({"action":"queue42","device":1,"target":"vanta","seq":info["seq"]});
            let job=desktop(route.clone())["handoff42"].clone();
            assert_eq!(job["later"],true);
            assert!(desktop(route)["handoff42"].is_null());
            manager.command(job);
            let result=rx.recv_timeout(std::time::Duration::from_secs(5)).unwrap();
            assert_eq!(result["error"],if attempt==0{""}else{"duplicate"});
            assert_eq!(result["items"].as_array().unwrap().len(),1);
            assert_eq!(result["items"][0]["state"],"paused");
            assert_eq!(result["items"][0]["done"],0);
            bridge.state.lock().unwrap().finish42(&result);
            write("queued");
            expect("seen");
        }
        write("withdraw");
        expect("pending-cancel");
        let seq=desktop(json!({"action":"poll"}))["devices"][0]["incoming"]["seq"].clone();
        assert_eq!(desktop(json!({"action":"review42","device":1,"seq":seq}))["devices"][0]["review42"],"https://example.org/revoke.zip");
        write("review-cancel");
        expect("cancelled");
        let after=desktop(json!({"action":"queue42","device":1,"target":"vanta","seq":seq}));
        assert!(after["handoff42"].is_null());
        assert_eq!(after["devices"][0]["receipt42"]["status"],"cancelled");
        desktop(json!({"action":"remove","device":1}));
        write("removed");
        expect("denied");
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
        let config = Arc::new(config);
        let post = |msg: Value| {
            let conn = rustls::ClientConnection::new(
                config.clone(),
                rustls::pki_types::ServerName::try_from("127.0.0.1").unwrap(),
            )
            .unwrap();
            let socket = TcpStream::connect((Ipv4Addr::LOCALHOST, port)).unwrap();
            socket
                .set_read_timeout(Some(Duration::from_secs(5)))
                .unwrap();
            let mut tls = StreamOwned::new(conn, socket);
            let data = msg.to_string();
            write!(tls,"POST /pulse HTTP/1.1\r\nContent-Length: {}\r\nContent-Type: application/json\r\n\r\n{}",data.len(),data).unwrap();
            tls.flush().unwrap();
            let mut response = String::new();
            tls.read_to_string(&mut response).unwrap();
            serde_json::from_str::<Value>(response.split_once("\r\n\r\n").unwrap().1).unwrap()
        };
        bridge.state.lock().unwrap().installation=Some("test-profile".into());
        let mut phone = json!({"recognition":"11111111-2222-3333-4444-555555555555","client":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","key":param("key"),"op":"poll","tabs":["https://phone.example/path"]});
        let desktop = |v: Value| bridge.state.lock().unwrap().desktop(&v);
        let pending=post(phone.clone());
        assert_eq!(pending["state"],"pending");
        assert!(pending.get("peer").is_none());
        assert_eq!(
            desktop(json!({"action":"poll"}))["devices"][0]["tabs"],
            json!([])
        );
        desktop(json!({"action":"approve","device":1}));
        desktop(json!({"action":"list","device":1,"tabs":["https://desktop.example/"]}));
        assert_eq!(post(phone.clone())["peer"].as_str().unwrap().len(),64);
        assert_eq!(post(phone.clone())["tabs"][0], "https://desktop.example/");
        assert_eq!(
            desktop(json!({"action":"poll"}))["devices"][0]["tabs"],
            phone["tabs"]
        );
        let tree=json!([{"url":"https://desktop.example/a","parent":-1},{"url":"https://desktop.example/b","parent":0}]).to_string();
        desktop(json!({"action":"send","device":1,"kind":"trail","data":tree}));
        phone["tabs"] = json!([]);
        let offer = post(phone.clone())["offer"].clone();
        assert_eq!(offer["kind"], "trail");
        assert!(offer["data"].is_null());
        phone["op"] = json!("take");
        phone["seq"] = offer["seq"].clone();
        assert_eq!(post(phone.clone())["payload"]["data"], tree);
        assert!(post(phone.clone())["payload"].is_null());
        phone["op"] = json!("send");
        phone["kind"] = json!("trail");
        phone["data"] = json!(tree);
        assert_eq!(post(phone.clone())["state"], "sent");
        let d = desktop(json!({"action":"poll"}))["devices"][0].clone();
        assert_eq!(d["tabs"], json!([]));
        assert_eq!(
            desktop(json!({"action":"accept","device":1,"seq":d["incoming"]["seq"]}))["payload"]
                ["data"],
            tree
        );
        // Link 5 workspaces are ordinary text to earlier peers. Only the receiver
        // interprets the envelope after the existing approval handshake.
        let workspace = format!("VANTA:W1:{}",json!({
            "format":"vanta.workspace","version":1,"panes":[1],"x":0.5,"y":0.5,"wall":93,
            "pages":[{"url":"https://example.org/design","id":1,"folder":"Дизайн","pin":true}]
        }));
        desktop(json!({"action":"send","device":1,"kind":"text","title":"VANTA Link 5","data":workspace}));
        phone["op"]=json!("poll");
        let project_offer=post(phone.clone())["offer"].clone();
        assert_eq!(project_offer["kind"],"text");
        assert!(project_offer["data"].is_null());
        phone["op"]=json!("take");
        phone["seq"]=project_offer["seq"].clone();
        assert_eq!(post(phone.clone())["payload"]["data"],workspace);
        assert!(post(phone.clone())["payload"].is_null());
        phone["op"]=json!("send");
        phone["kind"]=json!("text");
        phone["data"]=json!(workspace);
        assert_eq!(post(phone.clone())["state"],"sent");
        let review=desktop(json!({"action":"poll"}))["devices"][0]["incoming"].clone();
        assert!(review["data"].is_null());
        let accept=json!({"action":"accept","device":1,"seq":review["seq"]});
        assert_eq!(desktop(accept.clone())["payload"]["data"],workspace);
        assert!(desktop(accept)["payload"].is_null());
        desktop(json!({"action":"remove","device":1}));
        assert_eq!(post(phone)["state"], "denied");
        drop(bridge);
        thread::sleep(Duration::from_millis(200));
        assert!(TcpStream::connect((Ipv4Addr::LOCALHOST, port)).is_err());
    }
}
