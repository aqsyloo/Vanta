use super::*;
use std::sync::{
    atomic::{AtomicBool, Ordering},
    Arc,
};
use windows::Win32::{
    Media::Audio::{Endpoints::IAudioMeterInformation, *},
    System::{Com::*, Performance::*},
};
use windows_core::{w, PCWSTR};
pub struct Gpu(PDH_HQUERY, PDH_HCOUNTER, bool);
impl Gpu {
    pub fn start() -> Option<Self> {
        Self::counter(false)
    }
    pub fn network() -> Option<Self> {
        Self::counter(true)
    }
    fn counter(net: bool) -> Option<Self> {
        unsafe {
            let mut q = PDH_HQUERY::default();
            let mut c = PDH_HCOUNTER::default();
            if PdhOpenQueryW(PCWSTR::null(), 0, &mut q) != 0 {
                return None;
            }
            if PdhAddEnglishCounterW(
                q,
                if net {
                    w!("\\Network Interface(*)\\Bytes Total/sec")
                } else {
                    w!("\\GPU Engine(*)\\Utilization Percentage")
                },
                0,
                &mut c,
            ) != 0
            {
                PdhCloseQuery(q);
                return None;
            }
            PdhCollectQueryData(q);
            Some(Self(q, c, net))
        }
    }
    pub fn sample(&self) -> Option<u32> {
        unsafe {
            if PdhCollectQueryData(self.0) != 0 {
                return None;
            }
            let (mut size, mut n) = (0, 0);
            PdhGetFormattedCounterArrayW(self.1, PDH_FMT_DOUBLE, &mut size, &mut n, None);
            if size == 0 || size > 32_000_000 {
                return None;
            }
            let mut buf = vec![0u64; (size as usize).div_ceil(8)];
            let ptr = buf.as_mut_ptr().cast::<PDH_FMT_COUNTERVALUE_ITEM_W>();
            if PdhGetFormattedCounterArrayW(self.1, PDH_FMT_DOUBLE, &mut size, &mut n, Some(ptr))
                != 0
            {
                return None;
            }
            let mut sums = HashMap::<String, f64>::new();
            for x in std::slice::from_raw_parts(ptr, n as usize) {
                if x.FmtValue.CStatus <= 1 {
                    if self.2 {
                        *sums.entry(String::new()).or_default() += x.FmtValue.Anonymous.doubleValue;
                        continue;
                    }
                    let name = x.szName.to_string().unwrap_or_default();
                    if let Some((_, engine)) = name.split_once("_luid_") {
                        *sums.entry(engine.into()).or_default() += x.FmtValue.Anonymous.doubleValue;
                    }
                }
            }
            sums.values()
                .map(|x| {
                    x.round()
                        .clamp(0., if self.2 { u32::MAX as f64 } else { 100. })
                        as u32
                })
                .max()
        }
    }
}
impl Drop for Gpu {
    fn drop(&mut self) {
        unsafe {
            PdhCloseQuery(self.0);
        }
    }
}
unsafe fn device() -> windows_core::Result<IAudioMeterInformation> {
    let dev: IMMDeviceEnumerator = CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)?;
    dev.GetDefaultAudioEndpoint(eRender, eMultimedia)?
        .Activate(CLSCTX_ALL, None)
}
pub fn audio(p: Proxy) -> Arc<AtomicBool> {
    let enabled = Arc::new(AtomicBool::new(false));
    let running = enabled.clone();
    std::thread::spawn(move || unsafe {
        if CoInitializeEx(None, COINIT_MULTITHREADED).is_err() {
            return;
        }
        let mut meter = None;
        loop {
            if !running.load(Ordering::Relaxed) {
                meter = None;
                std::thread::sleep(std::time::Duration::from_millis(280));
                continue;
            }
            if meter.is_none() {
                meter = device().ok()
            }
            if let Some(level) = meter.as_ref().and_then(|d| d.GetPeakValue().ok()) {
                send(&p, json!({"op":"level","level":level}));
                std::thread::sleep(std::time::Duration::from_millis(60));
            } else {
                meter = None;
                std::thread::sleep(std::time::Duration::from_secs(2))
            }
        }
    });
    enabled
}
#[repr(C)]
struct Idle {
    size: u32,
    time: u32,
}
#[link(name = "user32")]
extern "system" {
    fn GetLastInputInfo(i: *mut Idle) -> i32;
}
#[link(name = "kernel32")]
extern "system" {
    fn GetTickCount() -> u32;
}
pub fn idle() -> u32 {
    let mut x = Idle { size: 8, time: 0 };
    unsafe {
        if GetLastInputInfo(&mut x) == 0 {
            0
        } else {
            GetTickCount().wrapping_sub(x.time) / 1000
        }
    }
}
#[link(name = "kernel32")]
extern "system" {
    fn OpenProcess(access: u32, inherit: i32, pid: u32) -> isize;
    fn CloseHandle(handle: isize) -> i32;
    fn K32GetProcessMemoryInfo(handle: isize, info: *mut Counters, size: u32) -> i32;
}
#[repr(C)]
#[derive(Default)]
struct Counters {
    size: u32,
    faults: u32,
    measurements: [usize; 8],
    private: usize,
}
pub fn private_mb<'a>(views: impl Iterator<Item = &'a WebView>) -> usize {
    use std::collections::HashSet;
    use webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2Environment8;
    use windows_core::Interface;
    let mut ids = HashSet::from([std::process::id()]);
    let mut processes = HashSet::new();
    unsafe {
        for view in views {
            let mut pid = 0;
            if view.webview().BrowserProcessId(&mut pid).is_err() || !processes.insert(pid) {
                continue;
            }
            if let Ok(list) = view
                .environment()
                .cast::<ICoreWebView2Environment8>()
                .and_then(|e| e.GetProcessInfos())
            {
                let mut n = 0;
                if list.Count(&mut n).is_ok() {
                    for i in 0..n {
                        let mut id = 0;
                        if list
                            .GetValueAtIndex(i)
                            .and_then(|v| v.ProcessId(&mut id))
                            .is_ok()
                        {
                            ids.insert(id as u32);
                        }
                    }
                }
            }
        }
        let mut total = 0;
        for id in ids {
            let handle = OpenProcess(0x1000 | 0x10, 0, id);
            if handle == 0 {
                continue;
            }
            let mut c = Counters {
                size: std::mem::size_of::<Counters>() as u32,
                ..Default::default()
            };
            if K32GetProcessMemoryInfo(handle, &mut c, c.size) != 0 {
                total += c.private
            }
            CloseHandle(handle);
        }
        total / 1048576
    }
}
#[link(name = "kernel32")]
extern "system" {
    fn GetProcessTimes(
        handle: isize,
        created: *mut u64,
        exit: *mut u64,
        kernel: *mut u64,
        user: *mut u64,
    ) -> i32;
}
thread_local! {
    static CPU:std::cell::RefCell<HashMap<u32,(u64,u64,std::time::Instant)>>=Default::default();
}
pub fn process_cpu(pid: u32) -> Option<f64> {
    let (mut birth, mut exit, mut kernel, mut user) = (0, 0, 0, 0);
    unsafe {
        let handle = OpenProcess(0x1000, 0, pid);
        if handle == 0 {
            return None;
        }
        let ok = GetProcessTimes(handle, &mut birth, &mut exit, &mut kernel, &mut user);
        CloseHandle(handle);
        if ok == 0 {
            return None;
        }
    }
    CPU.with(|samples| {
        let mut items = samples.borrow_mut();
        let now = std::time::Instant::now();
        items.retain(|_, (_, _, at)| at.elapsed().as_secs() < 30);
        let total = kernel + user;
        let (prev, ticks, at) = items.insert(pid, (birth, total, now))?;
        let dt = now.duration_since(at).as_secs_f64();
        if prev != birth || dt < 0.25 {
            return None;
        }
        let cpus = std::thread::available_parallelism().ok()?.get() as f64;
        Some(
            ((total.saturating_sub(ticks) as f64 / 10000.) / dt / cpus)
                .round()
                .clamp(0., 1000.)
                / 10.,
        )
    })
}
pub fn process_mb(id: u32) -> Option<usize> {
    unsafe {
        let handle = OpenProcess(0x1000 | 0x10, 0, id);
        if handle == 0 {
            return None;
        }
        let mut c = Counters {
            size: std::mem::size_of::<Counters>() as u32,
            ..Default::default()
        };
        let ok = K32GetProcessMemoryInfo(handle, &mut c, c.size) != 0;
        CloseHandle(handle);
        ok.then_some(c.private / 1048576)
    }
}
