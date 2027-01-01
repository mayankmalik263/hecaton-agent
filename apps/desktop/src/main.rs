//! Hecaton Agent for Windows: the window, the icon near the clock, the notifications and the life of the engine.
#![windows_subsystem = "windows"]

mod engine;
mod notices;

use std::{
    process::Command,
    sync::Mutex,
    time::{Duration, Instant},
};

use engine::Engine;
use notices::{Notices, has_work};
use tauri::{
    AppHandle, Manager, Url, WebviewUrl, WebviewWindow, WebviewWindowBuilder, WindowEvent,
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    webview::{Color, NewWindowResponse},
};
use tauri_winrt_notification::Toast;

const APP_ID: &str = "AgentFleet.Desktop";
const LOOK_EVERY: Duration = Duration::from_secs(2);
/// With the window closed and no work, the engine stops after this time. That frees its memory.
const IDLE_STOP: Duration = Duration::from_secs(60);
const MAX_RESTARTS: u32 = 3;

struct State {
    engine: Mutex<Engine>,
    told_closed: Mutex<bool>,
}

fn main_window(app: &AppHandle) -> Option<WebviewWindow> {
    app.get_webview_window("main")
}

fn show(app: &AppHandle) {
    start_engine(app);
    if let Some(window) = main_window(app) {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

fn start_engine(app: &AppHandle) {
    if let Err(problem) = app.state::<State>().engine.lock().unwrap().start() {
        notify(app, "The engine did not start", &problem.to_string());
    }
}

/// A Windows notification. A click on it opens the window.
fn notify(app: &AppHandle, title: &str, text: &str) {
    let app = app.clone();
    let _ = Toast::new(APP_ID)
        .title(title)
        .text1(text)
        .on_activated(move |_| {
            show(&app);
            Ok(())
        })
        .show();
}

/// Windows shows notifications only for a name that it knows.
fn register_name() {
    let path = format!(r"Software\Classes\AppUserModelId\{APP_ID}");
    if let Ok((key, _)) = winreg::RegKey::predef(winreg::enums::HKEY_CURRENT_USER).create_subkey(path) {
        let _ = key.set_value("DisplayName", &"Hecaton Agent");
        let icon = engine::home().join("apps/desktop/icons/icon.png");
        if let Ok(icon) = icon.canonicalize() {
            let _ = key.set_value("IconUri", &icon.to_string_lossy().trim_start_matches(r"\\?\"));
        }
    }
}

/// Links go to the user's browser, never into this window.
fn open_outside(url: &Url) {
    if matches!(url.scheme(), "http" | "https") {
        let _ = Command::new("rundll32").args(["url.dll,FileProtocolHandler", url.as_str()]).spawn();
    }
}

/// Every 2 seconds: start a crashed engine again, tell the user what is new, and stop an engine without work.
fn look_after(app: AppHandle) {
    let mut notices = Notices::default();
    let mut hidden_since: Option<Instant> = None;
    let mut restarts = 0;
    loop {
        std::thread::sleep(LOOK_EVERY);
        let Some(window) = main_window(&app) else { continue };
        let visible = window.is_visible().unwrap_or(true);
        let focused = visible && window.is_focused().unwrap_or(false);
        let state = app.state::<State>();
        let (port, key, alive) = {
            let mut engine = state.engine.lock().unwrap();
            if engine.crashed() && restarts < MAX_RESTARTS {
                restarts += 1;
                let _ = engine.start();
            }
            (engine.port, engine.key.clone(), engine.alive())
        };
        if visible {
            hidden_since = None;
        }
        if !alive {
            continue;
        }
        let Some(now) = engine::get(port, &key, "/api/v1/now") else { continue };
        restarts = 0;
        for notice in notices.read(&now) {
            if !focused {
                notify(&app, &notice.title, &notice.text);
            }
        }
        if visible || has_work(&now) {
            hidden_since = None;
            continue;
        }
        if hidden_since.get_or_insert_with(Instant::now).elapsed() < IDLE_STOP {
            continue;
        }
        // A schedule needs the engine.
        let schedules = engine::get(port, &key, "/api/v1/schedules");
        let free = schedules.and_then(|s| s.as_array().map(|all| all.iter().all(|one| one["enabled"] != true)));
        if free == Some(true) {
            let mut engine = state.engine.lock().unwrap();
            if !window.is_visible().unwrap_or(true) {
                engine.stop();
            }
        }
    }
}

fn quit(app: &AppHandle) {
    let app = app.clone();
    if let Some(window) = main_window(&app) {
        let _ = window.hide();
    }
    std::thread::spawn(move || {
        app.state::<State>().engine.lock().unwrap().stop();
        app.exit(0);
    });
}

fn set_up(app: &AppHandle) -> Result<(), Box<dyn std::error::Error>> {
    register_name();
    let engine = Engine::new()?;
    let page = serde_json::json!({ "api": format!("http://127.0.0.1:{}", engine.port), "key": engine.key });
    app.manage(State { engine: Mutex::new(engine), told_closed: Mutex::new(false) });
    start_engine(app);

    let window = WebviewWindowBuilder::new(app, "main", WebviewUrl::default())
        .title("Hecaton Agent")
        .inner_size(1240.0, 820.0)
        .min_inner_size(720.0, 480.0)
        .decorations(false)
        .background_color(Color(0x17, 0x17, 0x1c, 0xff))
        .initialization_script(format!("window.__AGENT_FLEET__ = {page};"))
        .on_navigation(|url| {
            let own = url.as_str().starts_with(&format!("{}/", engine::ORIGIN)) || url.scheme() == "blob";
            if !own {
                open_outside(url);
            }
            own
        })
        .on_new_window(|url, _| {
            open_outside(&url);
            NewWindowResponse::Deny
        })
        .build()?;
    let handle = app.clone();
    window.on_window_event(move |event| {
        if let WindowEvent::CloseRequested { api, .. } = event {
            api.prevent_close();
            if let Some(window) = main_window(&handle) {
                let _ = window.hide();
            }
            let state = handle.state::<State>();
            let mut told = state.told_closed.lock().unwrap();
            if !*told {
                *told = true;
                notify(&handle, "Hecaton Agent stays near the clock", "Your agents continue. Right-click its icon to quit.");
            }
        }
    });

    let menu = Menu::with_items(
        app,
        &[
            &MenuItem::with_id(app, "open", "Open Hecaton Agent", true, None::<&str>)?,
            &MenuItem::with_id(app, "quit", "Quit (stops all agents)", true, None::<&str>)?,
        ],
    )?;
    TrayIconBuilder::with_id("tray")
        .icon(app.default_window_icon().ok_or("the icon is missing")?.clone())
        .tooltip("Hecaton Agent")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id().as_ref() {
            "open" => show(app),
            "quit" => quit(app),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = event {
                show(tray.app_handle());
            }
        })
        .build(app)?;
    let handle = app.clone();
    std::thread::spawn(move || look_after(handle));
    Ok(())
}

fn main() {
    tauri::Builder::default()
        // First: a second start only shows the window that is there.
        .plugin(tauri_plugin_single_instance::init(|app, _, _| show(app)))
        .plugin(
            tauri_plugin_window_state::Builder::default()
                .with_state_flags(
                    tauri_plugin_window_state::StateFlags::SIZE
                        | tauri_plugin_window_state::StateFlags::POSITION
                        | tauri_plugin_window_state::StateFlags::MAXIMIZED,
                )
                .build(),
        )
        .setup(|app| set_up(app.handle()))
        .run(tauri::generate_context!())
        .expect("Hecaton Agent could not start");
}
