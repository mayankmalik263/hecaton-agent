//! The engine: one hidden Python process with the API, the runner and the chats.

use std::{
    fs::File,
    io::{Read, Write},
    net::{Ipv4Addr, TcpListener, TcpStream},
    os::windows::process::CommandExt,
    path::PathBuf,
    process::{Child, ChildStdin, Command, Stdio},
    time::{Duration, Instant},
};

use serde_json::{Value, json};

pub const ORIGIN: &str = "http://tauri.localhost";
const CREATE_NO_WINDOW: u32 = 0x0800_0000;
/// The engine ends itself after 10 seconds, so this is enough.
const STOP_TIME: Duration = Duration::from_secs(12);

/// The folder of the program when it is a download: it has its own engine and its own Python beside it.
fn download() -> Option<PathBuf> {
    let folder = std::env::current_exe().ok()?.parent()?.to_path_buf();
    folder.join("python/python.exe").is_file().then_some(folder)
}

/// The folder with the engine: the download, or else the project folder where this program was built.
pub fn home() -> PathBuf {
    match std::env::var_os("AGENT_FLEET_HOME") {
        Some(folder) => folder.into(),
        None => download().unwrap_or_else(|| PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../..")),
    }
}

/// A download keeps its data in the user's own folder, so a new version finds it again.
fn user_data() -> PathBuf {
    PathBuf::from(std::env::var_os("LOCALAPPDATA").unwrap_or_default()).join("Hecaton Agent")
}

pub struct Engine {
    pub port: u16,
    pub key: String,
    running: Option<(Child, ChildStdin)>,
}

impl Engine {
    /// A free port and a new secret key. Both stay the same until the app quits.
    pub fn new() -> std::io::Result<Self> {
        let port = TcpListener::bind((Ipv4Addr::LOCALHOST, 0))?.local_addr()?.port();
        let mut bytes = [0u8; 32];
        getrandom::fill(&mut bytes).map_err(std::io::Error::other)?;
        let key = bytes.iter().map(|b| format!("{b:02x}")).collect();
        Ok(Self { port, key, running: None })
    }

    pub fn start(&mut self) -> std::io::Result<()> {
        if self.alive() {
            return Ok(());
        }
        let home = home();
        let backend = home.join("apps/backend");
        let download = download().is_some();
        let data = if download { user_data() } else { home.join("data") };
        std::fs::create_dir_all(&data)?;
        let log = File::create(data.join("engine.log"))?;
        let python = if download { home.join("python/python.exe") } else { backend.join(".venv/Scripts/python.exe") };
        let mut command = Command::new(python);
        if download {
            let database = format!("sqlite:///{}/agent_fleet.sqlite3", data.display()).replace('\\', "/");
            for (name, value) in [
                ("AGENT_FLEET_DATA_DIR", data.as_os_str().to_owned()),
                ("AGENT_FLEET_DATABASE_URL", database.into()),
                ("AGENT_FLEET_LOCAL_CODING", "true".into()),
            ] {
                if std::env::var_os(name).is_none() {
                    command.env(name, value);
                }
            }
        }
        let mut child = command
            .args(["-m", "agent_fleet.desktop"])
            .current_dir(&backend)
            .env("PYTHONUTF8", "1")
            .stdin(Stdio::piped())
            .stdout(log.try_clone()?)
            .stderr(log)
            .creation_flags(CREATE_NO_WINDOW)
            .spawn()?;
        let mut input = child.stdin.take().expect("the input is a pipe");
        writeln!(input, "{}", json!({ "port": self.port, "key": self.key, "origin": ORIGIN }))?;
        self.running = Some((child, input));
        Ok(())
    }

    pub fn alive(&mut self) -> bool {
        self.running.as_mut().is_some_and(|(child, _)| matches!(child.try_wait(), Ok(None)))
    }

    /// True when it ended and nobody asked it to.
    pub fn crashed(&mut self) -> bool {
        self.running.is_some() && !self.alive()
    }

    /// Close its input and wait: it stops its agents and ends. All processes that it started end with it.
    pub fn stop(&mut self) {
        let Some((mut child, input)) = self.running.take() else { return };
        drop(input);
        let until = Instant::now() + STOP_TIME;
        while Instant::now() < until {
            if !matches!(child.try_wait(), Ok(None)) {
                return;
            }
            std::thread::sleep(Duration::from_millis(50));
        }
        let _ = child.kill();
    }
}

/// Read one answer of the engine.
pub fn get(port: u16, key: &str, path: &str) -> Option<Value> {
    let address = (Ipv4Addr::LOCALHOST, port).into();
    let mut stream = TcpStream::connect_timeout(&address, Duration::from_secs(1)).ok()?;
    stream.set_read_timeout(Some(Duration::from_secs(10))).ok()?;
    // HTTP/1.0: the answer is one piece and the connection closes after it.
    write!(stream, "GET {path} HTTP/1.0\r\nHost: 127.0.0.1\r\nAuthorization: Bearer {key}\r\n\r\n").ok()?;
    let mut text = String::new();
    stream.read_to_string(&mut text).ok()?;
    let (head, body) = text.split_once("\r\n\r\n")?;
    if !head.lines().next()?.contains(" 200 ") {
        return None;
    }
    serde_json::from_str(body).ok()
}
