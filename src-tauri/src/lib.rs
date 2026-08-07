use std::net::TcpStream;
#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Mutex, OnceLock};
use std::thread;
use std::time::Duration;
use std::time::Instant;
use tauri::Manager;

static STARTED_AT: OnceLock<Instant> = OnceLock::new();
static SERVER_CHILD: OnceLock<Mutex<Option<Child>>> = OnceLock::new();
static MAIN_REVEALED: AtomicBool = AtomicBool::new(false);
const PRODUCTION_SERVER_ADDRESS: &str = "127.0.0.1:43127";

fn packaged_paths(
    app: &tauri::AppHandle,
) -> Result<(PathBuf, PathBuf), Box<dyn std::error::Error>> {
    let resource_dir = app.path().resource_dir()?;
    let server_root = resource_dir.join("server");
    let data_dir = app.path().app_data_dir()?;
    std::fs::create_dir_all(&data_dir)?;

    #[cfg(target_os = "windows")]
    let sidecar_name = "calendar-node.exe";
    #[cfg(not(target_os = "windows"))]
    let sidecar_name = "calendar-node";

    let node = std::env::current_exe()?
        .parent()
        .map(|directory| directory.join(sidecar_name))
        .filter(|path| path.exists())
        .unwrap_or_else(|| resource_dir.join(sidecar_name));

    Ok((node, server_root))
}

fn navigate_when_ready(app: tauri::AppHandle, url: &'static str, wait_for_server: bool) {
    thread::spawn(move || {
        if wait_for_server {
            // Windows Defender can make the first launch of the bundled Node
            // runtime noticeably slower. Keep the local bootstrap page loaded
            // until the server is accepting connections.
            for _ in 0..800 {
                if TcpStream::connect(PRODUCTION_SERVER_ADDRESS).is_ok() {
                    break;
                }
                thread::sleep(Duration::from_millis(25));
            }
        }

        if let (Some(main), Ok(url)) = (app.get_webview_window("main"), url.parse()) {
            let _ = main.navigate(url);
        }
    });
}

fn start_production_server(app: &tauri::AppHandle) -> Result<(), Box<dyn std::error::Error>> {
    let (node, server_root) = packaged_paths(app)?;
    let database_path = app.path().app_data_dir()?.join("calendar.db");
    let mut command = Command::new(node);
    command
        // The working directory is already the packaged server root. Keeping the
        // entry point relative avoids Node reducing an absolute Windows path to
        // its drive prefix (for example, `C:`).
        .arg("index.js")
        .current_dir(&server_root)
        .env("HOST", "127.0.0.1")
        .env("PORT", "43127")
        .env("ORIGIN", "http://127.0.0.1:43127")
        .env("DATABASE_URL", database_path)
        .env("MIGRATIONS_DIR", server_root.join("drizzle"))
        .stdin(Stdio::null())
        .stdout(Stdio::inherit())
        .stderr(Stdio::inherit());

    #[cfg(target_os = "windows")]
    command.creation_flags(0x08000000); // CREATE_NO_WINDOW

    let child = command.spawn()?;

    *SERVER_CHILD
        .get_or_init(|| Mutex::new(None))
        .lock()
        .expect("server process lock poisoned") = Some(child);
    Ok(())
}

fn stop_production_server() {
    if let Some(process) = SERVER_CHILD.get() {
        if let Some(mut child) = process.lock().expect("server process lock poisoned").take() {
            let _ = child.kill();
            let _ = child.wait();
        }
    }
}

fn reveal_main_window(app: &tauri::AppHandle) {
    if let Some(splash) = app.get_webview_window("splashscreen") {
        let _ = splash.close();
    }
    if let Some(main) = app.get_webview_window("main") {
        let _ = main.show();
        let _ = main.set_focus();
    }
}

#[tauri::command]
fn close_splashscreen(app: tauri::AppHandle) {
    if !MAIN_REVEALED.swap(true, Ordering::AcqRel) {
        if let Some(started_at) = STARTED_AT.get() {
            println!("STARTUP_READY_MS={}", started_at.elapsed().as_millis());
        }
        reveal_main_window(&app);
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let _ = STARTED_AT.set(Instant::now());
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![close_splashscreen])
        .on_page_load(|webview, payload| {
            if payload.event() == tauri::webview::PageLoadEvent::Finished
                && payload.url().path().starts_with("/calendar")
            {
                close_splashscreen(webview.app_handle().clone());
            }
        })
        .setup(|app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
                navigate_when_ready(
                    app.handle().clone(),
                    "http://localhost:5183/calendar",
                    false,
                );
            } else {
                start_production_server(app.handle()).map_err(|error| error.to_string())?;
                navigate_when_ready(
                    app.handle().clone(),
                    "http://127.0.0.1:43127/calendar",
                    true,
                );
            }

            // Safety net for a genuine frontend failure. Normal startup is revealed
            // by the frontend only after its themed first frame has painted.
            let app_handle = app.handle().clone();
            thread::spawn(move || {
                thread::sleep(Duration::from_secs(5));
                reveal_main_window(&app_handle);
            });

            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|_, event| {
            if matches!(
                event,
                tauri::RunEvent::Exit | tauri::RunEvent::ExitRequested { .. }
            ) {
                stop_production_server();
            }
        });
}
