//! Erreur montrée au joueur : un code que l'interface sait expliquer, et le détail technique pour le diagnostic.
use serde::Serialize;

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Fault {
    pub code: &'static str,
    pub text: String,
}
pub type Result<T> = std::result::Result<T, Fault>;

pub fn fault(code: &'static str, text: impl Into<String>) -> Fault {
    Fault {
        code,
        text: text.into(),
    }
}
impl std::fmt::Display for Fault {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(&self.text)
    }
}
/// Le menu du jeu affiche directement le texte de l'erreur.
impl From<Fault> for String {
    fn from(f: Fault) -> Self {
        f.text
    }
}
impl From<std::io::Error> for Fault {
    fn from(e: std::io::Error) -> Self {
        let code = match e.raw_os_error() {
            Some(5) => "denied",
            Some(32 | 33) => "locked",
            Some(39 | 112) => "space",
            Some(3 | 15 | 19 | 21 | 53 | 67 | 1167) => "drive",
            _ => "disk",
        };
        fault(code, format!("Accès au disque impossible · {e}"))
    }
}
