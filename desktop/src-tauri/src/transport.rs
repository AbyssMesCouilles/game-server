//! HTTPS natif, même source de confiance pour le catalogue et les paquets.
use std::{
    ffi::c_void,
    ptr::{null, null_mut},
};
use windows_sys::Win32::Networking::WinHttp::*;

#[cfg(not(feature = "launcher-test"))]
const HOST: &str = "game-server-jxzl.onrender.com";
#[cfg(feature = "launcher-test")]
const HOST: &str = "127.0.0.1";
pub fn wide(s: &str) -> Vec<u16> {
    s.encode_utf16().chain(Some(0)).collect()
}
struct Handle(*mut c_void);
impl Drop for Handle {
    fn drop(&mut self) {
        unsafe {
            WinHttpCloseHandle(self.0);
        }
    }
}
fn error() -> String {
    format!("Serveur inaccessible ({})", std::io::Error::last_os_error())
}
fn handle(p: *mut c_void) -> Result<Handle, String> {
    if p.is_null() {
        Err(error())
    } else {
        Ok(Handle(p))
    }
}
pub fn download(
    path: &str,
    limit: usize,
    mut progress: impl FnMut(usize),
) -> Result<Vec<u8>, String> {
    let test = cfg!(feature = "launcher-test");
    unsafe {
        let session = handle(WinHttpOpen(
            wide("PROTOTYPE/0.3").as_ptr(),
            WINHTTP_ACCESS_TYPE_AUTOMATIC_PROXY,
            null(),
            null(),
            0,
        ))?;
        WinHttpSetTimeouts(session.0, 8000, 12000, 15000, 45000);
        let server = handle(WinHttpConnect(
            session.0,
            wide(HOST).as_ptr(),
            if test { 28791 } else { 443 },
            0,
        ))?;
        let q = handle(WinHttpOpenRequest(
            server.0,
            wide("GET").as_ptr(),
            wide(path).as_ptr(),
            null(),
            null(),
            null(),
            WINHTTP_FLAG_REFRESH | if test { 0 } else { WINHTTP_FLAG_SECURE },
        ))?;
        let policy = WINHTTP_OPTION_REDIRECT_POLICY_NEVER;
        if WinHttpSetOption(
            q.0,
            WINHTTP_OPTION_REDIRECT_POLICY,
            &policy as *const _ as _,
            4,
        ) == 0
        {
            return Err(error());
        }
        if WinHttpSendRequest(q.0, null(), 0, null(), 0, 0, 0) == 0
            || WinHttpReceiveResponse(q.0, null_mut()) == 0
        {
            return Err(error());
        }
        let mut code: u32 = 0;
        if WinHttpQueryHeaders(
            q.0,
            WINHTTP_QUERY_STATUS_CODE | WINHTTP_QUERY_FLAG_NUMBER,
            null(),
            &mut code as *mut _ as _,
            &mut 4,
            null_mut(),
        ) == 0
        {
            return Err(error());
        }
        if code != 200 {
            return Err(format!(
                "Réponse du serveur {code}. Relance la vérification."
            ));
        }
        let mut result = Vec::with_capacity(limit.min(32 * 1024 * 1024));
        let mut bytes = vec![0u8; 65536];
        let mut count = 0;
        loop {
            if WinHttpReadData(
                q.0,
                bytes.as_mut_ptr().cast(),
                bytes.len() as u32,
                &mut count,
            ) == 0
            {
                return Err(error());
            }
            if count == 0 {
                break;
            }
            if result.len() + count as usize > limit {
                return Err("Taille de fichier incorrecte".into());
            }
            result.extend_from_slice(&bytes[..count as usize]);
            progress(result.len());
        }
        Ok(result)
    }
}
