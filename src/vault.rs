use super::*;
use windows::{
    Security::Credentials::UI::{UserConsentVerificationResult, UserConsentVerifier},
    Win32::{Foundation::*, Security::Cryptography::*, System::WinRT::*},
};
use windows_core::{HSTRING, PCWSTR};

pub(crate) fn crypt(src: &[u8], encrypt: bool) -> windows_core::Result<Vec<u8>> {
    let input = CRYPT_INTEGER_BLOB {
        cbData: src.len() as u32,
        pbData: src.as_ptr() as *mut u8,
    };
    let mut out = CRYPT_INTEGER_BLOB::default();
    unsafe {
        if encrypt {
            CryptProtectData(&input, PCWSTR::null(), None, None, None, 1, &mut out)?
        } else {
            CryptUnprotectData(&input, None, None, None, None, 1, &mut out)?
        }
        let bytes = std::slice::from_raw_parts_mut(out.pbData, out.cbData as usize);
        let result = bytes.to_vec();
        bytes.fill(0);
        let _ = LocalFree(Some(HLOCAL(out.pbData.cast())));
        Ok(result)
    }
}
pub fn read(root: &std::path::Path) -> Option<Value> {
    let file = root.join("vault.bin");
    if !file.try_exists().ok()? {
        return Some(json!([]));
    }
    let mut bytes = crypt(&fs::read(file).ok()?, false).ok()?;
    let items = serde_json::from_slice::<Value>(&bytes).ok();
    bytes.fill(0);
    items.filter(|v| v.is_array())
}
pub fn write(root: &std::path::Path, v: &Value) -> Option<()> {
    if !v.is_array() {
        return None;
    }
    let mut bytes = serde_json::to_vec(v).ok()?;
    let result = crypt(&bytes, true);
    bytes.fill(0);
    let tmp = root.join("vault.tmp");
    fs::write(&tmp, result.ok()?).ok()?;
    fs::rename(tmp, root.join("vault.bin")).ok()
}
fn hello(hwnd: isize) -> windows_core::Result<bool> {
    unsafe {
        RoInitialize(RO_INIT_MULTITHREADED)?;
        let f = windows_core::factory::<UserConsentVerifier, IUserConsentVerifierInterop>()?;
        let op: windows_future::IAsyncOperation<UserConsentVerificationResult> =
            f.RequestVerificationForWindowAsync(HWND(hwnd as _), &HSTRING::from("VANTA · Unlock"))?;
        Ok(op.join()? == UserConsentVerificationResult::Verified)
    }
}
pub fn verify(win: &Window, p: Proxy, epoch: u64, kind: String) {
    use tao::platform::windows::WindowExtWindows;
    let h = win.hwnd();
    std::thread::spawn(move || {
        let result = hello(h).unwrap_or(false);
        send(
            &p,
            json!({"op":"verified","epoch":epoch,"ok":result,"kind":kind}),
        );
    });
}
#[test]
fn dpapi_round_trip() {
    let data = b"VANTA disposable test entry";
    let encrypted = crypt(data, true).unwrap();
    assert_ne!(encrypted, data);
    assert_eq!(crypt(&encrypted, false).unwrap(), data);
}
