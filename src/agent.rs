#![windows_subsystem = "windows"]
// Only --toast initializes Tauri. The watcher never opens a dashboard, tray or WebView.
#[allow(dead_code)]
mod github;
#[allow(dead_code)]
mod history;
mod notice;
#[allow(dead_code)]
mod service;
#[allow(dead_code)]
mod telegram;
mod watch;
use github::R;
use serde_json::{json, Value};
use service::{folder, installed, Store};
use std::{
    io::{Read, Write},
    process::{Command, Stdio},
    sync::mpsc::{sync_channel, SyncSender},
    thread,
    time::{Duration, Instant},
};
use tauri::{Manager, WebviewWindow};
use watch::Alert;

#[tauri::command]
fn ready(window: WebviewWindow, data: tauri::State<'_, Value>) -> R<()> {
    if window.label() != "toast" {
        return Err("denied".into());
    }
    notice::display(&window, data["notice"].clone(), data["sound"] == true)
}
#[tauri::command]
fn dismiss(window: WebviewWindow, id: String, open: bool) {
    if open && id == "monitor" {
        if let Ok(root) = folder() {
            let _ = Command::new(root.join("ZYNGIT.exe")).spawn();
        }
    }
    window.app_handle().exit(0);
}
fn toast() -> R<()> {
    let mut buf = vec![];
    std::io::stdin()
        .take(32768)
        .read_to_end(&mut buf)
        .map_err(|_| "io")?;
    let data: Value = serde_json::from_slice(&buf).map_err(|_| "format")?;
    if data["notice"]["id"] != "monitor" || !installed() {
        return Err("invalid".into());
    }
    let mut ctx = tauri::generate_context!();
    ctx.config_mut().app.windows.retain(|w| w.label == "toast");
    for w in &mut ctx.config_mut().app.windows {
        w.url = tauri::WebviewUrl::App("agent.html".into());
    }
    tauri::Builder::default()
        .manage(data)
        .invoke_handler(tauri::generate_handler![ready, dismiss])
        .setup(|app| {
            let app = app.handle().clone();
            thread::spawn(move || {
                for _ in 0..60 {
                    thread::sleep(Duration::from_secs(1));
                    if !installed() {
                        break;
                    }
                }
                app.exit(0);
            });
            Ok(())
        })
        .run(ctx)
        .map_err(|_| "popup".into())
}
fn display(data: Value, sound: bool) -> R<()> {
    let mut proc = Command::new(std::env::current_exe().map_err(|_| "io")?)
        .arg("--toast")
        .stdin(Stdio::piped())
        .spawn()
        .map_err(|_| "io")?;
    let result = proc
        .stdin
        .take()
        .ok_or("io")?
        .write_all(json!({"notice":data,"sound":sound}).to_string().as_bytes());
    let _ = proc.wait();
    result.map_err(|_| "io".into())
}
type Job = (String, Alert);
fn delivery(store: Store, telegram: bool) -> SyncSender<Job> {
    let (tx, rx) = sync_channel::<Job>(120);
    thread::spawn(move || {
        while let Ok((user, alert)) = rx.recv() {
            let Ok(cfg) = store.settings() else { continue };
            if !installed()
                || !cfg.notices
                || !cfg
                    .accounts
                    .get(&user)
                    .is_some_and(|mute| !mute.contains(&alert.repo))
            {
                continue;
            }
            if github::vault_read(&user, false).is_err() {
                continue;
            }
            let data = alert.payload(&user, cfg.en);
            if telegram {
                let _ = telegram::run("notify", &data);
            } else {
                let _ = display(data, cfg.sound);
            }
        }
    });
    tx
}
fn poll(store: &Store, user: &str, local: &SyncSender<Job>, tg: &SyncSender<Job>) -> R<()> {
    let revision = store.revision();
    let mut cursor = store.snapshots().remove(user).unwrap_or_default();
    let mut limited = false;
    let alerts = cursor.poll(user, |op, name| {
        if limited || !installed() || !store.available() {
            return Err("stop".into());
        }
        if !matches!(
            op,
            "repos" | "followers" | "notifications" | "received" | "events" | "releases"
        ) {
            return Err("denied".into());
        }
        let result = github::call(
            user.into(),
            op.into(),
            json!({"repo":name,"all":matches!(op,"repos"|"releases"|"followers")}),
        );
        if matches!(
            result.as_ref().err().map(String::as_str),
            Some("limit" | "http401" | "token" | "network")
        ) {
            limited = true
        }
        result
    })?;
    // Only one process can commit a cursor. If the UI opened during a request it will handle the delta.
    let Some(_lock) = store.lock("desktop.lock")? else {
        return Ok(());
    };
    if !installed() {
        return Ok(());
    }
    if store.revision() != revision {
        return Ok(());
    }
    let cfg = store.settings()?;
    let Some(muted) = cfg.accounts.get(user) else {
        return Ok(());
    };
    let mut state = store.snapshots();
    if let Some(&account) = cfg.ids.get(user) {
        let mut conn = history::open(store)?;
        let now = history::now();
        let entries = alerts
            .iter()
            .enumerate()
            .map(|(index, alert)| {
                let (id, time) = if let Some((key, stamp)) = &alert.source {
                    let at = time::OffsetDateTime::parse(
                        stamp,
                        &time::format_description::well_known::Rfc3339,
                    )
                    .map(|v| (v.unix_timestamp_nanos() / 1_000_000) as i64)
                    .unwrap_or(now);
                    (key.clone(), at)
                } else {
                    (format!("agent:{now}:{index}"), now)
                };
                history::Entry {
                    id,
                    kind: alert.kind.into(),
                    repo: alert.repo.clone(),
                    body: alert.body.clone(),
                    number: alert.number,
                    time,
                }
            })
            .collect::<Vec<_>>();
        history::save(&mut conn, account, &entries, Some(&cursor)).map_err(|_| "history")?;
    }
    state.insert(user.to_owned(), cursor);
    store.write("cursors.json", &state)?;
    if cfg.notices {
        for alert in alerts {
            if !muted.contains(&alert.repo) {
                let _ = tg.try_send((user.into(), alert.clone()));
                let _ = local.try_send((user.into(), alert));
            }
        }
    }
    Ok(())
}
fn watch() -> R<()> {
    if !installed() {
        return Ok(());
    }
    let store = Store::local()?;
    let Some(_instance) = store.lock("worker.lock")? else {
        return Ok(());
    };
    let local = delivery(store.clone(), false);
    let tg = delivery(store.clone(), true);
    let test_store = store.clone();
    let test_tg = tg.clone();
    let test_local = local.clone();
    // The supervisor remains responsive even if a GitHub request is waiting on the network.
    thread::spawn(move || {
        let mut next = Instant::now();
        loop {
            if !store.available() {
                next = Instant::now();
            } else if Instant::now() >= next {
                if let Ok(cfg) = store.settings() {
                    next = Instant::now() + Duration::from_secs(75);
                    for user in cfg.accounts.keys() {
                        if !store.available() {
                            break;
                        }
                        let _ = poll(&store, user, &local, &tg);
                    }
                }
            }
            thread::sleep(Duration::from_secs(2));
        }
    });
    while installed() {
        if let Some(user) = test_store.take_test() {
            let e = Alert {
                kind: "test",
                source: None,
                repo: String::new(),
                body: "ZYNGIT".into(),
                number: None,
            };
            let _ = test_tg.try_send((user.clone(), e.clone()));
            let _ = test_local.try_send((user, e));
        }
        thread::sleep(Duration::from_secs(1))
    }
    Ok(())
}
fn main() {
    match std::env::args().nth(1).as_deref() {
        Some("--watch") => {
            let _ = watch();
        }
        Some("--toast") => {
            let _ = toast();
        }
        _ => {}
    }
}
