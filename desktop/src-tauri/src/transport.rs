//! HTTPS natif (WinHTTP) : une seule source de confiance pour le catalogue, les paquets et les visuels de saison.
use crate::fault::{fault, Fault, Result};
use std::{
    ffi::c_void,
    ptr::{null, null_mut},
};
use windows_sys::Win32::Networking::WinHttp::*;

#[cfg(not(feature = "launcher-test"))]
const HOST: &str = "game-server-jxzl.onrender.com";
#[cfg(feature = "launcher-test")]
const HOST: &str = "127.0.0.1";

#[cfg(not(feature = "launcher-test"))]
fn port() -> u16 {
    443
}
#[cfg(feature = "launcher-test")]
fn port() -> u16 {
    std::env::var("PROTOTYPE_TEST_PORT")
        .ok()
        .and_then(|p| p.parse().ok())
        .unwrap_or(28791)
}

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
fn error() -> Fault {
    let e = std::io::Error::last_os_error();
    let code = e.raw_os_error().unwrap_or(0) as u32;
    match code {
        ERROR_WINHTTP_TIMEOUT => fault("timeout", "Le serveur met trop de temps à répondre."),
        ERROR_WINHTTP_CONNECTION_ERROR | ERROR_WINHTTP_INVALID_SERVER_RESPONSE => {
            fault("cut", format!("Connexion interrompue ({code})"))
        }
        ERROR_WINHTTP_SECURE_FAILURE => {
            fault("secure", format!("Connexion sécurisée refusée ({code})"))
        }
        _ => fault("offline", format!("Serveur inaccessible ({code})")),
    }
}
fn handle(p: *mut c_void) -> Result<Handle> {
    if p.is_null() {
        Err(error())
    } else {
        Ok(Handle(p))
    }
}
fn number(q: &Handle, query: u32) -> Option<u32> {
    let mut value: u32 = 0;
    let ok = unsafe {
        WinHttpQueryHeaders(
            q.0,
            query | WINHTTP_QUERY_FLAG_NUMBER,
            null(),
            &mut value as *mut _ as _,
            &mut 4,
            null_mut(),
        )
    };
    (ok != 0).then_some(value)
}

/// Une connexion gardée ouverte : les plages d'un même paquet se suivent sans nouvelle négociation.
pub struct Http {
    server: Handle,
    _session: Handle,
}
impl Http {
    /// patience : attente maximale d'une réponse, en millisecondes.
    pub fn open(patience: i32) -> Result<Self> {
        unsafe {
            let session = handle(WinHttpOpen(
                wide("PROTOTYPE/0.4").as_ptr(),
                WINHTTP_ACCESS_TYPE_AUTOMATIC_PROXY,
                null(),
                null(),
                0,
            ))?;
            WinHttpSetTimeouts(session.0, 8000, 12000, 15000, patience);
            let server = handle(WinHttpConnect(session.0, wide(HOST).as_ptr(), port(), 0))?;
            Ok(Self {
                server,
                _session: session,
            })
        }
    }

    /// Lit une adresse du serveur. range : octets [début, fin[. sink reçoit le statut (200 ou 206) et chaque morceau.
    pub fn get(
        &self,
        path: &str,
        range: Option<(u64, u64)>,
        mut sink: impl FnMut(u32, &[u8]) -> Result<()>,
    ) -> Result<()> {
        let secure = if cfg!(feature = "launcher-test") {
            0
        } else {
            WINHTTP_FLAG_SECURE
        };
        unsafe {
            let q = handle(WinHttpOpenRequest(
                self.server.0,
                wide("GET").as_ptr(),
                wide(path).as_ptr(),
                null(),
                null(),
                null(),
                WINHTTP_FLAG_REFRESH | secure,
            ))?;
            let never = WINHTTP_OPTION_REDIRECT_POLICY_NEVER;
            if WinHttpSetOption(
                q.0,
                WINHTTP_OPTION_REDIRECT_POLICY,
                &never as *const _ as _,
                4,
            ) == 0
            {
                return Err(error());
            }
            if let Some((from, to)) = range {
                let header = wide(&format!("Range: bytes={from}-{}", to - 1));
                WinHttpAddRequestHeaders(q.0, header.as_ptr(), u32::MAX, WINHTTP_ADDREQ_FLAG_ADD);
            } else {
                // réponses compressées décodées par Windows (ignoré par les versions qui ne savent pas le faire)
                let all = WINHTTP_DECOMPRESSION_FLAG_GZIP | WINHTTP_DECOMPRESSION_FLAG_DEFLATE;
                WinHttpSetOption(
                    q.0,
                    WINHTTP_OPTION_DECOMPRESSION,
                    &all as *const _ as _,
                    4,
                );
            }
            if WinHttpSendRequest(q.0, null(), 0, null(), 0, 0, 0) == 0
                || WinHttpReceiveResponse(q.0, null_mut()) == 0
            {
                return Err(error());
            }
            let status = number(&q, WINHTTP_QUERY_STATUS_CODE).ok_or_else(error)?;
            match status {
                200 | 206 => {}
                404 | 410 => return Err(fault("missing", "Fichier absent du serveur")),
                409 => {
                    return Err(fault(
                        "changed",
                        "Une nouvelle version vient de sortir. Relance la vérification.",
                    ))
                }
                416 => return Err(fault("range", "Reprise impossible à cet endroit")),
                _ => return Err(fault("server", format!("Réponse du serveur {status}"))),
            }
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
                    return Ok(());
                }
                sink(status, &bytes[..count as usize])?;
            }
        }
    }

    /// Petite réponse gardée en mémoire (catalogue, flux de saison, image).
    pub fn read(&self, path: &str, limit: usize) -> Result<Vec<u8>> {
        let mut out = Vec::new();
        self.get(path, None, |_, part| {
            if out.len() + part.len() > limit {
                return Err(fault("server", "Taille de fichier incorrecte"));
            }
            out.extend_from_slice(part);
            Ok(())
        })?;
        Ok(out)
    }
}
