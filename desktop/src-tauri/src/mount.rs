//! Les URL installées gardent l'origine habituelle du jeu (compte, IndexedDB,
//! réglages) mais ne passent jamais par le téléchargement automatique du site.
use crate::library::Library;
use std::{collections::HashMap, sync::Arc};
use webview2_com::{
    take_pwstr, Microsoft::Web::WebView2::Win32::*, WebResourceRequestedEventHandler,
};
use windows::{
    core::{HSTRING, PWSTR},
    Win32::UI::Shell::SHCreateMemStream,
};
pub const PREFIX: &str = "https://game-server-jxzl.onrender.com/__play/";
type Slice = (Arc<Vec<u8>>, usize, usize);
#[derive(Default)]
pub struct Files(pub HashMap<String, Slice>);
impl Files {
    pub fn append(&mut self, body: Vec<u8>) -> Result<(), String> {
        let file = Arc::new(body);
        let err = "Répertoire de contenu invalide";
        let mut offset =
            4 + u32::from_le_bytes(file.get(..4).ok_or(err)?.try_into().map_err(|_| err)?) as usize;
        let entries: Vec<(String, usize)> =
            serde_json::from_slice(file.get(4..offset).ok_or(err)?).map_err(|_| err)?;
        for (name, size) in entries {
            if name.starts_with('/') || name.contains("..") || self.0.contains_key(&name) {
                return Err(err.into());
            }
            let end = offset
                .checked_add(size)
                .filter(|&n| n <= file.len())
                .ok_or(err)?;
            self.0.insert(name, (Arc::clone(&file), offset, end));
            offset = end;
        }
        if offset != file.len() {
            return Err(err.into());
        }
        Ok(())
    }
    pub fn metadata(&mut self, data: serde_json::Value) {
        let bytes = data.to_string().into_bytes();
        let n = bytes.len();
        self.0
            .insert("installation.json".into(), (Arc::new(bytes), 0, n));
    }
}
pub fn attach(
    view: tauri::webview::PlatformWebview,
    state: Arc<Library>,
) -> windows::core::Result<()> {
    unsafe {
        let browser = view.controller().CoreWebView2()?;
        browser.AddWebResourceRequestedFilter(
            &HSTRING::from(format!("{PREFIX}*")),
            COREWEBVIEW2_WEB_RESOURCE_CONTEXT_ALL,
        )?;
        let env = view.environment();
        browser.add_WebResourceRequested(&WebResourceRequestedEventHandler::create(Box::new(move|_,args|{
            let Some(args)=args else{return Ok(())};
            let req=args.Request()?;
            let mut uri=PWSTR::null();req.Uri(&mut uri)?;
            let url=take_pwstr(uri);
            let Some(path)=url.strip_prefix(PREFIX) else{return Ok(())};
            let key=path.split(['?','#']).next().unwrap_or("").replace("%20"," ");
            let found=state.files.get().and_then(|db|db.0.get(&key));
            let mime=match key.rsplit('.').next().unwrap_or(""){
                "html"=>"text/html; charset=utf-8","css"=>"text/css","js"=>"text/javascript","json"=>"application/json",
                "jpg"|"jpeg"=>"image/jpeg","webp"=>"image/webp","png"=>"image/png","ogg"=>"audio/ogg","webm"=>"audio/webm",
                "ico"=>"image/x-icon","woff2"=>"font/woff2",_=>"application/octet-stream",
            };
            let (mut status,mut reason)=(404,"Not Found");
            let mut extra=String::new();
            let mut body:&[u8]=&[];
            if let Some((file,from,to))=found{
                body=&file[*from..*to];status=200;reason="OK";
                let headers=req.Headers()?;
                let mut val=PWSTR::null();
                if headers.GetHeader(&HSTRING::from("Range"),&mut val).is_ok() && !val.is_null(){
                    let range=take_pwstr(val);
                    if let Some((a,b))=range.strip_prefix("bytes=").and_then(|s|s.split_once('-')){
                        let n=body.len();
                        let start=a.parse::<usize>().unwrap_or_else(|_|n.saturating_sub(b.parse().unwrap_or(n)));
                        let end=if a.is_empty(){n}else{b.parse::<usize>().map(|k|k.saturating_add(1).min(n)).unwrap_or(n)};
                        if start<end{
                            body=&body[start..end];status=206;reason="Partial Content";
                            extra=format!("Content-Range: bytes {start}-{}/{n}\r\n",end-1);
                        }else{body=&[];status=416;reason="Range Not Satisfiable";extra=format!("Content-Range: bytes */{n}\r\n")}
                    }
                }
            }
            let stream=SHCreateMemStream(Some(body));
            let headers=HSTRING::from(format!("Cache-Control: no-store\r\nContent-Type: {mime}\r\nContent-Length: {}\r\nAccept-Ranges: bytes\r\n{extra}",body.len()));
            let response=env.CreateWebResourceResponse(stream.as_ref(),status,&HSTRING::from(reason),&headers)?;
            args.SetResponse(&response)?;
            Ok(())
        })),&mut 0)?;
    }
    Ok(())
}
