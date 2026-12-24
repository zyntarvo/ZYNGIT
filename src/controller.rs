use super::{github::R, main_only, service::*, watch::Settings};
use serde_json::{json, Value};
use std::{fs::File, process::Command, sync::Mutex, time::Duration};
use tauri::WebviewWindow;
use winreg::{enums::*, RegKey};

// Serialize settings and checkpoint writes, including changes to the account list.
static OWNER: Mutex<Option<File>> = Mutex::new(None);
fn claim(store: &Store, slot: &mut Option<File>) -> R<()> {
    if slot.is_none() {
        for _ in 0..80 {
            if let Some(lock) = store.lock("desktop.lock")? {
                *slot = Some(lock);
                return Ok(());
            }
            std::thread::sleep(Duration::from_millis(25))
        }
        return Err("monitor".into());
    }
    Ok(())
}
fn set_run(cmd: Option<&str>) -> R<()> {
    let (key, _) = RegKey::predef(HKEY_CURRENT_USER)
        .create_subkey(RUN)
        .map_err(|_| "monitor")?;
    match cmd {
        Some(c) => key.set_value(NAME, &c),
        None => key.delete_value(NAME),
    }
    .map_err(|_| "monitor".into())
}
fn start(store: &Store) -> R<()> {
    if store.alive() {
        return Ok(());
    }
    let bin = folder()?.join(AGENT);
    if !bin.is_file() {
        return Err("monitor_missing".into());
    }
    Command::new(bin)
        .arg("--watch")
        .spawn()
        .map_err(|_| "monitor")?;
    if !store.wait_for(true) {
        return Err("monitor".into());
    }
    Ok(())
}
fn handle(action: &str, config: Option<Settings>, snapshots: Option<Snapshots>) -> R<Value> {
    let store = Store::local()?;
    let mut slot = OWNER.lock().map_err(|_| "monitor")?;
    let previous = registration()?;
    let enabled = previous.is_some();
    if action == "status" {
        return Ok(json!({"enabled":enabled,"running":enabled&&installed()&&store.alive()}));
    }
    if action == "remove" {
        claim(&store, &mut slot)?;
        if enabled {
            set_run(None)?
        }
        store.cleanup()?;
        if !store.wait_for(false) {
            return Err("monitor".into());
        }
        return Ok(json!({"enabled":false,"running":false}));
    }
    if action == "test" {
        if !installed() || !store.alive() {
            return Err("monitor".into());
        }
        let config = config.ok_or("monitor")?;
        let who = config.accounts.keys().next().ok_or("token")?;
        if !config.notices || !store.settings()?.accounts.contains_key(who) {
            return Err("monitor".into());
        }
        store.write("test.json", who)?;
        return Ok(json!({"enabled":true,"running":true}));
    }
    if !enabled && action != "install" {
        return Ok(json!({"enabled":false,"running":false}));
    }
    if !matches!(action, "install" | "resume" | "sync") {
        return Err("invalid".into());
    }
    claim(&store, &mut slot)?;
    let config = config.ok_or("monitor")?;
    let cmd = command()?;
    if action == "install" && config.accounts.is_empty() {
        return Err("token".into());
    }
    if action == "install" && !folder()?.join(AGENT).is_file() {
        return Err("monitor_missing".into());
    }
    let mut state = store.snapshots();
    if let Some(updates) = snapshots {
        state.extend(updates)
    }
    state.retain(|user, _| config.accounts.contains_key(user));
    store.write("settings.json", &config)?;
    store.write("cursors.json", &state)?;
    if action == "install" {
        let result = (|| {
            set_run(Some(&cmd))?;
            if previous.as_ref().is_some_and(|v| v != &cmd) && !store.wait_for(false) {
                return Err("monitor".into());
            }
            start(&store)
        })();
        if let Err(err) = result {
            if registration()?.as_deref() == Some(cmd.as_str()) {
                set_run(previous.as_deref())?
            }
            if !enabled {
                store.cleanup()?
            }
            return Err(err);
        }
    } else if action == "resume" && installed() {
        let _ = start(&store);
    }
    let mut result = json!({"enabled":true,"running":installed()&&store.alive()});
    if action == "resume" {
        result["snapshots"] = json!(state)
    }
    Ok(result)
}
#[tauri::command]
pub async fn monitor(
    window: WebviewWindow,
    action: String,
    config: Option<Settings>,
    snapshots: Option<Snapshots>,
) -> R<Value> {
    main_only(&window)?;
    tauri::async_runtime::spawn_blocking(move || handle(&action, config, snapshots))
        .await
        .map_err(|_| "monitor")?
}
