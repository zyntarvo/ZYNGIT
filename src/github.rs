use base64::{engine::general_purpose::STANDARD, Engine};
use serde_json::{json, Value as V};
use std::{sync::OnceLock, time::Duration};
use windows_sys::Win32::Security::Credentials::*;
pub type R<T> = Result<T, String>;
fn check(s: &str) -> R<&str> {
    if s.is_empty()
        || s == "."
        || s == ".."
        || !s
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b"._-".contains(&b))
    {
        Err("invalid".into())
    } else {
        Ok(s)
    }
}
fn target(user: &str) -> R<Vec<u16>> {
    Ok(
        format!("ZYNGIT/github.com/{}\0", check(user)?.to_ascii_lowercase())
            .encode_utf16()
            .collect(),
    )
}
fn read(user: &str) -> R<String> {
    vault_read(user, false)
}
pub(crate) fn vault_read(user: &str, tg: bool) -> R<String> {
    let key = if tg {
        "ZYNGIT/telegram/device\0".encode_utf16().collect()
    } else {
        target(user)?
    };
    unsafe {
        let mut ptr = std::ptr::null_mut();
        if CredReadW(key.as_ptr(), CRED_TYPE_GENERIC, 0, &mut ptr) == 0 {
            return Err("token".into());
        }
        if (*ptr).CredentialBlob.is_null() || (*ptr).CredentialBlobSize == 0 {
            CredFree(ptr.cast());
            return Err("token".into());
        }
        let s = String::from_utf8_lossy(std::slice::from_raw_parts(
            (*ptr).CredentialBlob,
            (*ptr).CredentialBlobSize as usize,
        ))
        .to_string();
        CredFree(ptr.cast());
        Ok(s)
    }
}
fn store(user: &str, token: &str) -> R<()> {
    vault_store(user, false, token)
}
pub(crate) fn vault_store(user: &str, tg: bool, token: &str) -> R<()> {
    let mut key = if tg {
        "ZYNGIT/telegram/device\0".encode_utf16().collect()
    } else {
        target(user)?
    };
    let mut name: Vec<u16> = user.encode_utf16().chain([0]).collect();
    let c = CREDENTIALW {
        Type: CRED_TYPE_GENERIC,
        TargetName: key.as_mut_ptr(),
        CredentialBlob: token.as_ptr() as *mut u8,
        CredentialBlobSize: token.len() as u32,
        Persist: CRED_PERSIST_LOCAL_MACHINE,
        UserName: name.as_mut_ptr(),
        ..Default::default()
    };
    if unsafe { CredWriteW(&c, 0) } == 0 {
        Err("vault".into())
    } else {
        Ok(())
    }
}
pub fn remove(user: &str) -> R<()> {
    vault_remove(user, false)
}
pub(crate) fn vault_remove(user: &str, tg: bool) -> R<()> {
    let key = if tg {
        "ZYNGIT/telegram/device\0".encode_utf16().collect()
    } else {
        target(user)?
    };
    if unsafe { CredDeleteW(key.as_ptr(), CRED_TYPE_GENERIC, 0) } == 0
        && std::io::Error::last_os_error().raw_os_error() != Some(1168)
    {
        return Err("vault".into());
    }
    Ok(())
}
fn agent() -> &'static ureq::Agent {
    static A: OnceLock<ureq::Agent> = OnceLock::new();
    A.get_or_init(|| {
        ureq::AgentBuilder::new()
            .redirects(0)
            .timeout(Duration::from_secs(32))
            .user_agent("ZYNGIT-desktop/0.4")
            .build()
    })
}
fn last_page(header: &str) -> Option<u64> {
    let last = header
        .split(',')
        .find(|entry| entry.contains("rel=\"last\""))?;
    let link = last.split('<').nth(1)?.split('>').next()?;
    let url = url::Url::parse(link).ok()?;
    url.query_pairs()
        .find(|(key, _)| key == "page")?
        .1
        .parse()
        .ok()
}
fn send(tok: &str, method: &str, path: &str, body: &V) -> R<(V, bool)> {
    send_with(tok, method, path, body, "application/vnd.github+json")
}
fn send_with(tok: &str, method: &str, path: &str, body: &V, accept: &str) -> R<(V, bool)> {
    let mut q = agent()
        .request(method, &format!("https://api.github.com{path}"))
        .set("Accept", accept)
        .set("X-GitHub-Api-Version", "2022-11-28");
    if !tok.is_empty() {
        q = q.set("Authorization", &format!("Bearer {tok}"))
    }
    let r = if body.is_null() {
        q.call()
    } else {
        q.send_json(body.clone())
    }
    .map_err(|e| match e {
        ureq::Error::Status(code, res) => {
            if code == 429 || res.header("X-RateLimit-Remaining") == Some("0") {
                "limit".to_owned()
            } else {
                format!("http{code}")
            }
        }
        _ => "network".into(),
    })?;
    let next = r.header("Link").is_some_and(|l| l.contains("rel=\"next\""));
    if path.ends_with("/pulls?state=open&per_page=1") {
        if let Some(count) = r.header("Link").and_then(last_page) {
            return Ok((json!(count), false));
        }
        if !next {
            let list: Vec<V> = r.into_json().map_err(|_| "format")?;
            return Ok((json!(list.len()), false));
        }
        return Ok((V::Null, false));
    }
    if r.status() == 204 {
        return Ok((V::Null, false));
    }
    if accept == "application/vnd.github.raw+json" {
        use std::io::Read;
        let mut buf = Vec::new();
        const MAX: u64 = 12 * 1024 * 1024;
        r.into_reader()
            .take(MAX + 1)
            .read_to_end(&mut buf)
            .map_err(|_| "network")?;
        if buf.len() as u64 > MAX {
            return Err("image".into());
        }
        let mime = if buf.starts_with(b"\x89PNG\r\n\x1a\n") {
            "image/png"
        } else if buf.starts_with(b"GIF8") {
            "image/gif"
        } else if buf.starts_with(&[255, 216, 255]) {
            "image/jpeg"
        } else if buf.starts_with(b"RIFF") && buf.get(8..12) == Some(b"WEBP") {
            "image/webp"
        } else if buf.get(4..12) == Some(b"ftypavif") {
            "image/avif"
        } else if std::str::from_utf8(&buf[..buf.len().min(1024)])
            .unwrap_or("")
            .contains("<svg")
        {
            "image/svg+xml"
        } else {
            return Err("image".into());
        };
        return Ok((
            json!(format!("data:{mime};base64,{}", STANDARD.encode(buf))),
            false,
        ));
    }
    if path == "/markdown" || accept == "application/vnd.github.html+json" {
        return Ok((V::String(r.into_string().map_err(|_| "format")?), false));
    }
    Ok((r.into_json().map_err(|_| "format")?, next))
}
pub fn connect(token: String) -> R<V> {
    let t = token.trim();
    if !(10..=512).contains(&t.len()) || !t.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'_')
    {
        return Err("token".into());
    }
    let (user, _) = send(t, "GET", "/user", &V::Null)?;
    let login = user["login"].as_str().ok_or("token")?;
    store(login, t)?;
    Ok(json!({"login":login,"id":user["id"],"followers":user["followers"]}))
}
fn path(s: &str) -> R<String> {
    if s.is_empty()
        || s.contains(['\\', '\0'])
        || s.split('/').any(|p| p.is_empty() || p == "." || p == "..")
    {
        return Err("invalid".into());
    }
    Ok(s.split('/').map(enc).collect::<Vec<_>>().join("/"))
}
fn enc(s: &str) -> String {
    url::form_urlencoded::byte_serialize(s.as_bytes())
        .collect::<String>()
        .replace('+', "%20")
}
fn repo(s: &str) -> R<String> {
    let (a, b) = s.split_once('/').ok_or("invalid")?;
    Ok(format!("/repos/{}/{}", check(a)?, check(b)?))
}
fn txt<'a>(p: &'a V, k: &str) -> R<&'a str> {
    p[k].as_str().ok_or_else(|| "invalid".into())
}
fn num(p: &V, k: &str) -> R<u64> {
    p[k].as_u64()
        .filter(|n| *n > 0)
        .ok_or_else(|| "invalid".into())
}
fn route(op: &str, p: &V, user: &str) -> R<(&'static str, String, V)> {
    let get = |s: String| Ok(("GET", s, V::Null));
    match op {
        "me" => return get("/user".into()),
        "repos" => {
            return get(
                "/user/repos?sort=updated&direction=desc&affiliation=owner&per_page=100".into(),
            )
        }
        "notifications" => return get("/notifications?all=true&per_page=50".into()),
        "received" => {
            return get(format!(
                "/users/{}/received_events?per_page=100",
                check(user)?
            ))
        }
        "calendar" => {
            return Ok((
                "POST",
                "/graphql".into(),
                json!({
                    "query":"query Calendar($login:String!){user(login:$login){contributionsCollection{contributionCalendar{totalContributions weeks{contributionDays{date weekday contributionCount contributionLevel}}}}}}",
                    "variables":{"login":check(txt(p,"login")?)?}
                }),
            ))
        }
        "profile" => return get(format!("/users/{}", check(txt(p, "login")?)?)),
        "publicRepos" => {
            return get(format!(
                "/users/{}/repos?type=owner&sort=updated&per_page=100",
                check(txt(p, "login")?)?
            ))
        }
        "followers" => return get("/user/followers?per_page=100".into()),

        _ => (),
    }
    let name = txt(p, "repo")?;
    let base = repo(name)?;
    if !name
        .split('/')
        .next()
        .unwrap_or("")
        .eq_ignore_ascii_case(user)
    {
        return Err("noaccess".into());
    }
    let file = || path(txt(p, "file")?);
    let number = || num(p, "number");
    let message = || txt(p, "body");
    let state = if p["state"] == "closed" {
        "closed"
    } else {
        "open"
    };
    let rf = || enc(p["branch"].as_str().unwrap_or("HEAD"));
    match op {
        "repo" => get(base),
        "commit" => {
            let sha = txt(p, "sha")?;
            if sha.len() != 40 || !sha.bytes().all(|b| b.is_ascii_hexdigit()) {
                return Err("invalid".into());
            }
            get(format!(
                "{base}/commits/{sha}?per_page=100&page={}",
                num(p, "page")?
            ))
        }
        "issuePage" => get(format!(
            "{base}/issues?state=open&per_page=100&page={}",
            num(p, "page")?
        )),
        "issues" => get(format!("{base}/issues?state={state}&per_page=100")),
        "pullCount" => get(format!("{base}/pulls?state=open&per_page=1")),
        "pulls" => get(format!("{base}/pulls?state={state}&per_page=100")),
        "issue" => get(format!("{base}/issues/{}", number()?)),
        "comments" => get(format!("{base}/issues/{}/comments?per_page=100", number()?)),
        "children" => get(format!(
            "{base}/issues/{}/sub_issues?per_page=100",
            number()?
        )),
        "reactions" => get(format!(
            "{base}/issues/{}/reactions?per_page=100",
            number()?
        )),
        "events" | "commits" | "stargazers" | "forks" | "contributors" | "branches" | "labels"
        | "releases" | "subscribers" => get(format!("{base}/{op}?per_page=100")),
        "image" => get(format!("{base}/contents/{}?ref={}", file()?, rf())),
        "readmeHtml" | "readme" => get(format!("{base}/readme?ref={}", rf())),
        "contents" => get(format!(
            "{base}/contents{}?ref={}",
            if p["file"].as_str().unwrap_or("").is_empty() {
                String::new()
            } else {
                format!("/{}", file()?)
            },
            rf()
        )),
        "markdown" => Ok((
            "POST",
            "/markdown".into(),
            json!({"mode":"gfm","context":p["repo"],"text":message()?}),
        )),
        "save" => {
            let mut data = json!({"message":txt(p,"message")?,"branch":txt(p,"branch")?,"content":STANDARD.encode(message()?.as_bytes())});
            if let Some(sha) = p["sha"].as_str().filter(|s| !s.is_empty()) {
                data["sha"] = json!(check(sha)?)
            }
            Ok(("PUT", format!("{base}/contents/{}", file()?), data))
        }
        "about" => Ok((
            "PATCH",
            base,
            json!({"description":txt(p,"description")?,"homepage":txt(p,"homepage")?}),
        )),
        "create" => Ok((
            "POST",
            format!("{base}/issues"),
            json!({"title":txt(p,"title")?,"body":message()?}),
        )),
        "update" => {
            let mut data = json!({});
            for k in ["title", "body", "state", "labels", "assignees"] {
                if !p[k].is_null() {
                    data[k] = p[k].clone()
                }
            }
            Ok(("PATCH", format!("{base}/issues/{}", number()?), data))
        }
        "comment" => Ok((
            "POST",
            format!("{base}/issues/{}/comments", number()?),
            json!({"body":message()?}),
        )),
        "editComment" => Ok((
            "PATCH",
            format!("{base}/issues/comments/{}", num(p, "id")?),
            json!({"body":message()?}),
        )),
        "react" => Ok((
            "POST",
            format!("{base}/issues/{}/reactions", number()?),
            json!({"content":txt(p,"reaction")?}),
        )),
        "attach" | "detach" => Ok((
            if op == "attach" { "POST" } else { "DELETE" },
            format!("{base}/issues/{}/sub_issues", number()?),
            json!({"sub_issue_id":num(p,"id")?}),
        )),
        _ => Err("invalid".into()),
    }
}
pub fn call(user: String, op: String, p: V) -> R<V> {
    let (method, s, data) = route(&op, &p, &user)?;
    let token = read(&user)?;
    if op == "image" || op == "readmeHtml" {
        let accept = if op == "image" {
            "application/vnd.github.raw+json"
        } else {
            "application/vnd.github.html+json"
        };
        return send_with(&token, method, &s, &data, accept).map(|x| x.0);
    }
    let (mut value, mut more) = send(&token, method, &s, &data)?;
    if op == "commit" {
        return Ok(json!({"item":value,"more":more}));
    }
    if op == "issuePage" {
        return Ok(json!({"items":value,"more":more}));
    }
    if p["all"] == true && method == "GET" && s.contains("per_page=") {
        let mut page = 1;
        while more && value.is_array() {
            page += 1;
            let (v, n) = send(&token, "GET", &format!("{s}&page={page}"), &data)?;
            value
                .as_array_mut()
                .unwrap()
                .extend_from_slice(v.as_array().ok_or("format")?);
            more = n;
        }
    }
    if matches!(op.as_str(), "readme" | "contents") && value["type"] == "file" {
        let bytes = STANDARD
            .decode(
                value["content"]
                    .as_str()
                    .unwrap_or("")
                    .replace(['\r', '\n'], ""),
            )
            .map_err(|_| "binary")?;
        if bytes.contains(&0) || value["size"].as_u64() != Some(bytes.len() as u64) {
            return Err("binary".into());
        }
        value["text"] = V::String(String::from_utf8(bytes).map_err(|_| "binary")?);
        value["content"] = V::Null;
    }
    Ok(value)
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    #[ignore = "Reads a public GitHub repository without a token"]
    fn public_read() {
        let (data, _) = send("", "GET", "/repos/octocat/Hello-World", &V::Null).unwrap();
        assert_eq!(data["name"].as_str().unwrap().to_lowercase(), "hello-world");
        let (doc, _) = send("", "GET", "/repos/octocat/Hello-World/readme", &V::Null).unwrap();
        assert!(doc["size"].as_u64().unwrap() > 0);
    }
    #[test]
    fn paths() {
        assert!(repo("org/a/b").is_err());
        assert!(path("../X").is_err());
        assert!(repo("https://bad").is_err());
        assert_eq!(path("folder/A #.md").unwrap(), "folder/A%20%23.md");
    }
    #[test]
    fn commit_details() {
        let sha = "a1".repeat(20);
        let mut request = json!({"repo":"me/demo","sha":sha,"page":2});
        let (method, path, _) = route("commit", &request, "me").unwrap();
        assert_eq!(method, "GET");
        assert_eq!(
            path,
            format!("/repos/me/demo/commits/{sha}?per_page=100&page=2")
        );
        assert!(route("commit", &request, "other").is_err());
        request["sha"] = json!("../bad");
        assert!(route("commit", &request, "me").is_err());
    }
    #[test]
    fn pagination() {
        assert_eq!(
            last_page(
                r#"<https://api.github.com/a?per_page=1&page=2>; rel="next", <https://api.github.com/a?per_page=1&page=2394>; rel="last""#
            ),
            Some(2394)
        );
        assert_eq!(last_page(""), None);
    }
    #[test]
    fn public_profiles_and_images() {
        let who = json!({"login":"contributor"});
        assert_eq!(
            route("profile", &who, "me").unwrap().1,
            "/users/contributor"
        );
        assert!(route("publicRepos", &json!({"login":"name?other"}), "me").is_err());
        assert_eq!(
            route("calendar", &who, "me").unwrap().2["variables"]["login"],
            "contributor"
        );
        let img = json!({"repo":"me/Project","file":"docs/my logo.png","branch":"fix/A"});
        assert_eq!(
            route("image", &img, "me").unwrap().1,
            "/repos/me/Project/contents/docs/my%20logo.png?ref=fix%2FA"
        );
        assert!(route("image", &img, "another").is_err());
        assert_eq!(
            route("readmeHtml", &img, "me").unwrap().1,
            "/repos/me/Project/readme?ref=fix%2FA"
        );
    }
    #[test]
    fn owned_only() {
        let (_, path, _) = route("repos", &V::Null, "alex").unwrap();
        assert!(path.contains("affiliation=owner&"));
        assert!(route("issues", &json!({"repo":"other/test"}), "alex").is_err());
        assert!(
            route("issuePage", &json!({"repo":"Alex/test","page":2}), "alex")
                .unwrap()
                .1
                .ends_with("page=2")
        );
    }
    #[test]
    fn writes() {
        let p = json!({"repo":"a/b","branch":"main","file":"README.md","body":"Hi","message":"test","sha":"abc","number":2,"id":456});
        let (m, u, v) = route("save", &p, "a").unwrap();
        assert_eq!(m, "PUT");
        assert_eq!(u, "/repos/a/b/contents/README.md");
        assert_eq!(v["sha"], "abc");
        assert_eq!(v["content"], "SGk=");
        assert_eq!(route("attach", &p, "a").unwrap().2["sub_issue_id"], 456);
        assert!(route("unknown", &p, "a").is_err());
    }
}
