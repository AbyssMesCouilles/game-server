use crate::{
    fault::{fault, Fault, Result},
    transport::wide,
};
use serde_json::{json, Value};
use std::{
    fs,
    io::{Read, Seek, SeekFrom, Write},
    os::windows::{fs::OpenOptionsExt, process::CommandExt},
    path::{Path, PathBuf},
    process::Command,
};
use windows::core::PCWSTR;
use windows::Win32::{System::Com::*, UI::Shell::*};
use windows_sys::Win32::Storage::FileSystem::*;
/// Octets libres et octets en tout du disque qui contient ce dossier.
pub fn space(root: &Path) -> Result<(u64, u64)> {
    let (mut free, mut total) = (0, 0);
    let s = wide(&root.to_string_lossy());
    if unsafe { GetDiskFreeSpaceExW(s.as_ptr(), &mut free, &mut total, std::ptr::null_mut()) } == 0
    {
        return Err(fault("drive", "Disque indisponible ou inaccessible"));
    }
    Ok((free, total))
}
pub fn install_dir(parent: &Path) -> Result<PathBuf> {
    let raw = parent.to_string_lossy();
    let b = raw.as_bytes();
    if b.len() < 3
        || !b[0].is_ascii_alphabetic()
        || b[1] != b':'
        || b[2] != b'\\'
        || raw[2..].contains(':')
        || raw.contains('\0')
        || parent
            .components()
            .any(|c| matches!(c, std::path::Component::ParentDir))
    {
        return Err(fault(
            "folder",
            "Choisis un dossier sur un disque de ce PC, par exemple D:\\Jeux.",
        ));
    }
    let ty = unsafe { GetDriveTypeW(wide(&raw[..3]).as_ptr()) };
    if ty != 3 && ty != 2 {
        return Err(fault("drive", "Ce disque n’est pas disponible."));
    }
    Ok(parent.join("PROTOTYPE").join("Content"))
}
fn devices() -> Value {
    // Les cmdlets Storage font la correspondance entre partition, disque physique et bus.
    // Aucune donnée fournie par la page ne fait partie de la commande.
    let script = r#"
      $ErrorActionPreference='SilentlyContinue'
      [Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)
      $physical=Get-PhysicalDisk
      $map=@{}
      foreach ($p in Get-Partition) {
        if (!$p.DriveLetter) { continue }
        $d=Get-Disk -Number $p.DiskNumber
        $m=$physical | Where-Object { ($_.UniqueId -and $_.UniqueId -eq $d.UniqueId) -or ($_.DeviceId -eq $p.DiskNumber -and $_.FriendlyName -eq $d.FriendlyName) } | Select-Object -First 1
        $map[[string]$p.DriveLetter]=@{media=[string]$m.MediaType;bus=[string]$d.BusType;model=[string]$d.FriendlyName}
      }
      ConvertTo-Json -InputObject $map -Compress
    "#;
    let exe = std::env::var_os("SystemRoot")
        .map(PathBuf::from)
        .unwrap_or_else(|| PathBuf::from(r"C:\Windows"))
        .join(r"System32\WindowsPowerShell\v1.0\powershell.exe");
    Command::new(exe)
        .creation_flags(0x08000000)
        .args(["-NoProfile", "-NonInteractive", "-Command", script])
        .output()
        .ok()
        .and_then(|o| serde_json::from_slice(&o.stdout).ok())
        .unwrap_or_else(|| json!({}))
}
// Mesure explicite de lecture séquentielle. Un fichier créé exclusivement pour
// ce test et supprimé par Windows à la fermeture, même en cas d'interruption.
fn benchmark(dir: &Path) -> std::io::Result<u64> {
    let mut f = fs::OpenOptions::new()
        .read(true)
        .write(true)
        .create_new(true)
        .custom_flags(FILE_FLAG_NO_BUFFERING | FILE_FLAG_DELETE_ON_CLOSE)
        .open(dir.join(format!(".prototype-speed-{}.tmp", std::process::id())))?;
    const SIZE: usize = 1024 * 1024;
    let mut buf = vec![0u8; SIZE + 4096];
    let start = buf.as_ptr().align_offset(4096);
    let block = &mut buf[start..start + SIZE];
    let mut v = 31795u32;
    for ch in block.chunks_exact_mut(4) {
        v = v.wrapping_mul(1664525).wrapping_add(1013904223);
        ch.copy_from_slice(&v.to_le_bytes())
    }
    for _ in 0..16 {
        f.write_all(block)?
    }
    let t = std::time::Instant::now();
    for _ in 0..2 {
        f.seek(SeekFrom::Start(0))?;
        for _ in 0..16 {
            f.read_exact(block)?
        }
    }
    Ok((32. / t.elapsed().as_secs_f64().max(0.0001)) as u64)
}
#[tauri::command]
pub async fn drive_list(measure: bool) -> Result<Value> {
    tauri::async_runtime::spawn_blocking(move||{
        let data=devices();
        let mut all=Vec::new();
        let drives=unsafe{GetLogicalDrives()};
        for i in 0..26{
            if drives & (1<<i)==0{continue}
            let letter=((b'A'+i) as char).to_string();
            let root=format!("{letter}:\\");
            let kind=unsafe{GetDriveTypeW(wide(&root).as_ptr())};
            if kind!=3 && kind!=2 {continue}
            let p=Path::new(&root);
            let Ok((free,total))=space(p) else{continue};
            let mut folders=vec![std::env::temp_dir()];
            if let Some(d)=std::env::var_os("LOCALAPPDATA"){folders.push(d.into())}
            folders.push(p.to_path_buf());
            let speed=if measure && free>33554432{
                folders.iter().filter(|d|d.to_string_lossy().to_uppercase().starts_with(&root))
                    .find_map(|d|benchmark(d).ok())
            }else{None};
            let mut name=[0u16;260];
            unsafe{GetVolumeInformationW(wide(&root).as_ptr(),name.as_mut_ptr(),260,std::ptr::null_mut(),std::ptr::null_mut(),std::ptr::null_mut(),std::ptr::null_mut(),0);}
            let label=String::from_utf16_lossy(&name[..name.iter().position(|&a|a==0).unwrap_or(260)]);
            all.push(json!({"root":root,"label":label,"total":total,"free":free,"device":data[&letter],"speed":speed,"removable":kind==2}));
        }
        Value::Array(all)
    }).await.map_err(|e|fault("unknown",e.to_string()))
}
fn dialog(e: windows::core::Error) -> Fault {
    fault("unknown", e.message())
}
/// Fenêtre Windows de choix d'un dossier, posée devant le launcher.
#[tauri::command]
pub fn choose_folder(window: tauri::WebviewWindow) -> Result<Option<String>> {
    unsafe {
        let dlg: IFileOpenDialog =
            CoCreateInstance(&FileOpenDialog, None, CLSCTX_INPROC_SERVER).map_err(dialog)?;
        dlg.SetOptions(FOS_PICKFOLDERS | FOS_FORCEFILESYSTEM | FOS_PATHMUSTEXIST)
            .map_err(dialog)?;
        dlg.SetTitle(PCWSTR(wide("Dossier d’installation de PROTOTYPE").as_ptr()))
            .map_err(dialog)?;
        if dlg.Show(window.hwnd().ok()).is_err() {
            return Ok(None);
        }
        let result = dlg.GetResult().map_err(dialog)?;
        let p = result.GetDisplayName(SIGDN_FILESYSPATH).map_err(dialog)?;
        let path = p.to_string().ok();
        CoTaskMemFree(Some(p.0.cast()));
        Ok(path)
    }
}
