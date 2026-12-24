//! Per-account history shared by the desktop and the notification agent.
//! Only the activity fields displayed in the feed and the polling cursor are accepted.
use crate::{github::R, service::Store, watch::Checkpoint};
use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

#[derive(Serialize, Deserialize, Debug)]
pub struct Entry {
    pub id: String,
    #[serde(rename = "type")]
    pub kind: String,
    pub repo: String,
    pub body: String,
    pub number: Option<u64>,
    pub time: i64,
}
pub fn now() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as i64
}
pub fn open(store: &Store) -> R<Connection> {
    std::fs::create_dir_all(&store.0).map_err(|_| "history")?;
    let conn = Connection::open(store.0.join("activity.sqlite3")).map_err(|_| "history")?;
    conn.busy_timeout(Duration::from_secs(5))
        .map_err(|_| "history")?;
    conn.execute_batch(
        "
        PRAGMA secure_delete=ON;
        CREATE TABLE IF NOT EXISTS entries(
          seq INTEGER PRIMARY KEY AUTOINCREMENT, account INTEGER NOT NULL, event TEXT NOT NULL,
          stamp INTEGER NOT NULL, data TEXT NOT NULL, UNIQUE(account,event));
        CREATE INDEX IF NOT EXISTS timeline ON entries(account,stamp DESC,seq DESC);
        CREATE TABLE IF NOT EXISTS progress(
          account INTEGER PRIMARY KEY, cutoff INTEGER NOT NULL DEFAULT 0, cursor TEXT);
    ",
    )
    .map_err(|_| "history")?;
    Ok(conn)
}
fn state(conn: &Connection, account: u64) -> rusqlite::Result<(i64, Option<String>)> {
    Ok(conn
        .query_row(
            "SELECT cutoff,cursor FROM progress WHERE account=?1",
            [account],
            |r| Ok((r.get(0)?, r.get(1)?)),
        )
        .optional()?
        .unwrap_or_default())
}
pub fn save(
    conn: &mut Connection,
    account: u64,
    rows: &[Entry],
    cursor: Option<&Checkpoint>,
) -> rusqlite::Result<()> {
    let tx = conn.transaction()?;
    let (cutoff, _) = state(&tx, account)?;
    {
        let mut stmt=tx.prepare_cached("INSERT INTO entries(account,event,stamp,data) VALUES (?1,?2,?3,?4) ON CONFLICT(account,event) DO NOTHING")?;
        for row in rows {
            if row.time <= cutoff {
                continue;
            }
            let data = serde_json::to_string(row)
                .map_err(|e| rusqlite::Error::ToSqlConversionFailure(Box::new(e)))?;
            stmt.execute(params![account, row.id, row.time, data])?;
        }
    }
    if let Some(cursor) = cursor {
        tx.execute("INSERT INTO progress(account,cursor) VALUES (?1,?2) ON CONFLICT(account) DO UPDATE SET cursor=excluded.cursor",
            params![account,json!(cursor).to_string()])?;
    }
    tx.commit()
}
fn load(conn: &Connection, account: u64, before: Option<(i64, i64)>) -> rusqlite::Result<Value> {
    let first = before.is_none();
    let (cutoff, raw) = state(conn, account)?;
    let archived: bool = first
        && cutoff > 0
        && conn.query_row(
            "SELECT EXISTS(SELECT 1 FROM entries WHERE account=?1 AND stamp<=?2)",
            params![account, cutoff],
            |r| r.get(0),
        )?;
    let (stamp, seq) = before.unwrap_or((i64::MAX, i64::MAX));
    let mut q = conn.prepare(
        "SELECT data,stamp,seq FROM entries WHERE account=?1 AND (stamp,seq)<(?2,?3) AND stamp>?4
        ORDER BY stamp DESC,seq DESC LIMIT 101",
    )?;
    let mut rows = q.query(params![account, stamp, seq, cutoff])?;
    let mut page = vec![];
    let mut next = None;
    let mut last = (0i64, 0i64);
    while let Some(row) = rows.next()? {
        if page.len() == 100 {
            next = Some(last);
            break;
        }
        last = (row.get(1)?, row.get(2)?);
        let raw: String = row.get(0)?;
        if let Ok(item) = serde_json::from_str::<Entry>(&raw) {
            page.push(item)
        }
    }
    let checkpoint = raw
        .filter(|_| first)
        .and_then(|x| serde_json::from_str::<Checkpoint>(&x).ok());
    Ok(json!({"rows":page,"next":next,"archived":archived,"cutoff":cutoff,"checkpoint":checkpoint}))
}
fn clear(conn: &mut Connection, accounts: &[u64]) -> rusqlite::Result<Value> {
    let tx = conn.transaction()?;
    let cutoff = now();
    for account in accounts {
        // Visibility boundary only. Keep rows and the polling cursor across repeated clears.
        tx.execute("INSERT INTO progress(account,cutoff) VALUES (?1,?2) ON CONFLICT(account) DO UPDATE SET cutoff=excluded.cutoff",params![account,cutoff])?;
    }
    tx.commit()?;
    Ok(json!(cutoff))
}
fn restore(conn: &mut Connection, accounts: &[u64]) -> rusqlite::Result<Value> {
    let tx = conn.transaction()?;
    for account in accounts {
        tx.execute("UPDATE progress SET cutoff=0 WHERE account=?1", [account])?;
    }
    tx.commit()?;
    Ok(json!(true))
}

#[derive(Deserialize)]
pub struct Request {
    action: String,
    #[serde(default)]
    accounts: Vec<u64>,
    #[serde(default)]
    rows: Vec<Entry>,
    before: Option<(i64, i64)>,
    checkpoint: Option<Checkpoint>,
}
pub fn handle(req: Request) -> R<Value> {
    let mut conn = open(&Store::local()?)?;
    let account = *req.accounts.first().ok_or("history")?;
    match req.action.as_str() {
        "load" => load(&conn, account, req.before),
        "save" => save(&mut conn, account, &req.rows, req.checkpoint.as_ref()).map(|_| Value::Null),
        "clear" => clear(&mut conn, &req.accounts),
        "restore" => restore(&mut conn, &req.accounts),
        _ => return Err("invalid".into()),
    }
    .map_err(|_| "history".into())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn reopen_page_clear_and_replay() {
        let store = Store(std::env::temp_dir().join(format!(
            "zyngit-history-{}-{}",
            std::process::id(),
            now()
        )));
        let mut conn = open(&store).unwrap();
        let make = |i, time| Entry {
            id: format!("github-{i}"),
            kind: "star".into(),
            repo: "owner/repo".into(),
            body: "test".into(),
            number: None,
            time,
        };
        let sample: Vec<_> = (0..320).map(|i| make(i, 100)).collect();
        for id in [1, 1, 2] {
            save(&mut conn, id, &sample, Some(&Checkpoint::default())).unwrap()
        }
        drop(conn);
        let mut conn = open(&store).unwrap();
        let mut cursor = None;
        let mut all = Vec::new();
        loop {
            let result = load(&conn, 1, cursor).unwrap();
            all.extend(
                result["rows"]
                    .as_array()
                    .unwrap()
                    .iter()
                    .map(|r| r["id"].to_string()),
            );
            cursor = serde_json::from_value(result["next"].clone()).unwrap();
            if cursor.is_none() {
                break;
            }
        }
        all.sort();
        all.dedup();
        assert_eq!(all.len(), 320);
        let cutoff = clear(&mut conn, &[1]).unwrap().as_i64().unwrap();
        save(&mut conn, 1, &sample, None).unwrap();
        let result = load(&conn, 1, None).unwrap();
        assert!(result["checkpoint"].is_object());
        assert_eq!(result["rows"], json!([]));
        assert_eq!(
            load(&conn, 2, None).unwrap()["rows"]
                .as_array()
                .unwrap()
                .len(),
            100
        );
        save(&mut conn, 1, &[make(321, cutoff + 1)], None).unwrap();
        assert_eq!(load(&conn, 1, None).unwrap()["rows"][0]["id"], "github-321");
        assert_eq!(result["archived"], true);
        std::thread::sleep(Duration::from_millis(4));
        clear(&mut conn, &[1, 2]).unwrap();
        drop(conn);
        let mut conn = open(&store).unwrap();
        restore(&mut conn, &[1]).unwrap();
        let visible = load(&conn, 1, None).unwrap();
        assert_eq!(visible["rows"][0]["id"], "github-321");
        assert_eq!(visible["archived"], false);
        assert!(visible["checkpoint"].is_object());
        assert_eq!(load(&conn, 2, None).unwrap()["rows"], json!([]));
        restore(&mut conn, &[1, 2]).unwrap();
        let mut total = 0;
        loop {
            let page = load(&conn, 1, cursor).unwrap();
            total += page["rows"].as_array().unwrap().len();
            cursor = serde_json::from_value(page["next"].clone()).unwrap();
            if cursor.is_none() {
                break;
            }
        }
        assert_eq!(total, 321);
        assert_eq!(
            load(&conn, 2, None).unwrap()["rows"]
                .as_array()
                .unwrap()
                .len(),
            100
        );
        drop(conn);
        std::fs::remove_file(store.0.join("activity.sqlite3")).unwrap();
        std::fs::remove_dir(store.0).unwrap();
    }
}
