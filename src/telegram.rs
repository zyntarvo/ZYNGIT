use crate::github::{vault_read, vault_remove, vault_store, R};
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use serde_json::{json, Value};
use std::sync::Mutex;
use std::time::Duration;
use tauri::WebviewWindow;

// The browser only sees an opaque one-time ticket. Keep device credentials in Rust.
#[derive(Default)]
struct Pending {
    auto: Option<String>,
    manual: Option<String>,
}
static PENDING: Mutex<Pending> = Mutex::new(Pending {
    auto: None,
    manual: None,
});
const BOT: &str = "https://t.me/zyngit_agent?start=";

pub fn start_link(url: &str) -> bool {
    url.strip_prefix(BOT)
        .and_then(|s| s.strip_prefix("ru_").or_else(|| s.strip_prefix("en_")))
        .is_some_and(|s| {
            s.len() == 32
                && s.bytes()
                    .all(|c| c.is_ascii_alphanumeric() || matches!(c, b'-' | b'_'))
        })
}

fn new_key() -> R<String> {
    let mut buf = [0u8; 32];
    getrandom::fill(&mut buf).map_err(|_| "vault")?;
    Ok(URL_SAFE_NO_PAD.encode(buf))
}

fn normalize(raw: &str) -> R<String> {
    let code: String = raw
        .chars()
        .filter(|c| !c.is_whitespace() && !matches!(c, '-' | '\u{200b}' | '\u{feff}'))
        .collect();
    if code.len() != 16 || !code.bytes().all(|b| b.is_ascii_hexdigit()) {
        return Err("tg_format".into());
    }
    Ok(code.to_ascii_uppercase())
}

fn request(action: &str, key: &str, body: &Value) -> R<Value> {
    let client = ureq::AgentBuilder::new()
        .user_agent("ZYNGIT-Desktop/0.4.3")
        .timeout(Duration::from_secs(14))
        .redirects(0)
        .build();
    let endpoint = format!("https://zyngit.securetester.online/v1/{action}");
    let result = if action == "health" {
        client.get(&endpoint).call()
    } else {
        let mut req = client.post(&endpoint);
        if !key.is_empty() {
            req = req.set("Authorization", &format!("Bearer {key}"))
        }
        req.send_json(body.clone())
    };
    let res = result.map_err(|e| match e {
        ureq::Error::Status(401, _) if action == "redeem" => "tg_code",
        ureq::Error::Status(409, _) => "tg_used",
        ureq::Error::Status(410, _) => "tg_expired",
        ureq::Error::Status(401, _) => "tg_revoked",
        ureq::Error::Status(429, _) => "tg_rate",
        _ => "tg_network",
    })?;
    res.into_json().map_err(|_| "tg_network".into())
}
fn info(v: &Value) -> Value {
    json!({"label":v["label"],"active":v["active"]==true})
}
fn run(action: &str, p: &Value) -> R<Value> {
    let device = "telegram";
    let read = || -> R<Value> {
        serde_json::from_str(&vault_read(device, true)?).map_err(|_| "vault".into())
    };
    if action == "status" {
        return Ok(read().map(|v| info(&v)).unwrap_or(Value::Null));
    }
    if matches!(action, "begin" | "check" | "pair") {
        let mut pending = PENDING.lock().map_err(|_| "vault")?;
        if let Ok(saved) = read() {
            return Ok(info(&saved));
        }
        if action == "begin" {
            let key = new_key()?;
            let lang = if p["lang"] == "ru" { "ru" } else { "en" };
            let data = request("begin", &key, &json!({"lang":lang}))?;
            let ticket = data["ticket"].as_str().ok_or("tg_network")?;
            let href = format!("{BOT}{ticket}");
            if !start_link(&href) {
                return Err("tg_network".into());
            }
            pending.auto = Some(key);
            return Ok(json!({"href":href}));
        }
        let (key, res) = if action == "check" {
            let key = pending.auto.as_deref().ok_or("tg_expired")?;
            let data = request("check", key, &json!({}))?;
            if data["pending"] == true {
                return Ok(Value::Null);
            }
            (key, data)
        } else {
            let code = normalize(p["code"].as_str().ok_or("tg_format")?)?;
            if pending.manual.is_none() {
                pending.manual = Some(new_key()?);
            }
            let key = pending.manual.as_deref().ok_or("vault")?;
            // The relay accepts a retry only for the same device, including a lost first response.
            let body = json!({"code":code});
            let data = request("redeem", key, &body).or_else(|e| {
                if e == "tg_network" {
                    request("redeem", key, &body)
                } else {
                    Err(e)
                }
            })?;
            (key, data)
        };
        let label = res["label"].as_str().ok_or("tg_network")?;
        let link = json!({"key":key,"active":action=="check","label":label});
        vault_store(device, true, &link.to_string())?;
        *pending = Pending::default();
        return Ok(info(&link));
    }
    let mut link = read().map_err(|_| "tg_revoked")?;
    let key = link["key"].as_str().ok_or("tg_revoked")?;
    match action {
        "activate" | "pause" => {
            link["active"] = json!(action == "activate");
            vault_store(device, true, &link.to_string())?;
            Ok(info(&link))
        }
        "unlink" => {
            let result = request("unlink", key, &json!({}));
            vault_remove(device, true)?;
            if result.is_err() && result.as_ref().err().map(String::as_str) != Some("tg_revoked") {
                return Err("tg_offline".into());
            }
            Ok(Value::Null)
        }
        "notify" => {
            if link["active"] != true {
                return Ok(Value::Null);
            }
            let data = json!({"who":p["who"],"title":p["title"],"text":p["text"].as_str().unwrap_or("").chars().take(1200).collect::<String>()});
            if let Err(e) = request("notify", key, &data) {
                if e == "tg_revoked" && read().is_ok_and(|l| l["key"] == key) {
                    let _ = vault_remove(device, true);
                }
                return Err(e);
            }
            Ok(Value::Null)
        }
        _ => Err("invalid".into()),
    }
}
#[tauri::command]
pub async fn bridge(window: WebviewWindow, action: String, payload: Value) -> R<Value> {
    crate::main_only(&window)?;
    tauri::async_runtime::spawn_blocking(move || run(&action, &payload))
        .await
        .map_err(|_| "tg_network")?
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn validate_pairing() {
        let key = new_key().unwrap();
        assert_eq!(key.len(), 43);
        let href = format!("{BOT}en_{}", &key[..32]);
        assert!(crate::validate_link(&href).is_ok());
        for bad in [
            format!("{href}&another=value"),
            format!("{href}#fragment"),
            format!("{BOT}ru_123"),
        ] {
            assert!(crate::validate_link(&bad).is_err());
        }
        assert_eq!(
            normalize(" aabb-CCDD\u{200b} 11223344\n").unwrap(),
            "AABBCCDD11223344"
        );
        assert!(normalize("short").is_err());
    }
    #[test]
    #[ignore = "Live handshake without a chat"]
    fn handshake() {
        let key = new_key().unwrap();
        let res = request("begin", &key, &json!({"lang":"en"})).unwrap();
        assert!(start_link(&format!(
            "{BOT}{}",
            res["ticket"].as_str().unwrap()
        )));
        assert_eq!(request("check", &key, &json!({})).unwrap()["pending"], true);
    }
    #[test]
    #[ignore = "Live relay health, no chat messages"]
    fn reach_relay() {
        assert_eq!(request("health", "", &Value::Null).unwrap()["ready"], true);
        assert_eq!(
            request("notify", "unregistered-device", &json!({})).unwrap_err(),
            "tg_revoked"
        );
    }
}
