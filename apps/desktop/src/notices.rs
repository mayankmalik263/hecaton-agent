//! Which Windows notifications to show: a new thing that waits for the user, and a team run that ended.

use std::collections::{HashMap, HashSet};

use serde_json::Value;

#[derive(Default)]
pub struct Notices {
    waiting: HashSet<String>,
    runs: HashMap<String, String>,
    started: bool,
}

#[derive(Debug, PartialEq)]
pub struct Notice {
    pub title: String,
    pub text: String,
}

fn text(value: &Value, name: &str) -> String {
    value[name].as_str().unwrap_or_default().to_owned()
}

impl Notices {
    /// Compare with the last answer of `/api/v1/now`. The first answer shows nothing: it is not news.
    pub fn read(&mut self, now: &Value) -> Vec<Notice> {
        let empty = Vec::new();
        let list = |name: &str| now[name].as_array().unwrap_or(&empty).clone();
        let mut out = Vec::new();
        let mut waiting = HashSet::new();
        for item in list("for_you") {
            let id = format!("{}:{}", text(&item, "id"), text(&item, "why"));
            if self.started && !self.waiting.contains(&id) {
                out.push(Notice { title: text(&item, "why"), text: text(&item, "title") });
            }
            waiting.insert(id);
        }
        let runs: HashMap<_, _> = list("items")
            .iter()
            .filter(|i| i["kind"] == "run")
            .map(|i| (text(i, "id"), text(i, "title")))
            .collect();
        for (id, title) in &self.runs {
            if !runs.contains_key(id) {
                out.push(Notice { title: "The team run ended".into(), text: title.clone() });
            }
        }
        self.waiting = waiting;
        self.runs = runs;
        self.started = true;
        out
    }
}

/// True when a chat or a run of Hecaton Agent works or waits. Sessions that the user opened elsewhere do not count.
pub fn has_work(now: &Value) -> bool {
    now["items"].as_array().is_some_and(|all| all.iter().any(|i| i["kind"] != "session"))
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn says_only_what_is_new() {
        let mut notices = Notices::default();
        let old = json!({ "items": [{ "kind": "run", "id": "r", "title": "Shop" }],
            "for_you": [{ "id": "c", "title": "Old", "why": "New answer" }] });
        assert!(notices.read(&old).is_empty());
        let plan = json!({ "items": [{ "kind": "run", "id": "r", "title": "Shop" }],
            "for_you": [{ "id": "c", "title": "Old", "why": "New answer" }, { "id": "r", "title": "Shop", "why": "Check the plan" }] });
        assert_eq!(notices.read(&plan), [Notice { title: "Check the plan".into(), text: "Shop".into() }]);
        assert!(notices.read(&plan).is_empty());
        let end = json!({ "items": [], "for_you": [] });
        assert_eq!(notices.read(&end), [Notice { title: "The team run ended".into(), text: "Shop".into() }]);
    }

    #[test]
    fn other_sessions_are_not_our_work() {
        assert!(!has_work(&json!({ "items": [{ "kind": "session" }] })));
        assert!(has_work(&json!({ "items": [{ "kind": "session" }, { "kind": "chat" }] })));
    }
}
