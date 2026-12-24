//! The agent only needs counters and event IDs. Never store tokens, issue text or the activity feed.
use crate::github::R;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::{HashMap, HashSet};

#[derive(Clone, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct Repo {
    pub stars: u64,
    pub forks: u64,
    pub pushed: String,
    pub downloads: Option<u64>,
    pub version: Option<String>,
}
#[derive(Clone, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct Checkpoint {
    pub repos: HashMap<String, Repo>,
    pub sources: HashMap<String, Vec<String>>,
    pub seen: Vec<String>,
    pub cursor: usize,
    pub event_cursor: usize,
    pub round: usize,
}
#[derive(Clone, Default, Serialize, Deserialize)]
pub struct Settings {
    pub en: bool,
    pub sound: bool,
    pub notices: bool,
    pub accounts: HashMap<String, Vec<String>>,
    #[serde(default)]
    pub ids: HashMap<String, u64>,
}
#[derive(Debug, Clone)]
pub struct Alert {
    pub kind: &'static str,
    pub repo: String,
    pub body: String,
    pub number: Option<u64>,
    pub source: Option<(String, String)>,
}
impl Alert {
    fn new(kind: &'static str, repo: &str, body: String, number: Option<u64>) -> Self {
        Self {
            kind,
            source: None,
            repo: repo.to_owned(),
            body,
            number,
        }
    }
    fn origin(mut self, key: String, stamp: &Value) -> Self {
        self.source = Some((key, text(stamp).to_owned()));
        self
    }
    pub fn payload(&self, user: &str, en: bool) -> Value {
        let (icon, color, title, ru) = match self.kind {
            "test" => (
                "BellRing",
                "primary",
                "Notification service test",
                "Проверка сервиса уведомлений",
            ),
            "star" => ("Star", "gold", "New star", "Новая звезда"),
            "fork" => ("GitFork", "violet", "New fork", "Новый форк"),
            "push" => (
                "GitCommitHorizontal",
                "primary",
                "New commits",
                "Новые коммиты",
            ),
            "release" => ("Tag", "primary", "Release", "Релиз"),
            "download" => (
                "Download",
                "sky",
                "Release downloads",
                "Скачивания файлов релиза",
            ),
            "follow" => ("UserPlus", "green", "New follower", "Новый подписчик"),
            "issue" => ("CircleDot", "green", "Issue", "Задача"),
            "comment" => ("MessageSquareText", "sky", "Comment", "Комментарий"),
            "pr" => ("GitPullRequest", "violet", "Pull request", "Pull request"),
            _ => ("Activity", "primary", "Update", "Изменения"),
        };
        let name = self.repo.rsplit('/').next().unwrap_or_default();
        let text = [self.body.as_str(), name]
            .into_iter()
            .filter(|s| !s.is_empty())
            .collect::<Vec<_>>()
            .join(" · ");
        json!({"id":"monitor","icon":icon,"color":color,"en":en,"who":format!("@{user}"),
            "title":if en{title}else{ru},"text":text,"repo":self.repo,"number":self.number,"type":self.kind})
    }
}

fn text(v: &Value) -> &str {
    v.as_str().unwrap_or_default()
}
fn items(v: &Value) -> R<&[Value]> {
    v.as_array()
        .map(Vec::as_slice)
        .ok_or_else(|| "format".into())
}
fn key(v: &Value) -> String {
    v.as_str()
        .map(str::to_owned)
        .unwrap_or_else(|| v.to_string())
}
fn fresh(old: &mut HashMap<String, Vec<String>>, name: &str, ids: Vec<String>) -> HashSet<String> {
    let prior = old.insert(name.into(), ids.clone());
    let Some(prior) = prior else {
        return HashSet::new();
    };
    let mut all: HashSet<_> = prior.iter().cloned().collect();
    let mut history = prior;
    let mut added = HashSet::new();
    for id in ids {
        if all.insert(id.clone()) {
            added.insert(id.clone());
            history.push(id)
        }
    }
    if name != "followers" {
        history.drain(..history.len().saturating_sub(500));
        old.insert(name.into(), history);
    }
    added
}
impl Checkpoint {
    pub fn poll(
        &mut self,
        user: &str,
        mut get: impl FnMut(&str, &str) -> R<Value>,
    ) -> R<Vec<Alert>> {
        let rows = get("repos", "")?;
        let mut alerts = vec![];
        let mut names = vec![];
        for r in items(&rows)? {
            let name = text(&r["full_name"]);
            if !text(&r["owner"]["login"]).eq_ignore_ascii_case(user)
                || !name
                    .split_once('/')
                    .is_some_and(|(owner, _)| owner.eq_ignore_ascii_case(user))
            {
                continue;
            }
            names.push(name.to_string());
            let stars = r["stargazers_count"].as_u64().unwrap_or(0);
            let forks = r["forks_count"].as_u64().unwrap_or(0);
            let pushed = text(&r["pushed_at"]).to_string();
            if let Some(old) = self.repos.get(name) {
                for (kind, delta) in [
                    ("star", stars.saturating_sub(old.stars)),
                    ("fork", forks.saturating_sub(old.forks)),
                ] {
                    if delta > 0 {
                        alerts.push(Alert::new(kind, name, format!("+{delta}"), None))
                    }
                }
                if !pushed.is_empty() && old.pushed != pushed {
                    alerts.push(Alert::new(
                        "push",
                        name,
                        text(&r["default_branch"]).into(),
                        None,
                    ))
                }
            }
            let row = self.repos.entry(name.to_owned()).or_default();
            row.stars = stars;
            row.forks = forks;
            row.pushed = pushed;
        }
        let owned: HashSet<_> = names.iter().cloned().collect();
        self.repos.retain(|n, _| owned.contains(n));
        self.sources
            .retain(|k, _| k.strip_prefix("repo:").is_none_or(|n| owned.contains(n)));
        if let Ok(f) = get("followers", "") {
            let people = items(&f)?;
            let added = fresh(
                &mut self.sources,
                "followers",
                people.iter().map(|p| key(&p["id"])).collect(),
            );
            for p in people {
                if added.contains(&key(&p["id"])) {
                    alerts.push(Alert::new(
                        "follow",
                        "",
                        format!("@{}", text(&p["login"])),
                        None,
                    ))
                }
            }
        }
        let n = names.len();
        let mut covered = HashSet::new();
        let mut seen: HashSet<_> = self.seen.iter().cloned().collect();
        for i in 0..=n.min(12) {
            let (op, repo, source) = if i == 0 {
                ("received", "", "received".to_owned())
            } else {
                let name = &names[self.event_cursor % n];
                self.event_cursor = (self.event_cursor + 1) % n;
                ("events", name.as_str(), format!("repo:{name}"))
            };
            let Ok(data) = get(op, repo) else { continue };
            let events = items(&data)?;
            let added = fresh(
                &mut self.sources,
                &source,
                events.iter().rev().map(|e| key(&e["id"])).collect(),
            );
            for e in events.iter().rev() {
                let id = key(&e["id"]);
                if !seen.insert(id.clone()) {
                    continue;
                }
                self.seen.push(id.clone());
                let name = text(&e["repo"]["name"]);
                if !added.contains(&id) || !owned.contains(name) {
                    continue;
                }
                let kind = match text(&e["type"]) {
                    "WatchEvent" | "ForkEvent" | "ReleaseEvent" | "PushEvent" => continue,
                    "PullRequestEvent" => "pr",
                    "IssuesEvent" => "issue",
                    "IssueCommentEvent"
                    | "CommitCommentEvent"
                    | "PullRequestReviewCommentEvent" => "comment",
                    _ => "update",
                };
                let p = &e["payload"];
                let number = [
                    &p["issue"]["number"],
                    &p["pull_request"]["number"],
                    &p["number"],
                ]
                .into_iter()
                .find_map(Value::as_u64);
                if number.is_some() {
                    covered.insert((name.to_string(), number));
                }
                let label = number.map(|x| format!(" · #{x}")).unwrap_or_default();
                alerts.push(
                    Alert::new(
                        kind,
                        name,
                        format!("@{}{label}", text(&e["actor"]["login"])),
                        number,
                    )
                    .origin(format!("event:{id}"), &e["created_at"]),
                );
            }
        }
        self.seen.drain(..self.seen.len().saturating_sub(4000));
        if let Ok(data) = get("notifications", "") {
            let notes = items(&data)?;
            let id = |v: &Value| format!("{}@{}", key(&v["id"]), text(&v["updated_at"]));
            let added = fresh(
                &mut self.sources,
                "notes",
                notes.iter().rev().map(id).collect(),
            );
            for note in notes.iter().rev() {
                let name = text(&note["repository"]["full_name"]);
                let subject = &note["subject"];
                let number = text(&subject["url"])
                    .rsplit('/')
                    .next()
                    .and_then(|x| x.parse().ok());
                if !added.contains(&id(note))
                    || !owned.contains(name)
                    || covered.contains(&(name.into(), number))
                {
                    continue;
                }
                let kind = match text(&subject["type"]) {
                    "Release" => continue,
                    "PullRequest" => "pr",
                    "Issue" if !subject["latest_comment_url"].is_null() => "comment",
                    "Issue" => "issue",
                    _ => "update",
                };
                alerts.push(
                    Alert::new(kind, name, text(&subject["title"]).into(), number)
                        .origin(format!("note:{}", id(note)), &note["updated_at"]),
                )
            }
        }
        let batch = if n <= 30 {
            if self.round % 3 == 0 {
                n
            } else {
                0
            }
        } else {
            25
        };
        self.round = self.round.wrapping_add(1);
        for _ in 0..batch {
            let name = &names[self.cursor % n];
            self.cursor = (self.cursor + 1) % n;
            let Ok(data) = get("releases", name) else {
                continue;
            };
            let releases = items(&data)?;
            let count = releases
                .iter()
                .filter_map(|v| v["assets"].as_array())
                .flatten()
                .filter_map(|a| a["download_count"].as_u64())
                .sum::<u64>();
            let version = releases
                .first()
                .and_then(|v| v["tag_name"].as_str())
                .map(str::to_owned);
            let row = self.repos.get_mut(name).unwrap();
            if let Some(old) = row.downloads {
                if count > old {
                    alerts.push(Alert::new(
                        "download",
                        name,
                        format!("+{}", count - old),
                        None,
                    ))
                }
                if version != row.version {
                    if let Some(tag) = &version {
                        alerts.push(Alert::new("release", name, tag.clone(), None))
                    }
                }
            }
            row.downloads = Some(count);
            row.version = version;
        }
        Ok(alerts)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn fixture(kind: &str, updated: bool) -> R<Value> {
        let v = if updated { 2 } else { 1 };
        Ok(match kind {
            "repos" => {
                json!([{"full_name":"sam/book","owner":{"login":"sam"},"stargazers_count":v,"forks_count":v,"pushed_at":v.to_string(),"default_branch":"main"},
             {"full_name":"other/tool","owner":{"login":"other"},"stargazers_count":v}])
            }
            "followers" if updated => json!([{"id":2,"login":"new"}]),
            "received" | "events" if updated => {
                json!([{"id":12,"repo":{"name":"sam/book"},"actor":{"login":"ted"},"type":"IssuesEvent","payload":{"issue":{"number":2}}}])
            }
            "notifications" if updated => {
                json!([{"id":3,"updated_at":"now","repository":{"full_name":"sam/book"},"subject":{"url":"https://api.github.com/repos/sam/book/issues/2","type":"Issue","title":"private"}},
            {"id":4,"updated_at":"now","repository":{"full_name":"sam/book"},"subject":{"url":"https://api.github.com/repos/sam/book/issues/3","type":"Issue","title":"private","latest_comment_url":"comment"}}])
            }
            "releases" => json!([{"tag_name":v.to_string(),"assets":[{"download_count":v}]}]),
            _ => json!([]),
        })
    }
    #[test]
    fn handoff() {
        let mut s = Checkpoint::default();
        assert!(s.poll("sam", |k, _| fixture(k, false)).unwrap().is_empty());
        assert_eq!(s.repos.len(), 1);
        s.round = 3;
        let mut s: Checkpoint = serde_json::from_value(json!(s)).unwrap();
        let alerts = s.poll("sam", |k, _| fixture(k, true)).unwrap();
        assert_eq!(
            alerts.iter().map(|a| a.kind).collect::<Vec<_>>(),
            ["star", "fork", "push", "follow", "issue", "comment", "download", "release"]
        );
        assert_eq!(alerts[0].payload("sam", true)["title"], "New star");
        assert_eq!(alerts[0].payload("sam", false)["title"], "Новая звезда");
        assert!(!json!(s).to_string().contains("private"));
        let mut s: Checkpoint = serde_json::from_value(json!(s)).unwrap();
        assert!(s.poll("sam", |k, _| fixture(k, true)).unwrap().is_empty());
    }
    #[test]
    fn cold_start_and_outage() {
        let mut s = Checkpoint::default();
        assert!(s.poll("sam", |k, _| fixture(k, true)).unwrap().is_empty());
        let before = json!(s);
        assert!(s.poll("sam", |_, _| Err("network".into())).is_err());
        assert_eq!(before, json!(s));
    }
}
