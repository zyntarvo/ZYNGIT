use crate::github::R;
use serde_json::Value;
use tauri::{Emitter, Manager, WebviewWindow};
use windows_sys::Win32::Media::Audio::{PlaySoundW, SND_ASYNC, SND_MEMORY, SND_NODEFAULT};
pub fn display(window: &WebviewWindow, data: Value, sound: bool) -> R<()> {
    let w = window
        .app_handle()
        .get_webview_window("toast")
        .ok_or("window")?;
    if let Some(m) = window
        .current_monitor()
        .ok()
        .flatten()
        .or_else(|| window.primary_monitor().ok().flatten())
    {
        let a = m.work_area();
        let f = m.scale_factor();
        let x = a.position.x + a.size.width as i32 - (420. * f) as i32;
        let y = a.position.y + a.size.height as i32 - (195. * f) as i32;
        let _ = w.set_position(tauri::PhysicalPosition::new(x, y));
        let _ = w.set_size(tauri::LogicalSize::new(400., 174.));
    }
    w.emit("notice", data).map_err(|_| "window")?;
    w.show().map_err(|_| "window")?;
    if sound {
        static CHIME: &[u8] = include_bytes!("../icons/chime.wav");
        unsafe {
            PlaySoundW(
                CHIME.as_ptr().cast(),
                std::ptr::null_mut(),
                SND_MEMORY | SND_ASYNC | SND_NODEFAULT,
            );
        }
    }
    Ok(())
}
