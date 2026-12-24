#![windows_subsystem = "windows"]
mod controller;
mod github;
mod history;
mod notice;
#[allow(dead_code)]
mod service;
mod telegram;
#[allow(dead_code)]
mod watch;
use github::R;
use serde_json::Value;
use std::{
    sync::atomic::{AtomicBool, Ordering},
    time::Duration,
};
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager, WebviewWindow,
};

use winreg::{enums::*, RegKey};
static TRAY: AtomicBool = AtomicBool::new(true);
const RUN: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";
fn main_only(w: &WebviewWindow) -> R<()> {
    if w.label() == "main" {
        Ok(())
    } else {
        Err("denied".into())
    }
}
fn show(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        if !w.is_visible().unwrap_or(true) {
            let _ = w.maximize();
        }
        let _ = w.show();
        let _ = w.unminimize();
        let _ = w.set_focus();
    }
}
#[tauri::command]
async fn activity(window: WebviewWindow, request: history::Request) -> R<Value> {
    main_only(&window)?;
    tauri::async_runtime::spawn_blocking(move || history::handle(request))
        .await
        .map_err(|_| "history")?
}
#[tauri::command]
async fn connect(window: WebviewWindow, token: String) -> R<Value> {
    main_only(&window)?;
    tauri::async_runtime::spawn_blocking(move || github::connect(token))
        .await
        .map_err(|_| "network")?
}
#[tauri::command]
async fn api(window: WebviewWindow, user: String, op: String, p: Value) -> R<Value> {
    main_only(&window)?;
    tauri::async_runtime::spawn_blocking(move || github::call(user, op, p))
        .await
        .map_err(|_| "network")?
}
#[tauri::command]
fn forget(window: WebviewWindow, user: String) -> R<()> {
    main_only(&window)?;
    github::remove(&user)
}
#[tauri::command]
fn startup(window: WebviewWindow, enabled: Option<bool>) -> R<bool> {
    main_only(&window)?;
    let key = RegKey::predef(HKEY_CURRENT_USER)
        .open_subkey_with_flags(
            RUN,
            if enabled.is_some() {
                KEY_READ | KEY_SET_VALUE
            } else {
                KEY_READ
            },
        )
        .map_err(|_| "startup")?;
    let exe = std::env::current_exe().map_err(|_| "startup")?;
    let cmd = format!("\"{}\" --tray", exe.display());
    if let Some(on) = enabled {
        if on {
            key.set_value("ZYNGIT", &cmd).map_err(|_| "startup")?
        } else if key.get_value::<String, _>("ZYNGIT").is_ok() {
            key.delete_value("ZYNGIT").map_err(|_| "startup")?
        }
    }
    Ok(key.get_value::<String, _>("ZYNGIT").ok().as_deref() == Some(&cmd))
}
fn traymenu(app: &AppHandle, en: bool) -> tauri::Result<Menu<tauri::Wry>> {
    let open = MenuItem::with_id(
        app,
        "open",
        if en {
            "Open ZYNGIT"
        } else {
            "Открыть ZYNGIT"
        },
        true,
        None::<&str>,
    )?;
    let quit = MenuItem::with_id(
        app,
        "quit",
        if en { "Exit" } else { "Выйти" },
        true,
        None::<&str>,
    )?;
    Menu::with_items(app, &[&open, &quit])
}
#[tauri::command]
async fn preferences(window: WebviewWindow, keep: bool, en: bool) -> R<()> {
    main_only(&window)?;
    TRAY.store(keep, Ordering::Relaxed);
    let app = window.app_handle();
    if let Some(t) = app.tray_by_id("zyngit") {
        let menu = traymenu(app, en).map_err(|_| "tray")?;
        t.set_menu(Some(menu)).map_err(|_| "tray")?
    }
    Ok(())
}
#[tauri::command]
fn external(window: WebviewWindow, href: String) -> R<()> {
    main_only(&window)?;
    open_link(&href)
}

fn validate_link(href: &str) -> R<url::Url> {
    if href.chars().any(char::is_control) {
        return Err("invalid".into());
    }
    let u = url::Url::parse(href).map_err(|_| "invalid")?;
    if u.scheme() != "https"
        || (u.host_str() != Some("github.com")
            && !telegram::start_link(u.as_str())
            && !matches!(
                u.as_str(),
                "https://t.me/zyngit_agent"
                    | "https://t.me/zyngit_agent?start=ru"
                    | "https://t.me/zyngit_agent?start=en"
            ))
        || !u.username().is_empty()
        || u.password().is_some()
        || u.port().is_some()
    {
        return Err("invalid".into());
    }
    Ok(u)
}

fn open_link(href: &str) -> R<()> {
    use windows_sys::Win32::UI::{Shell::ShellExecuteW, WindowsAndMessaging::SW_SHOWMAXIMIZED};
    let url = validate_link(href)?;
    let wide: Vec<u16> = url.as_str().encode_utf16().chain(Some(0)).collect();
    // The validated URL stays alive for the entire call and ends with NUL.
    let result = unsafe {
        ShellExecuteW(
            std::ptr::null_mut(),
            windows_sys::core::w!("open"),
            wide.as_ptr(),
            std::ptr::null(),
            std::ptr::null(),
            SW_SHOWMAXIMIZED,
        )
    };
    if result as isize <= 32 {
        return Err("browser".into());
    }
    Ok(())
}

#[cfg(test)]
mod link_tests {
    use super::*;
    #[test]
    fn route_links() {
        for good in [
            "https://t.me/zyngit_agent",
            "https://t.me/zyngit_agent?start=en",
            "https://t.me/zyngit_agent?start=ru",
            "https://github.com/owner/repo?tab=readme",
        ] {
            assert_eq!(validate_link(good).unwrap().as_str(), good);
        }
        for bad in [
            "file:///C:/Documents",
            "https://t.me/another_bot",
            "https://t.me/zyngit_agent?start=arbitrary",
            "https://t.me.evil.test/zyngit_agent",
            "https://github.com:444/user",
            "https://name@github.com/",
            "http://github.com",
            "https://github.com/\n",
        ] {
            assert!(validate_link(bad).is_err());
        }
    }
    #[test]
    #[ignore = "opens the system browser"]
    fn telegram_browser() {
        open_link("https://t.me/zyngit_agent?start=en").unwrap();
    }
}
#[tauri::command]
async fn popup(window: WebviewWindow, data: Value, sound: bool) -> R<()> {
    main_only(&window)?;
    notice::display(&window, data, sound)
}
#[tauri::command]
async fn bridge(window: WebviewWindow, action: String, payload: Value) -> R<Value> {
    crate::main_only(&window)?;
    tauri::async_runtime::spawn_blocking(move || telegram::run(&action, &payload))
        .await
        .map_err(|_| "tg_network")?
}
#[tauri::command]
fn dismiss(window: WebviewWindow, id: String, open: bool) {
    if window.label() != "toast" {
        return;
    }
    let _ = window.hide();
    let a = window.app_handle();
    if open {
        show(a)
    }
    let _ = a.emit_to("main", "dismissed", (id, open));
}
#[tauri::command]
fn quit(window: WebviewWindow) -> R<()> {
    main_only(&window)?;
    window.app_handle().exit(0);
    Ok(())
}
fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|a, _, _| show(a)))
        .invoke_handler(tauri::generate_handler![
            connect,
            api,
            forget,
            startup,
            preferences,
            bridge,
            controller::monitor,
            activity,
            external,
            popup,
            dismiss,
            quit
        ])
        .setup(|app| {
            let h = app.handle().clone();
            let menu = traymenu(&h, true)?;
            TrayIconBuilder::with_id("zyngit")
                .icon(app.default_window_icon().unwrap().clone())
                .tooltip("ZYNGIT")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_tray_icon_event(|t, e| {
                    if matches!(
                        e,
                        TrayIconEvent::Click {
                            button: MouseButton::Left,
                            button_state: MouseButtonState::Up,
                            ..
                        }
                    ) {
                        show(t.app_handle())
                    }
                })
                .on_menu_event(|a, e| match e.id.as_ref() {
                    "open" => show(a),
                    "quit" => a.exit(0),
                    _ => (),
                })
                .build(app)?;
            let w = app.get_webview_window("main").unwrap();
            if !std::env::args().any(|s| s == "--tray") {
                w.maximize()?;
                w.show()?;
                w.set_focus()?
            }
            std::thread::spawn(move || loop {
                std::thread::sleep(Duration::from_secs(75));
                let _ = h.emit_to("main", "tick", ());
            });
            Ok(())
        })
        .on_window_event(|w, e| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = e {
                api.prevent_close();
                if w.label() == "main" && !TRAY.load(Ordering::Relaxed) {
                    w.app_handle().exit(0)
                } else {
                    let _ = w.hide();
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("ZYNGIT initialization");
}
