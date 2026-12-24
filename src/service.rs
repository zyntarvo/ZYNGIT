//! Per-user registration and handoff. Windows closes the file locks even on an unclean exit.
use crate::{
    github::R,
    watch::{Checkpoint, Settings},
};
use std::{
    collections::HashMap,
    fs::{self, File},
    path::PathBuf,
    time::Duration,
};
use winreg::{enums::*, RegKey};

pub const RUN: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";
pub const NAME: &str = "ZYNGIT Notifications";
pub const AGENT: &str = "ZYNGIT-Monitor.exe";

#[derive(Clone)]
pub struct Store(pub PathBuf);

pub type Snapshots = HashMap<String, Checkpoint>;
pub fn folder() -> R<PathBuf> {
    std::env::current_exe()
        .ok()
        .and_then(|p| p.parent().map(|p| p.to_owned()))
        .ok_or_else(|| "monitor".into())
}
pub fn command() -> R<String> {
    let exe = folder()?.join(AGENT);
    let cmd = format!("\"{}\" --watch", exe.to_str().ok_or("monitor")?);
    if cmd.encode_utf16().count() >= 260 {
        return Err("monitor_path".into());
    }
    Ok(cmd)
}
pub fn registration() -> R<Option<String>> {
    let key = match RegKey::predef(HKEY_CURRENT_USER).open_subkey(RUN) {
        Ok(key) => key,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(None),
        Err(_) => return Err("monitor".into()),
    };
    match key.get_value::<String, _>(NAME) {
        Ok(v) => Ok(Some(v)),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(_) => Err("monitor".into()),
    }
}
pub fn installed() -> bool {
    matches!((registration(),command()),(Ok(Some(a)),Ok(b)) if a==b)
}
impl Store {
    pub fn local() -> R<Self> {
        let root = std::env::var_os("LOCALAPPDATA").ok_or("monitor")?;
        Ok(Self(
            PathBuf::from(root)
                .join("app.zyngit.desktop")
                .join("Notifications"),
        ))
    }
    pub fn lock(&self, name: &str) -> R<Option<File>> {
        fs::create_dir_all(&self.0).map_err(|_| "monitor")?;
        let file = File::options()
            .read(true)
            .write(true)
            .create(true)
            .truncate(false)
            .open(self.0.join(name))
            .map_err(|_| "monitor")?;
        match file.try_lock() {
            Ok(()) => Ok(Some(file)),
            Err(std::fs::TryLockError::WouldBlock) => Ok(None),
            Err(_) => Err("monitor".into()),
        }
    }
    pub fn write(&self, name: &str, obj: &impl serde::Serialize) -> R<()> {
        let data = serde_json::to_vec(obj).map_err(|_| "monitor")?;
        let tmp = self.0.join(format!("{name}.tmp"));
        fs::write(&tmp, data)
            .and_then(|_| fs::rename(tmp, self.0.join(name)))
            .map_err(|_| "monitor".into())
    }
    pub fn read<T: serde::de::DeserializeOwned>(&self, name: &str) -> R<T> {
        let data = fs::read(self.0.join(name)).map_err(|_| "monitor")?;
        serde_json::from_slice(&data).map_err(|_| "monitor".into())
    }
    pub fn snapshots(&self) -> Snapshots {
        self.read("cursors.json").unwrap_or_default()
    }
    pub fn settings(&self) -> R<Settings> {
        self.read("settings.json")
    }
    pub fn alive(&self) -> bool {
        self.lock("worker.lock").is_ok_and(|f| f.is_none())
    }
    pub fn available(&self) -> bool {
        self.lock("desktop.lock").is_ok_and(|f| f.is_some())
    }
    pub fn revision(&self) -> Option<std::time::SystemTime> {
        fs::metadata(self.0.join("cursors.json"))
            .ok()?
            .modified()
            .ok()
    }
    pub fn take_test(&self) -> Option<String> {
        let path = self.0.join("test.json");
        if !path.exists() {
            return None;
        }
        let _lock = self.lock("desktop.lock").ok()??;
        let elapsed = path.metadata().ok()?.modified().ok()?.elapsed().ok()?;
        if elapsed < Duration::from_secs(5) {
            return None;
        }
        let name = self.read::<String>("test.json");
        fs::remove_file(path).ok()?;
        if elapsed > Duration::from_secs(60) {
            return None;
        }
        name.ok()
    }
    pub fn cleanup(&self) -> R<()> {
        for f in [
            "test.json",
            "test.json.tmp",
            "settings.json",
            "cursors.json",
            "settings.json.tmp",
            "cursors.json.tmp",
        ] {
            if let Err(e) = fs::remove_file(self.0.join(f)) {
                if e.kind() != std::io::ErrorKind::NotFound {
                    return Err("monitor".into());
                }
            }
        }
        Ok(())
    }
    pub fn wait_for(&self, running: bool) -> bool {
        for _ in 0..65 {
            if self.alive() == running {
                return true;
            }
            std::thread::sleep(Duration::from_millis(80));
        }
        false
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn lock_serializes_ownership_and_removal() {
        let store =
            Store(std::env::temp_dir().join(format!("zyngit-check-{}", std::process::id())));
        let lock = store.lock("desktop.lock").unwrap().unwrap();
        assert!(!store.available());
        store.write("settings.json", &Settings::default()).unwrap();
        store.write("test.json", &"sam").unwrap();
        let file = File::options()
            .write(true)
            .open(store.0.join("test.json"))
            .unwrap();
        file.set_modified(std::time::SystemTime::now() - Duration::from_secs(10))
            .unwrap();
        drop(file);
        assert_eq!(store.take_test(), None);
        drop(lock);
        assert!(store.available());
        assert_eq!(store.take_test().as_deref(), Some("sam"));
        assert_eq!(store.take_test(), None);
        store.cleanup().unwrap();
        assert!(store.settings().is_err());
        fs::remove_file(store.0.join("desktop.lock")).unwrap();
        fs::remove_dir(store.0).unwrap();
    }
}
